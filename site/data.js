(() => {
  "use strict";
  const online = true;
  const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  const allowedTypes = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
  let signedIn = false;

  function safeLink(value) {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  }
  const normalized = value => String(value || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  function arrange(items, query = "", collection = "", creator = "", order = "new") {
    const terms = normalized(query.trim()).split(/\s+/).filter(Boolean);
    return items.filter(item => {
      if (collection && item.collection !== collection) return false;
      if (creator && item.creator !== creator) return false;
      const searchable = normalized([item.name, item.character, item.variant, item.collection, item.creator, item.ability, item.notes].join(" "));
      return terms.every(term => searchable.includes(term));
    }).sort((a, b) => {
      const dateOrder = new Date(b.created_at || 0) - new Date(a.created_at || 0);
      const nameOrder = collator.compare(a.name, b.name) || collator.compare(a.variant, b.variant) || a.id.localeCompare(b.id);
      if (order === "new") return dateOrder || nameOrder;
      return order === "za" ? -nameOrder : nameOrder;
    });
  }
  function mergeCards(live, starters) {
    const ids = new Set(live.map(item => item.id));
    return [...live, ...starters.filter(item => !ids.has(item.id))];
  }
  function titleFromFilename(filename) {
    return filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 100) || "Untitled card";
  }

  async function prepareImage(file) {
    if (!Object.hasOwn(allowedTypes, file.type)) throw new Error("Choose a PNG, JPG, WebP, GIF, or AVIF image.");
    if (file.size === 0 || file.size > 12 * 1024 * 1024) throw new Error("Choose a nonempty image no larger than 12 MB.");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode().catch(() => { throw new Error("This file could not be opened as an image."); });
      const scale = Math.min(1, 680 / image.width, 430 / image.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      const preview = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", .86));
      return { file, preview: preview?.type === "image/webp" ? preview : null };
    } finally { URL.revokeObjectURL(url); }
  }

  async function request(path, options = {}) {
    const response = await fetch("/api" + path, { ...options, cache: "no-store" });
    const data = await response.json().catch(() => null);
    if (response.status === 401) signedIn = false;
    if (!response.ok) throw new Error(data?.error || "The request failed. Reload the page to check before trying again.");
    return data;
  }
  async function beginSession(_email, password) {
    await request("/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    signedIn = true;
  }
  async function endSession() {
    await request("/session", { method: "DELETE" });
    signedIn = false;
  }
  async function isOwner() {
    signedIn = (await request("/session")).owner;
    return signedIn;
  }
  async function list() { return request("/cards"); }
  async function readStarters() {
    const response = await fetch("./assets/cards/index.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Starter cards could not load.");
    return response.json();
  }
  function imageUrl(item, thumbnail = false) {
    if (item.asset) return (thumbnail && item.thumbnail) || item.asset;
    return "/api/media/" + ((thumbnail && item.thumbnail_path) || item.image_path);
  }
  function downloadUrl(item) { return imageUrl(item) + "?download=1"; }
  function base64(buffer) {
    let text = "";
    for (const byte of new Uint8Array(buffer)) text += String.fromCharCode(byte);
    return btoa(text);
  }
  async function save(fields, image, existing, chosenId) {
    const id = existing?.id || chosenId || crypto.randomUUID();
    const body = { fields, expected: existing?.updated_at || null };
    if (image) {
      const uploadId = image.uploadId ||= crypto.randomUUID();
      const chunkSize = 2 * 1024 * 1024;
      const count = Math.ceil(image.file.size / chunkSize);
      for (let i = image.uploadedChunks || 0; i < count; i++) {
        await request("/uploads/" + uploadId + "/" + i, {
          method: "PUT", body: image.file.slice(i * chunkSize, (i + 1) * chunkSize),
          headers: { "Content-Type": "application/octet-stream" },
        });
        image.uploadedChunks = i + 1;
      }
      body.upload = { id: uploadId, count, name: image.file.name };
      if (image.preview) body.preview = base64(await image.preview.arrayBuffer());
    }
    await request("/cards/" + id, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return true;
  }
  async function remove(item) {
    await request("/cards/" + item.id, {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expected: item.updated_at }),
    });
    return true;
  }
  window.archive = {
    online, arrange, mergeCards, safeLink, imageUrl, downloadUrl, prepareImage, titleFromFilename,
    list, readStarters, save, remove, beginSession, endSession, isOwner, hasSession: () => signedIn,
  };
})();
