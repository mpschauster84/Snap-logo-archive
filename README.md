# Snap Logo Archive

A public, searchable logo gallery with an owner upload page. Netlify hosts the gallery, images, and metadata together.

## Launch

[Launch on Netlify](https://app.netlify.com/start/deploy?repository=https://github.com/mpschauster84/Snap-logo-archive)

Choose your site name and owner password when prompted. Netlify installs the code and prepares storage automatically.

The code is ready for a GitHub repository. Connect the repository to Netlify and choose the Free plan. Netlify reads the included settings automatically.

Set the owner password as ADMIN_PASSWORD in Netlify, then deploy. Use a password of at least 12 characters. With a prepared Deploy to Netlify link, you will be asked for the password during setup.

The public homepage is your sharing link. Open Manage archive to sign in and upload.

## Everyday use

- Select several logos in Upload a batch, then publish. Names come from filenames.
- Add logos individually to enter a variant, credit, source link, notes, or an alphabetical override while uploading.
- Edit details from Published logos.
- Visitors can scroll, search, filter by letter, and download original files.
- Five optional starter logos are included. Use Import starter logos to publish them.

PNG, JPG, WebP, GIF, and AVIF files up to 12 MB are supported. Small WebP previews are created for browsing. Original uploads are preserved.

## Free plan capacity

Netlify Free has a monthly usage allowance. A busy gallery with many downloads can reach that allowance and pause until the next billing period. The site does not require a custom domain.

Uploads and metadata persist across code deployments in the Netlify Blobs store named snap-logo-archive. Keep your hosting account and source code. Never put the owner password in the source files or public repository.

## Validation

Run npm ci and npm run build to install the pinned dependency and check the JavaScript. Live uploads also require deployment to Netlify, or Netlify Dev for local testing.
