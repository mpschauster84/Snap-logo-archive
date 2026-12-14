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
  function makeCard(item, index) {
    const card = element("button", "card" + (index < 4 ? " card-featured" : ""));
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
  function render() {
    const matches = archive.arrange(rows, query.value, collectionFilter.value, creatorFilter.value, order.value);
    const filtered = Boolean(query.value.trim() || collectionFilter.value || creatorFilter.value);
    $("count").textContent = matches.length + (matches.length === 1 ? " card" : " cards");
    $("hero-count").textContent = String(rows.length).padStart(2, "0") + " DESIGNS IN THE ARCHIVE";
    $("clear").hidden = !filtered;
    empty.hidden = Boolean(matches.length);
    empty.textContent = filtered ? "No cards match those filters. Try another search." : "The gallery is ready for its first upload.";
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
    if (item.collection) parts.push(element("span", "meta-chip", item.collection));
    if (item.creator) {
      const link = archive.safeLink(item.creator_url);
      if (link) {
        const anchor = element("a", "meta-chip creator-link", item.creator);
        anchor.href = link;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        parts.push(anchor);
      } else parts.push(element("span", "meta-chip", "Created by " + item.creator));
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
    render();
    query.focus();
  });
  query.addEventListener("input", render);
  collectionFilter.addEventListener("change", render);
  creatorFilter.addEventListener("change", render);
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

  Promise.all([archive.list(), archive.readStarters()]).then(([live, starters]) => {
    rows = archive.mergeCards(live, starters);
    fillFilters();
    render();
    syncDetails();
  }).catch(() => {
    archive.readStarters().then(starters => {
      rows = starters;
      fillFilters();
      render();
      syncDetails();
    }).catch(() => {
      $("count").textContent = "Gallery unavailable";
      empty.hidden = false;
      empty.textContent = "The cards couldn’t load. Reload the page to try again.";
    });
  });
})();
