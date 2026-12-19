const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = value => String(value).replace(/[&<>"']/g, character => entities[character]);
const siteName = "Snap Card Showcase";

function localImage(item, origin, thumbnail) {
  const path = item.asset
    ? ((thumbnail && item.thumbnail) || item.asset)
    : "/api/media/" + ((thumbnail && item.thumbnail_path) || item.image_path);
  const image = new URL(path, origin);
  if (image.origin !== origin) throw new Error("Card images must be hosted on the showcase.");
  return image;
}

export function renderCardPage(request, item, status = 200) {
  const { origin } = new URL(request.url);
  let title = status === 404 ? "Card not found" : "Card unavailable";
  let metadata = "";
  let body = status === 404
    ? "<p>This card could not be found.</p>"
    : "<p>The card could not load. Refresh the page to try again.</p>";

  if (item) {
    title = [item.name, item.variant].filter(Boolean).join(" · ");
    const credit = item.creator ? "By " + item.creator : item.mine === true ? "My Cards" : "";
    const stats = [item.cost && item.cost + " Cost", item.power && item.power + " Power"].filter(Boolean).join(" · ");
    const description = [credit, stats, item.ability].filter(Boolean).join(" · ").replace(/\s+/g, " ") || "A custom card from Snap Card Showcase.";
    const summary = description.length > 240 ? description.slice(0, 239).trimEnd() + "…" : description;
    const canonical = new URL("/card/" + encodeURIComponent(item.id), origin);
    const preview = localImage(item, origin, true);
    const original = localImage(item, origin, false);
    const download = new URL(original);
    download.searchParams.set("download", "1");
    const alt = title + " custom card";
    metadata = `
  <link rel="canonical" href="${escape(canonical)}">
  <meta name="description" content="${escape(summary)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${siteName}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(summary)}">
  <meta property="og:url" content="${escape(canonical)}">
  <meta property="og:image" content="${escape(preview)}">
  <meta property="og:image:alt" content="${escape(alt)}">`;
    body = `
      <div class="image-well detail-well"><img src="${escape(original)}" alt="${escape(alt)}"></div>
      <div class="detail-body">
        ${credit ? `<p class="detail-kicker">${escape(credit)}</p>` : ""}
        ${stats ? `<p class="stats">${escape(stats)}</p>` : ""}
        ${item.ability ? `<p class="ability">${escape(item.ability)}</p>` : ""}
        ${item.notes ? `<p class="notes">${escape(item.notes)}</p>` : ""}
        <div class="actions"><a class="button primary" href="${escape(download)}" download>Download card</a></div>
      </div>`;
  }

  const html = `<!doctype html>
<html lang="en" prefix="og: https://ogp.me/ns#">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <title>${escape(title)} | ${siteName}</title>${metadata}
  <link rel="icon" href="/assets/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <header class="top"><div class="wrap top-inner">
    <a class="brand" href="/"><img src="/assets/mark.svg" alt="" width="36" height="36"><span>SNAP CARD SHOWCASE</span></a>
    <nav class="site-nav" aria-label="Main navigation"><a href="/">Home</a><a href="/gallery.html">Explore cards</a></nav>
  </div></header>
  <main class="collection wrap shared-card">
    <div class="section-heading"><h1>${escape(title)}</h1></div>
    ${body}
  </main>
</body>
</html>`;
  return new Response(request.method === "HEAD" ? null : html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'self'; script-src 'none'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
