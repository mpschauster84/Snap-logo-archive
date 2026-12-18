(() => {
  "use strict";
  if (location.search || location.hash.startsWith("#card-")) {
    location.replace(new URL("./gallery.html" + location.search + location.hash, location.href));
    return;
  }
  const $ = id => document.getElementById(id);
  const image = item => {
    const img = new Image();
    img.src = archive.imageUrl(item, true);
    img.alt = "";
    img.loading = "lazy";
    return img;
  };
  const dailyFeature = card => {
    const anchor = document.createElement("a");
    anchor.className = "daily-feature";
    const url = new URL("./gallery.html", location.href);
    url.hash = "card-" + card.id;
    anchor.href = url.href;
    const visual = document.createElement("span");
    visual.className = "image-well tile-image";
    visual.append(image(card));
    const caption = document.createElement("span");
    caption.className = "tile-caption";
    const name = document.createElement("strong");
    name.textContent = card.name;
    const credit = document.createElement("small");
    credit.textContent = card.mine === true ? "My Cards" : "By " + (card.creator || "Highlighted creator");
    caption.append(name, credit);
    anchor.append(visual, caption);
    return anchor;
  };
  const dailyCard = items => {
    if (!items.length) return;
    const date = new Date().toISOString().slice(0, 10);
    const sorted = [...items].sort((a, b) => a.id.localeCompare(b.id));
    let seed = 0;
    for (const char of date) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
    const card = sorted[seed % sorted.length];
    $("daily-date").textContent = new Date(date + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    $("daily-card").replaceChildren(dailyFeature(card));
    $("daily").hidden = false;
  };
  Promise.allSettled([archive.list(), archive.readStarters(), archive.listProfiles()]).then(([live, starters, savedProfiles]) => {
    const starterCards = starters.status === "fulfilled" ? starters.value : [];
    const cards = archive.mergeCards(live.status === "fulfilled" ? live.value : [], starterCards);
    const profiles = savedProfiles.status === "fulfilled" ? savedProfiles.value : [];
    if (live.status === "rejected") $("home-status").textContent = "Online cards are temporarily unavailable. Reload to try again.";
    dailyCard(cards);
    const owner = profiles.find(item => item.key === "owner");
    if (owner) $("owner-icon").replaceChildren(image(owner));
    if (!cards.length && live.status === "fulfilled") $("home-status").textContent = "The first card will appear here after you publish it in Creator Studio.";
  });
})();
