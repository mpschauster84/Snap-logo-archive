# Snap Card Showcase

A dark, responsive gallery for custom card art, transparent PNGs, card text, variants, and creator credits. The public gallery is open to visitors. The creator studio at `/admin.html` uses a separate owner password and does not expose upload actions to public visitors.

## Deploy on Netlify

1. In Netlify, choose **Add new project → Import an existing project → GitHub**.
2. Select `mpschauster84/Snap-logo-archive` and choose `snap-card-showcase` as the production branch for this new project. The included `netlify.toml` sets the build command to `npm run build`, the publish directory to `site`, and the Functions directory to `netlify/functions`.
3. Set `ADMIN_PASSWORD` to a private password of at least 12 characters in the new project's environment variables. Include the **Functions** scope if Netlify shows scope controls. Store the password in Netlify only.
4. Deploy the project. If you added the password after the first deploy, redeploy to apply it. If the project starts with restricted visibility, make the gallery public in Netlify's visitor access settings.

Open `/admin.html` on the new site and sign in with the owner password. Select a batch of PNG, JPG, WebP, GIF, or AVIF files and optionally enter a shared creator and collection. The studio uses filenames as starting titles and lists any files that need to be retried. Edit individual cards to add ability text, Cost, Power, variants, and creator links.

The gallery starts empty. After your first upload, the homepage features the collection containing the newest card with a collection name, or shows recently added cards if none have a collection. Visitors can filter by collection and creator, open full-size images, and download the originals. Files up to 12 MB are supported. The gallery uses smaller transparent WebP previews for browsing and keeps the original files in Netlify Blobs, where they persist through site-code deployments.

## Contents

- `site/`: public card gallery and private creator studio.
- `netlify/functions/archive.mjs`: owner sign-in, card metadata, image uploads, edits, deletion, and public media delivery.
- `site/assets/cards/`: optional starter-card metadata.

This is a fan-made project and is not affiliated with Marvel or Second Dinner.
