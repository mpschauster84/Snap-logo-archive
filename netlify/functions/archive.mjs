import { getStore } from '@netlify/blobs';
import { createHash, createHmac, timingSafeEqual, randomUUID } from 'node:crypto';

const MAX_IMAGE = 12 * 1024 * 1024;
const CHUNK_SIZE = 2 * 1024 * 1024;
const COOKIE = 'archive_owner';
const fields = { name: 100, sort_name: 100, variant: 100, credit: 150, credit_url: 2048, notes: 1500 };
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;
const store = () => getStore({ name: 'snap-logo-archive', consistency: 'strong' });

class RequestError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: {
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers,
  } });
}
function equal(a, b) {
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}
function secret() {
  const value = process.env.ADMIN_PASSWORD;
  if (!value || value.length < 12) throw new RequestError('The owner password must be configured before uploads are available.', 503);
  return value;
}
function signature(value) { return createHmac('sha256', secret()).update(value).digest('base64url'); }
function owner(request) {
  const token = request.headers.get('Cookie')?.split(';').map(part => part.trim()).find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!token) return false;
  const [expiry, signed] = token.split('.');
  return /^\d+$/.test(expiry) && Number(expiry) > Date.now() && signed && equal(signature(expiry), signed);
}
function authorize(request) {
  if (!owner(request)) throw new RequestError('Sign in to manage the archive.', 401);
}
function sameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site' ||
      (origin && origin !== new URL(request.url).origin)) {
    throw new RequestError('Open the archive to make changes.', 403);
  }
}
async function readJson(request) {
  if (Number(request.headers.get('Content-Length')) > 800000) throw new RequestError('The request is too large.', 413);
  const text = await request.text();
  if (text.length > 800000) throw new RequestError('The request is too large.', 413);
  try { return JSON.parse(text); } catch { throw new RequestError('The request could not be read.'); }
}
function details(input) {
  const output = {};
  for (const [key, limit] of Object.entries(fields)) {
    const value = typeof input?.[key] === 'string' ? input[key].trim() : '';
    if (value.length > limit) throw new RequestError('The ' + key.replaceAll('_', ' ') + ' is too long.');
    output[key] = value;
  }
  if (!output.name) throw new RequestError('Enter a display name.');
  if (output.credit_url) {
    let url;
    try { url = new URL(output.credit_url); } catch { /* Validate below. */ }
    if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
      throw new RequestError('Enter a credit link starting with https:// or http://.');
    }
  }
  return output;
}
async function catalog() {
  const entry = await store().getWithMetadata('catalog', { type: 'json' });
  return entry || { data: [], etag: null };
}
async function changeCatalog(change) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, etag } = await catalog();
    const next = change(data);
    const options = etag ? { onlyIfMatch: etag } : { onlyIfNew: true };
    const { modified } = await store().setJSON('catalog', next, options);
    if (modified) return;
  }
  throw new RequestError('The archive is busy. Reload before trying again.', 409);
}
function format(bytes) {
  const data = Buffer.from(bytes);
  if (data.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
  if (data[0] === 255 && data[1] === 216 && data[2] === 255) return 'image/jpeg';
  const header = data.subarray(0, 12).toString('latin1');
  if (/^GIF8[79]a/.test(header)) return 'image/gif';
  if (header.startsWith('RIFF') && header.slice(8) === 'WEBP') return 'image/webp';
  if (header.slice(4, 8) === 'ftyp' && /avif|avis/.test(data.subarray(8, 40).toString('latin1'))) return 'image/avif';
  throw new RequestError('Choose a PNG, JPG, WebP, GIF, or AVIF image.');
}
async function save(request, id) {
  const body = await readJson(request);
  const values = details(body.fields);
  const current = (await catalog()).data.find(item => item.id === id);
  // The upload ID makes a retried, already-committed image save idempotent.
  if (body.upload && current?.upload_id === body.upload.id) return json({ id });
  if (body.expected && current?.updated_at !== body.expected) {
    throw new RequestError('This logo changed in another session. Reload and try again.', 409);
  }
  if (!body.expected && current) throw new RequestError('This logo already exists. Reload the gallery.', 409);
  const row = { ...current, ...values, id, updated_at: randomUUID(), created_at: current?.created_at || new Date().toISOString() };
  const upload = body.upload;
  let temporaryKeys = [];
  if (upload) {
    if (!idPattern.test(upload.id) || !Number.isInteger(upload.count) || upload.count < 1 || upload.count > 6) {
      throw new RequestError('The image upload is invalid.');
    }
    temporaryKeys = Array.from({ length: upload.count }, (_, i) => 'uploads/' + upload.id + '/' + i);
    const parts = await Promise.all(temporaryKeys.map(key => store().get(key, { type: 'arrayBuffer' })));
    if (parts.some(part => !part)) throw new RequestError('The image upload is incomplete. Choose the file again.');
    const bytes = Buffer.concat(parts.map(part => Buffer.from(part)));
    if (!bytes.length || bytes.length > MAX_IMAGE) throw new RequestError('Choose an image up to 12 MB.');
    const mime = format(bytes);
    row.upload_id = upload.id;
    row.image_path = 'images/' + id + '/' + upload.id;
    row.original_name = String(upload.name || 'logo').replace(/[\x00-\x1f\x7f\\/"]/g, '_').slice(0, 180).toWellFormed();
    row.mime_type = mime;
    await store().set(row.image_path, bytes, { metadata: { contentType: mime, filename: row.original_name } });
    row.thumbnail_path = null;
    if (body.preview) {
      const preview = Buffer.from(body.preview, 'base64');
      if (preview.length > 400000 || format(preview) !== 'image/webp') throw new RequestError('The image preview is invalid.');
      row.thumbnail_path = row.image_path + '-preview';
      await store().set(row.thumbnail_path, preview, { metadata: { contentType: 'image/webp', filename: 'preview.webp' } });
    }
  }
  if (!row.image_path) throw new RequestError('Choose an image.');
  await changeCatalog(items => {
    const latest = items.find(item => item.id === id);
    if (latest?.upload_id && latest.upload_id === upload?.id) return items;
    if ((latest?.updated_at || null) !== (current?.updated_at || null)) {
      throw new RequestError('This logo changed in another session. Reload and try again.', 409);
    }
    return [...items.filter(item => item.id !== id), row];
  });
  // A committed record points only to immutable media. An uncertain save keeps media for safe retry.
  const retiredKeys = upload ? [current?.image_path, current?.thumbnail_path].filter(Boolean) : [];
  await Promise.all([...temporaryKeys, ...retiredKeys].map(key => store().delete(key))).catch(console.error);
  return json({ id });
}
async function media(request, path) {
  if (!/^images\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+(?:-preview)?$/.test(path)) {
    throw new RequestError('Image not found.', 404);
  }
  const blob = await store().getWithMetadata(path, { type: 'stream' });
  if (!blob) throw new RequestError('Image not found.', 404);
  const headers = {
    'Content-Type': blob.metadata.contentType,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'ETag': blob.etag,
  };
  if (new URL(request.url).searchParams.has('download')) {
    headers['Content-Disposition'] = "attachment; filename*=UTF-8''" + encodeURIComponent(blob.metadata.filename).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16));
  }
  return new Response(request.method === 'HEAD' ? null : blob.data, { headers });
}
export default async function handler(request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  try {
    if (!['GET', 'HEAD'].includes(request.method)) sameOrigin(request);
    if (path === '/session') {
      if (request.method === 'GET') return json({ owner: Boolean(owner(request)) });
      if (request.method === 'DELETE') return json({}, 200, { 'Set-Cookie': COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
      if (request.method === 'POST') {
        const { password } = await readJson(request);
        if (typeof password !== 'string' || !equal(secret(), password)) throw new RequestError('The password is incorrect.', 401);
        const expiry = String(Date.now() + 8 * 60 * 60 * 1000);
        return json({}, 200, { 'Set-Cookie': COOKIE + '=' + expiry + '.' + signature(expiry) + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800' });
      }
    }
    if (path === '/logos' && request.method === 'GET') return json((await catalog()).data);
    const image = path.match(/^\/media\/(.+)$/);
    if (image && ['GET', 'HEAD'].includes(request.method)) return await media(request, image[1]);
    authorize(request);
    const chunk = path.match(/^\/uploads\/([a-zA-Z0-9_-]{1,80})\/([0-5])$/);
    if (chunk && request.method === 'PUT') {
      if (Number(request.headers.get('Content-Length')) > CHUNK_SIZE) throw new RequestError('The upload part is too large.', 413);
      const data = await request.arrayBuffer();
      if (!data.byteLength || data.byteLength > CHUNK_SIZE) throw new RequestError('The upload part is too large.', 413);
      await store().set('uploads/' + chunk[1] + '/' + chunk[2], data);
      return json({});
    }
    const logo = path.match(/^\/logos\/([a-zA-Z0-9_-]{1,80})$/);
    if (logo && request.method === 'POST') return await save(request, logo[1]);
    if (logo && request.method === 'DELETE') {
      const { expected } = await readJson(request);
      let retired;
      await changeCatalog(items => {
        const current = items.find(item => item.id === logo[1]);
        if (current && current.updated_at !== expected) throw new RequestError('This logo changed. Reload and try again.', 409);
        retired = current;
        return items.filter(item => item.id !== logo[1]);
      });
      await Promise.all([retired?.image_path, retired?.thumbnail_path].filter(Boolean).map(key => store().delete(key))).catch(console.error);
      return json({});
    }
    return json({ error: 'Page not found.' }, 404);
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: 'The archive could not complete the request. Reload to check before trying again.' }, 500);
  }
}
export const config = { path: '/api/*' };
