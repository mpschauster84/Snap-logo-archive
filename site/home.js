(() => {
  "use strict";
  if (location.search || location.hash.startsWith("#card-")) {
    location.replace(new URL("./gallery.html" + location.search + location.hash, location.href));
    return;
  }
  const $ = id => document.getElementById(id);
  const newest = items => archive.arrange(items);
  const link = (params, hash = "collection") => {
    const url = new URL("./gallery.html", location.href);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    url.hash = hash;
    return url.href;
  };
  const image = card => {
    const img = new Image();
    img.src = archive.imageUrl(card, true);
    img.alt = "";
    img.loading = "lazy";
    return img;
  };
  const tile = (title, card, destination, count, className) => {
    const anchor = document.createElement("a");
    anchor.className = className;
    anchor.href = destination;
    const visual = document.createElement("span");
    visual.className = "image-well tile-image";
    if (card) visual.append(image(card));
    const caption = document.createElement("span");
    caption.className = "tile-caption";
    const name = document.createElement("strong");
    name.textContent = title;
    const total = document.createElement("small");
    total.textContent = count + (count === 1 ? " card" : " cards");
    caption.append(name, total);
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
    const feature = tile(card.name, card, link({}, "card-" + card.id), 1, "daily-feature");
    feature.querySelector("small").textContent = card.mine === true ? "My Cards" : "By " + (card.creator || "Highlighted creator");
    $("daily-date").textContent = new Date(date + "T12:00:00Z").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    $("daily-card").replaceChildren(feature);
    $("daily").hidden = false;
  };
  Promise.allSettled([archive.list(), archive.readStarters(), archive.listProfiles()]).then(([live, starters, savedProfiles]) => {
    const starterCards = starters.status === "fulfilled" ? starters.value : [];
    const cards = archive.mergeCards(live.status === "fulfilled" ? live.value : [], starterCards);
    const profiles = savedProfiles.status === "fulfilled" ? savedProfiles.value : [];
    const byName = name => profiles.find(item => item.key === name.normalize("NFC").toLowerCase());
    if (live.status === "rejected") $("home-status").textContent = "Online cards are temporarily unavailable. Reload to try again.";
    dailyCard(cards);
    const mine = newest(cards.filter(card => card.mine === true));
    const collections = new Map();
    for (const card of mine) {
      const name = archive.folderParts(card.collection)[0];
      if (!name) continue;
      const key = archive.folderKey(name);
      if (!collections.has(key)) collections.set(key, { name, card, count: 0 });
      collections.get(key).count++;
    }
    const owner = profiles.find(item => item.key === "owner");
    const myTile = tile(owner?.name || "My Cards", owner || mine[0], link({ folder: "My Cards" }), mine.length, "creator-tile");
    $("my-collections").replaceChildren(myTile, ...[...collections.values()].map(group =>
      tile(group.name, group.card, link({ folder: "My Cards > " + group.name }), group.count, "collection-tile")));
    const unsorted = mine.filter(card => !archive.folderParts(card.collection).length);
    if (unsorted.length) {
      $("my-preview").hidden = false;
      $("my-preview").replaceChildren(...unsorted.slice(0, 4).map(card => tile(card.name, card, link({ folder: "My Cards" }, "card-" + card.id), 1, "collection-tile")));
    }
    const creators = new Map();
    for (const card of newest(cards.filter(item => item.mine !== true))) {
      const name = card.creator || "Uncredited";
      const key = archive.folderKey(name);
      if (!creators.has(key)) creators.set(key, { name, card, count: 0 });
      creators.get(key).count++;
    }
    $("creators").replaceChildren(...[...creators.values()].map(person =>
      tile(person.name, byName(person.name) || person.card, link({ creator: person.name }), person.count, "creator-tile")));
    if (!cards.length && live.status === "fulfilled") $("home-status").textContent = "The first card will appear here after you publish it in Creator Studio.";
  });
})();
