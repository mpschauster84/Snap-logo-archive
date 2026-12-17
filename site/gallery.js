(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const dialog = $("details");
  const query = $("query");
  const collectionFilter = $("collection-filter");
  const creatorFilter = $("creator-filter");
  const order = $("order");
  const grid = $("grid");
  const empty = $("empty");
  let rows = [];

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
    const meta = [item.variant, item.collection].filter(Boolean).join(" · ");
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
    for (const value of values) select.add(new Option(value, value));
  }
  function fillFilters() {
    addOptions(collectionFilter, [...new Set(rows.map(item => item.collection).filter(Boolean))].sort(), "All collections");
    addOptions(creatorFilter, [...new Set(rows.map(item => item.creator).filter(Boolean))].sort(), "Everyone");
  }
  function filterLink(key, value) {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set(key, value);
    url.hash = "collection";
    return url.href;
  }
  function readFilters() {
    const params = new URLSearchParams(location.search);
    collectionFilter.value = params.get("collection") || "";
    creatorFilter.value = params.get("creator") || "";
  }
  function updateFilters() {
    const url = new URL(location.href);
    for (const [key, value] of [["collection", collectionFilter.value], ["creator", creatorFilter.value]]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    history.replaceState(null, "", url);
    render();
  }
  function renderFeatured() {
    const newest = archive.arrange(rows);
    const collection = newest.find(item => item.collection)?.collection;
    const featured = collection ? newest.filter(item => item.collection === collection) : newest;
    $("featured").hidden = featured.length === 0;
    $("featured-label").hidden = !collection;
    $("featured-title").textContent = collection || "Recently added";
    $("featured-link").hidden = !collection;
    if (collection) $("featured-link").href = filterLink("collection", collection);
    $("featured-grid").replaceChildren(...featured.slice(0, 4).map(makeCard));
  }
  function render() {
    const matches = archive.arrange(rows, query.value, collectionFilter.value, creatorFilter.value, order.value);
    const filtered = Boolean(query.value.trim() || collectionFilter.value || creatorFilter.value);
    $("count").textContent = matches.length + (matches.length === 1 ? " card" : " cards");
    $("collection-title").textContent = creatorFilter.value ? "Cards by " + creatorFilter.value : collectionFilter.value || "Browse the cards";
    $("clear").hidden = !filtered;
    empty.hidden = Boolean(matches.length);
    empty.textContent = filtered ? "No cards match those filters. Try another search." : "No cards have been published yet.";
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
    if (item.collection) {
      const collection = element("a", "meta-chip creator-link", item.collection);
      collection.href = filterLink("collection", item.collection);
      parts.push(collection);
    }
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
    collectionFilter.value = "";
    creatorFilter.value = "";
    updateFilters();
    query.focus();
  });
  query.addEventListener("input", render);
  collectionFilter.addEventListener("change", updateFilters);
  creatorFilter.addEventListener("change", updateFilters);
  order.addEventListener("change", render);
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

  Promise.allSettled([archive.list(), archive.readStarters()]).then(([live, starters]) => {
    const starterCards = starters.status === "fulfilled" ? starters.value : [];
    rows = archive.mergeCards(live.status === "fulfilled" ? live.value : [], starterCards);
    fillFilters();
    readFilters();
    renderFeatured();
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
