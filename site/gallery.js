(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("details");
  const query = $("query");
  const abilityFilter = $("ability-filter");
  const creatorFilter = $("creator-filter");
  const costFilter = $("cost-filter");
  const order = $("order");
  const grid = $("grid");
  const empty = $("empty");
  let rows = [];
  let folders = [];
  let folder = [];
  let collection = "";

  function element(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    return el;
  }
  function cardImage(item, thumbnail) {
    const image = element("img");
    image.src = archive.imageUrl(item, thumbnail);
    image.alt = thumbnail ? "" : item.name + " custom card";
    image.decoding = "async";
    if (thumbnail) image.loading = "lazy";
    return image;
  }
  function makeCard(item) {
    const card = element("button", "card");
    card.type = "button";
    card.setAttribute("aria-label", "View " + item.name + (item.variant ? " — " + item.variant : ""));
    const image = element("span", "image-well card-image");
    image.append(cardImage(item, true));
    if (item.cost || item.power) {
      const stats = element("span", "card-stats", [item.cost && item.cost + " COST", item.power && item.power + " POWER"].filter(Boolean).join("  ·  "));
      image.append(stats);
    }
    const caption = element("span", "card-caption");
    const descriptions = element("span", "card-description");
    descriptions.append(element("span", "card-name", item.name));
    const meta = [item.variant, archive.folderParts(item.collection).at(-1)].filter(Boolean).join(" · ");
    if (meta) descriptions.append(element("span", "card-meta", meta));
    if (item.creator) descriptions.append(element("span", "card-creator", "BY " + item.creator));
    const arrow = element("span", "card-arrow", "↗");
    arrow.setAttribute("aria-hidden", "true");
    caption.append(descriptions, arrow);
    card.append(image, caption);
    card.addEventListener("click", () => {
      history.replaceState(null, "", "#card-" + item.id);
      openDetails(item);
    });
    return card;
  }
  function addOptions(select, values, placeholder) {
    select.replaceChildren(new Option(placeholder, ""));
    for (const value of values) select.add(new Option(select === costFilter ? value + " Cost" : value, value));
  }
  function fillFilters() {
    addOptions(creatorFilter, [...new Set(rows.map(item => item.creator || "Uncredited"))].sort(), "Everyone");
    const costs = [...new Set(rows.map(item => String(item.cost ?? "")).filter(Boolean))];
    addOptions(costFilter, costs.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), "Any cost");
  }
  function filterLink(key, value) {
    const url = new URL("./gallery.html", location.href);
    url.searchParams.set(key, value);
    url.hash = "collection";
    return url.href;
  }
  function readFilters() {
    const params = new URLSearchParams(location.search);
    folder = archive.folderParts(params.get("folder"));
    if (folder[0] === "Guest Creators") folder[0] = "Highlighted Creators";
    collection = folder.length ? "" : params.get("collection") || "";
    query.value = params.get("q") || "";
    abilityFilter.value = params.get("ability") || "";
    creatorFilter.value = params.get("creator") || "";
    if (creatorFilter.value && !folder.length && !params.has("collection")) {
      const creatorCards = rows.filter(item => (item.creator || "Uncredited") === creatorFilter.value);
      if (creatorCards.length && creatorCards.every(item => item.mine !== true)) folder = ["Highlighted Creators"];
      if (creatorCards.length && creatorCards.every(item => item.mine === true)) folder = ["My Cards"];
    }
    costFilter.value = params.get("cost") || "";
    order.value = params.get("sort") || "mine";
    if (!order.value) order.value = "mine";
  }
  function updateFilters() {
    const url = new URL("./gallery.html", location.href);
    const filters = {
      q: query.value.trim(), ability: abilityFilter.value.trim(), creator: creatorFilter.value,
      cost: costFilter.value, sort: order.value === "mine" ? "" : order.value, collection,
    };
    for (const [key, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
    render();
  }
  function folderLink(path) {
    const url = new URL("./gallery.html", location.href);
    url.searchParams.delete("collection");
    if (path.length) url.searchParams.set("folder", path.join(" > "));
    else url.searchParams.delete("folder");
    url.hash = "collection";
    return url.href;
  }
  function folderItem(path, name, current = false) {
    const item = element("li");
    const label = element(current ? "span" : "a", "folder-link", name);
    if (current) label.setAttribute("aria-current", "page");
    else label.href = folderLink(path);
    item.append(label);
    return item;
  }
  function renderFolders() {
    $("folder-nav").hidden = !folders.length && !folder.length;
    const crumbs = folder.map((part, i) => folderItem(folder.slice(0, i + 1), part, i === folder.length - 1));
    $("folder-breadcrumbs").replaceChildren(folderItem([], "All cards", !folder.length && !collection), ...crumbs);
    const children = new Map();
    const visibleFolders = creatorFilter.value ? rows.filter(item => (item.creator || "Uncredited") === creatorFilter.value).map(archive.folderPath) : folders;
    for (const path of visibleFolders) {
      if (path.length <= folder.length || !archive.inFolder(path, folder)) continue;
      const child = path[folder.length];
      const key = archive.folderKey(child);
      if (!children.has(key)) children.set(key, child);
    }
    const list = $("folder-children");
    list.hidden = children.size === 0;
    list.replaceChildren(...[...children.values()].map(child => folderItem([...folder, child], child)));
  }
  function render() {
    const matches = archive.arrange(rows, {
      query: query.value, collection, creator: creatorFilter.value, cost: costFilter.value,
      ability: abilityFilter.value, folder, order: order.value,
    });
    const filtered = Boolean(query.value.trim() || collection || creatorFilter.value || costFilter.value || abilityFilter.value.trim());
    $("count").textContent = matches.length + (matches.length === 1 ? " card" : " cards");
    $("collection-title").textContent = folder.length > 1 ? folder.at(-1) : creatorFilter.value ? creatorFilter.value : folder.at(-1) || collection || "Explore cards";
    $("clear").hidden = !filtered;
    empty.hidden = Boolean(matches.length);
    empty.textContent = filtered ? "No cards match those filters." : folder.length ? "No cards in this folder yet." : "No cards have been published yet.";
    grid.replaceChildren(...matches.map(makeCard));
    renderFolders();
  }
  function showOptional(id, content) {
    const el = $(id);
    el.textContent = content;
    el.hidden = !content;
  }
  function openDetails(item) {
    $("detail-title").textContent = item.name;
    const kicker = [item.character, item.variant].filter(Boolean).join(" · ");
    showOptional("detail-kicker", kicker);
    showOptional("detail-stats", item.cost || item.power ? [item.cost && item.cost + " COST", item.power && item.power + " POWER"].filter(Boolean).join("  /  ") : "");
    showOptional("detail-ability", item.ability);
    showOptional("detail-notes", item.notes);
    const well = $("detail-image");
    well.replaceChildren(cardImage(item, false));
    const meta = $("detail-meta");
    meta.replaceChildren();
    const parts = [];
    const path = archive.folderPath(item);
    const locationLink = element("a", "meta-chip creator-link", path.join(" › "));
    locationLink.href = filterLink("folder", path.join(" > "));
    parts.push(locationLink);
    if (item.creator) {
      const credit = element("a", "meta-chip creator-link", "Created by " + item.creator);
      credit.href = filterLink("creator", item.creator);
      parts.push(credit);
      const link = archive.safeLink(item.creator_url);
      if (link) {
        const anchor = element("a", "meta-chip creator-link", "Creator website");
        anchor.href = link;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        parts.push(anchor);
      }
    }
    meta.append(...parts);
    meta.hidden = !parts.length;
    const download = $("download");
    download.href = archive.downloadUrl(item);
    download.download = item.original_name || item.name + ".png";
    $("copy-status").textContent = "";
    if (!dialog.open) dialog.showModal();
  }
  function syncDetails() {
    const id = location.hash.startsWith("#card-") ? location.hash.slice(6) : "";
    const item = rows.find(record => record.id === id);
    if (item) openDetails(item);
    else if (dialog.open) dialog.close();
  }

  $("clear").addEventListener("click", () => {
    query.value = "";
    collection = "";
    creatorFilter.value = "";
    costFilter.value = "";
    abilityFilter.value = "";
    updateFilters();
    query.focus();
  });
  query.addEventListener("input", updateFilters);
  abilityFilter.addEventListener("input", updateFilters);
  creatorFilter.addEventListener("change", updateFilters);
  costFilter.addEventListener("change", updateFilters);
  order.addEventListener("change", updateFilters);
  window.addEventListener("hashchange", syncDetails);
  dialog.addEventListener("close", () => {
    if (location.hash.startsWith("#card-")) history.replaceState(null, "", location.pathname + location.search);
  });
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-status").textContent = "Card link copied.";
    } catch { $("copy-status").textContent = "Copy the link from your browser’s address bar."; }
  });

  Promise.allSettled([archive.list(), archive.readStarters(), archive.listFolders()]).then(([live, starters, savedFolders]) => {
    const starterCards = starters.status === "fulfilled" ? starters.value : [];
    rows = archive.mergeCards(live.status === "fulfilled" ? live.value : [], starterCards);
    const roots = [{ mine: true }, { mine: false }];
    folders = [...roots, ...(savedFolders.status === "fulfilled" ? savedFolders.value : []), ...rows].map(archive.folderPath);
    fillFilters();
    readFilters();
    render();
    syncDetails();
    if (live.status === "rejected") {
      if (starterCards.length) {
        $("count").textContent += " · Live cards temporarily unavailable";
        return;
      }
      $("count").textContent = "Gallery unavailable";
      empty.hidden = false;
      empty.textContent = "The cards couldn’t load. Reload the page to try again.";
    }
  });
})();
