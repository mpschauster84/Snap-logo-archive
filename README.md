# Snap Card Showcase

A dark, responsive gallery for custom card art, transparent PNGs, card text, variants, and creator credits. The public gallery is open to visitors. The creator studio at `/admin.html` uses a separate owner password and does not expose upload actions to public visitors.

## Deploy on Netlify

Connect this repository to Netlify and keep the included build settings. Set `ADMIN_PASSWORD` in the site's environment variables to a private password of at least 12 characters before publishing. Do not add that password to source control or send it in chat. The password is stored by Netlify and is checked by a server-side function.

After publishing, open `/admin.html` and sign in with that password. Upload PNG, JPG, WebP, GIF, or AVIF files directly. A batch upload can set the same creator and collection for each card; edit any card afterward to add ability text, cost, Power, and creator credits. The public gallery starts with a designed landing page and an empty state until the first cards are uploaded.

Images and catalog metadata are stored in Netlify Blobs, so they persist through site-code deployments. Uploads support files up to 12 MB each. Transparent PNGs are preserved; the site creates a smaller WebP preview for browsing and keeps the original file available for download.

## Contents

- `site/`: public card gallery and private creator studio.
- `netlify/functions/archive.mjs`: owner sign-in, card metadata, image uploads, edits, deletion, and public media delivery.
- `site/assets/cards/`: optional starter-card metadata.

This is a fan-made project and is not affiliated with Marvel or Second Dinner.
