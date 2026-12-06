(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const dialog = $("details");
  const query = $("query");
  const order = $("order");
  const grid = $("grid");
  const empty = $("empty");
  const alphabet = $("alphabet");
  const clear = $("clear");
  let rows = [];
  let letter = "";

  function element(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    return el;
  }

  function logoImage(item, thumbnail) {
    const image = element("img");
    image.src = archive.imageUrl(item, thumbnail);
    image.alt = thumbnail ? "" : item.name + " logo";
    image.decoding = "async";
    if (thumbnail) image.loading = "lazy";
    return image;
  }

  function makeCard(item) {
    const card = element("button", "card");
    card.type = "button";
    const image = element("span", "image-well");
    image.append(logoImage(item, true));
    const caption = element("span", "card-caption");
    const descriptions = element("span");
    descriptions.append(element("span", "card-name", item.name));
    const meta = [item.variant, item.credit ? "by " + item.credit : ""].filter(Boolean).join(" · ");
    if (meta) descriptions.append(element("span", "card-meta", meta));
    const arrow = element("span", "card-arrow");
    arrow.setAttribute("aria-hidden", "true");
    caption.append(descriptions, arrow);
    card.append(image, caption);
    card.addEventListener("click", () => {
      history.replaceState(null, "", "#logo-" + item.id);
      openDetails(item);
    });
    return card;
  }

  function render() {
    const matches = archive.arrange(rows, query.value, letter, order.value);
    const filtered = Boolean(letter || query.value.trim());
    $("count").textContent = matches.length + (matches.length === 1 ? " logo" : " logos");
    clear.hidden = !filtered;
    empty.hidden = Boolean(matches.length);
    empty.textContent = filtered ? "No logos match this search." : "The archive is empty.";
    grid.replaceChildren(...matches.map(makeCard));
    for (const button of alphabet.children) {
      button.setAttribute("aria-pressed", String(button.dataset.letter === letter));
    }
  }

  function showOptional(id, content) {
    const el = $(id);
    el.textContent = content;
    el.hidden = !content;
  }

  function openDetails(item) {
    $("logo-title").textContent = item.name;
    showOptional("logo-variant", item.variant);
    showOptional("logo-notes", item.notes);
    $("detail-image").replaceChildren(logoImage(item, false));
    const credit = $("logo-credit");
    const creditUrl = archive.safeLink(item.credit_url);
    credit.replaceChildren();
    credit.hidden = !(item.credit || creditUrl);
    if (creditUrl) {
      const link = element("a", "", item.credit || "Source");
      link.href = creditUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      credit.append("Credit: ", link);
    } else if (item.credit) {
      credit.textContent = "Credit: " + item.credit;
    }

    const download = $("download");
    download.href = archive.downloadUrl(item);
    download.download = item.original_name;
    $("copy-status").textContent = "";
    if (!dialog.open) dialog.showModal();
  }

  function syncDetails() {
    const id = location.hash.startsWith("#logo-") ? location.hash.slice(6) : "";
    const item = rows.find(record => record.id === id);
    if (item) openDetails(item);
    else if (dialog.open) dialog.close();
  }

  for (const value of ["", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"]) {
    const button = element("button", "", value || "All");
    button.type = "button";
    button.dataset.letter = value;
    button.setAttribute("aria-label", value === "#" ? "Numbers and symbols" : value || "All letters");
    button.addEventListener("click", () => { letter = value; render(); });
    alphabet.append(button);
  }
  clear.addEventListener("click", () => {
    letter = "";
    query.value = "";
    render();
    query.focus();
  });
  query.addEventListener("input", render);
  order.addEventListener("change", render);
  window.addEventListener("hashchange", syncDetails);
  dialog.addEventListener("close", () => {
    if (location.hash.startsWith("#logo-")) history.replaceState(null, "", location.pathname + location.search);
  });
  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy-status").textContent = "Link copied.";
    } catch {
      $("copy-status").textContent = "Copy the link from your browser’s address bar.";
    }
  });

  archive.list().then(result => {
    rows = result;
    render();
    syncDetails();
  }).catch(() => {
    $("count").textContent = "Archive unavailable";
    empty.hidden = false;
    empty.textContent = "The logos couldn’t load. Reload the page to try again.";
  });
})();
