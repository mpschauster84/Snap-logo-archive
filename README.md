# Snap Card Showcase

A dark, responsive gallery for custom card art, transparent PNGs, card text, variants, and creator credits. The public gallery is open to visitors. The creator studio at `/admin.html` uses a separate owner password and does not expose upload actions to public visitors.

## Deploy on Netlify

1. In Netlify, choose **Add new project → Import an existing project → GitHub**.
2. Select `mpschauster84/Snap-logo-archive` and choose `snap-card-showcase` as the production branch for this new project. The included `netlify.toml` sets the build command to `npm run build`, the publish directory to `site`, and the Functions directory to `netlify/functions`.
3. Set `ADMIN_PASSWORD` to a private password of at least 12 characters in the new project's environment variables. Include the **Functions** scope if Netlify shows scope controls. Store the password in Netlify only.
4. Deploy the project. If you added the password after the first deploy, redeploy to apply it. If the project starts with restricted visibility, make the gallery public in Netlify's visitor access settings.

## Publish and organize cards

1. Open `/admin.html` on the new site and sign in with the owner password.
2. To create a folder before uploading, use **Create a folder**. Choose **My Cards** or **Highlighted Creators** and type a path such as `Marvel > Avengers`. Visitors can click each level of the path. You can also type the path directly when adding or editing a card.
3. Upload a batch or a single image. New cards go to **My Cards** by default. To publish another creator’s work, select **Highlighted Creators** and enter their name in **Creator**. Edit individual cards to add **Cost**, **Power**, **Ability text**, variants, and creator links.
4. In **Creator gallery images**, choose **My Cards** to upload your own image, or **Highlighted creator** and enter the same creator name used on their cards. Images can be PNG, JPG, WebP, GIF, or AVIF up to 2 MB. Repeating the same creator name replaces that image.

The homepage features one automatically selected card per day and links to My Cards and Highlighted Creators. The daily selection uses the UTC date. Highlighted Creators opens a directory of creator names and icons, using uploaded images or initials. When a creator has sets, their page shows the set choices first. Creators without sets open directly to their gallery. Add a creator name to each highlighted card so the gallery can group their work.

The full card search is at `/gallery.html`. Visitors can combine general search with Creator, Cost, and Ability filters, either across all cards or inside a folder. The Cost and Ability filters use the information entered in the studio. Existing links to cards on the homepage redirect to the new gallery page.

Opening a card and selecting **Copy link** gives a direct `/card/<id>` URL. The card page includes Open Graph metadata so services such as Discord can use the title, description, and card image in a link preview.

The studio takes PNG, JPG, WebP, GIF, and AVIF files up to 12 MB. It uses filenames as starting titles and lists any files that need to be retried. The gallery uses smaller transparent WebP previews for browsing and keeps folders, card details, and original images in Netlify Blobs across site-code deployments.

## Contents

- `site/`: public card gallery and private creator studio.
- `netlify/functions/archive.mjs`: owner sign-in, card metadata, image uploads, edits, deletion, and public media delivery.
- `site/assets/cards/`: optional starter-card metadata.

This is a fan-made project and is not affiliated with Marvel or Second Dinner.
