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
  const clear = $("clear");
  const results = $("count").parentElement;
  const directory = $("directory");
  const params = new URLSearchParams(location.search);
  const myCards = archive.sectionName(true);
  const highlighted = archive.sectionName(false);
  const folder = archive.folderParts(params.get("folder"));
  if (archive.folderKey(folder[0] || "") === "guest creators") folder[0] = highlighted;
  const inHighlighted = archive.inFolder(folder, [highlighted]);
  const creatorScope = inHighlighted ? params.get("creator") || "" : "";
  const creatorDirectory = inHighlighted && folder.length === 1 && !creatorScope;
  const direct = params.get("view") === "unfiled";
  let rows = [];
  let folders = [];
  let profiles = [];
  let collection = folder.length ? "" : params.get("collection") || "";
  let galleryUrl;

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
    card.addEventListener("click", () => openDetails(item));
    return card;
  }
  function addOptions(select, values, placeholder) {
    select.replaceChildren(new Option(placeholder, ""));
    for (const value of values) select.add(new Option(select === costFilter ? value + " Cost" : value, value));
  }
  function fillFilters() {
    const names = new Map(rows.map(item => [archive.folderKey(archive.creatorName(item)), archive.creatorName(item)]));
    if (creatorScope) names.set(archive.folderKey(creatorScope), creatorScope);
    addOptions(creatorFilter, [...names.values()].sort(), "Everyone");
    creatorFilter.disabled = Boolean(creatorScope);
    const costs = [...new Set(rows.map(item => String(item.cost ?? "")).filter(Boolean))];
    addOptions(costFilter, costs.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), "Any cost");
  }
  function galleryLink(path = [], creator = "", view = "") {
    const url = new URL("./gallery.html", location.href);
    if (path.length) url.searchParams.set("folder", path.join(" > "));
    if (creator) url.searchParams.set("creator", creator);
    if (view) url.searchParams.set("view", view);
    url.hash = "collection";
    return url.href;
  }
  function readFilters() {
    query.value = params.get("q") || "";
    abilityFilter.value = params.get("ability") || "";
    const creator = params.get("creator") || "";
    creatorFilter.value = [...creatorFilter.options].find(option => archive.folderKey(option.value) === archive.folderKey(creator))?.value || "";
    costFilter.value = params.get("cost") || "";
    order.value = params.get("sort") || "mine";
    if (!order.value) order.value = "mine";
  }
  function updateFilters() {
    const url = new URL("./gallery.html", location.href);
    const filters = {
      q: query.value.trim(), ability: abilityFilter.value.trim(), creator: creatorScope || creatorFilter.value,
      cost: costFilter.value, sort: order.value === "mine" ? "" : order.value, collection,
    };
    for (const [key, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
    render();
  }
  function folderItem(name, href) {
    const item = element("li");
    const label = element(href ? "a" : "span", "folder-link", name);
    if (href) label.href = href;
    else label.setAttribute("aria-current", "page");
    item.append(label);
    return item;
  }
  function childFolders(paths) {
    const children = new Map();
    for (const path of paths) {
      if (path.length <= folder.length || !archive.inFolder(path, folder)) continue;
      const child = path[folder.length];
      const key = archive.folderKey(child);
      if (!children.has(key)) children.set(key, child);
    }
    return [...children.values()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }
  function renderFolders(children, showChildren) {
    $("folder-nav").hidden = false;
    const crumbs = [folderItem("All cards", folder.length || collection ? galleryLink() : "")];
    if (folder.length) {
      crumbs.push(folderItem(folder[0], folder.length > 1 || creatorScope || direct ? galleryLink([folder[0]]) : ""));
      if (creatorScope) crumbs.push(folderItem(creatorScope, folder.length > 1 || direct ? galleryLink([highlighted], creatorScope) : ""));
      folder.slice(1).forEach((part, i) => {
        const path = folder.slice(0, i + 2);
        crumbs.push(folderItem(part, path.length < folder.length || direct ? galleryLink(path, creatorScope) : ""));
      });
      if (direct) crumbs.push(folderItem("Unfiled cards"));
    }
    $("folder-breadcrumbs").replaceChildren(...crumbs);
    const list = $("folder-children");
    list.hidden = !showChildren || children.length === 0;
    list.replaceChildren(...(list.hidden ? [] : children.map(child => folderItem(child, galleryLink([...folder, child], creatorScope)))));
  }
  function directoryTile(name, href, subtitle, icon) {
    const tile = element("a", "creator-tile");
    tile.href = href;
    const caption = element("span", "tile-caption");
    caption.append(element("strong", "", name));
    if (subtitle) caption.append(element("small", "", subtitle));
    if (icon) tile.append(icon);
    tile.append(caption);
    return tile;
  }
  function creatorTiles() {
    const creators = new Map();
    for (const profile of profiles.filter(item => !item.mine)) {
      creators.set(profile.key, { name: profile.name, profile, count: 0 });
    }
    for (const card of rows.filter(item => item.mine !== true)) {
      const name = archive.creatorName(card);
      const key = archive.folderKey(name);
      if (!creators.has(key)) creators.set(key, { name, count: 0 });
      creators.get(key).count++;
    }
    return [...creators.values()].sort((a, b) => a.name.localeCompare(b.name)).map(person => {
      const icon = element("span", "creator-icon image-well");
      icon.setAttribute("aria-hidden", "true");
      if (person.profile) icon.append(cardImage(person.profile, true));
      else icon.textContent = person.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
      return directoryTile(person.name, galleryLink([highlighted], person.name), cardCount(person.count), icon);
    });
  }
  function cardCount(count) {
    return count + (count === 1 ? " card" : " cards");
  }
  function showDirectory(tiles, title, message) {
    $("collection-title").textContent = title;
    $("card-toolbar").hidden = true;
    results.hidden = true;
    grid.replaceChildren();
    directory.className = "creator-gallery";
    directory.replaceChildren(...tiles);
    directory.hidden = !tiles.length;
    empty.hidden = Boolean(tiles.length);
    empty.textContent = message;
  }
  function render() {
    const scopedRows = creatorScope ? rows.filter(item => item.mine !== true && archive.sameCreator(item, creatorScope)) : rows;
    const children = childFolders(creatorScope ? scopedRows.map(archive.folderPath) : folders);
    const chooseSet = !direct && folder.length === 1 && (creatorScope || archive.inFolder(folder, [myCards])) && children.length > 0;
    renderFolders(children, !creatorDirectory && !chooseSet && !direct);
    if (creatorDirectory) {
      showDirectory(creatorTiles(), highlighted, "No highlighted creators yet.");
      return;
    }
    const available = direct ? scopedRows.filter(item => archive.folderPath(item).length === folder.length) : scopedRows;
    if (chooseSet) {
      const tiles = children.map(child => {
        const path = [...folder, child];
        const count = scopedRows.filter(item => archive.inFolder(archive.folderPath(item), path)).length;
        return directoryTile(child, galleryLink(path, creatorScope), cardCount(count));
      });
      const unfiled = scopedRows.filter(item => archive.folderPath(item).length === folder.length && archive.inFolder(archive.folderPath(item), folder)).length;
      if (unfiled) tiles.push(directoryTile("Unfiled cards", galleryLink(folder, creatorScope, "unfiled"), cardCount(unfiled)));
      showDirectory(tiles, creatorScope || myCards, "");
      return;
    }
    directory.hidden = true;
    $("card-toolbar").hidden = false;
    results.hidden = false;
    const matches = archive.arrange(available, {
      query: query.value, collection, creator: creatorScope || creatorFilter.value, cost: costFilter.value,
      ability: abilityFilter.value, folder, order: order.value,
    });
    const filtered = Boolean(query.value.trim() || collection || (!creatorScope && creatorFilter.value) || costFilter.value || abilityFilter.value.trim());
    $("count").textContent = cardCount(matches.length);
    $("collection-title").textContent = direct ? "Unfiled cards" : folder.length > 1 ? folder.at(-1) : creatorScope || folder.at(-1) || collection || "Explore cards";
    clear.hidden = !filtered;
    empty.hidden = Boolean(matches.length);
    empty.textContent = filtered ? "No cards match those filters." : folder.length ? "No cards in this folder yet." : "No cards have been published yet.";
    grid.replaceChildren(...matches.map(makeCard));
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
    locationLink.href = galleryLink(path, item.mine === true ? "" : archive.creatorName(item),
      path.length === 1 ? "unfiled" : "");
    parts.push(locationLink);
    if (item.creator) {
      const credit = element("a", "meta-chip creator-link", "Created by " + item.creator);
      credit.href = item.mine === true ? galleryLink([myCards]) : galleryLink([highlighted], item.creator);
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
    if (!dialog.open) {
      galleryUrl = new URL(location.href);
      if (galleryUrl.hash.startsWith("#card-")) galleryUrl.hash = "";
      dialog.showModal();
      history.replaceState(null, "", archive.cardUrl(item));
    }
  }
  function syncDetails() {
    const id = location.hash.startsWith("#card-") ? location.hash.slice(6) : "";
    const item = rows.find(record => record.id === id);
    if (item) openDetails(item);
    else if (dialog.open) dialog.close();
  }

  clear.addEventListener("click", () => {
    query.value = "";
    collection = "";
    if (!creatorScope) creatorFilter.value = "";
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
    if (galleryUrl) history.replaceState(null, "", galleryUrl);
    galleryUrl = undefined;
  });
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-status").textContent = "Card link copied.";
    } catch { $("copy-status").textContent = "Copy the link from your browser’s address bar."; }
  });

  Promise.allSettled([
    archive.list(), archive.readStarters(), archive.listFolders(), creatorDirectory ? archive.listProfiles() : [],
  ]).then(([live, starters, savedFolders, savedProfiles]) => {
    const starterCards = starters.status === "fulfilled" ? starters.value : [];
    rows = archive.mergeCards(live.status === "fulfilled" ? live.value : [], starterCards);
    profiles = savedProfiles.status === "fulfilled" ? savedProfiles.value : [];
    const roots = [{ mine: true }, { mine: false }];
    folders = [...roots, ...(savedFolders.status === "fulfilled" ? savedFolders.value : []), ...rows].map(archive.folderPath);
    fillFilters();
    readFilters();
    render();
    syncDetails();
    if (live.status === "rejected" && !creatorDirectory) {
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
