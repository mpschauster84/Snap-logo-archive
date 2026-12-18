(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const login = $("login");
  const dashboard = $("dashboard");
  const editor = $("editor");
  const file = $("file");
  const preview = $("file-preview");
  const status = $("admin-status");
  const confirm = $("confirm");
  const folderForm = $("folder-form");
  const profileForm = $("profile-form");
  const fields = ["name", "character", "collection", "variant", "creator", "creator_url", "cost", "power", "ability", "notes"];
  let cards = [];
  let folders = [];
  let profiles = [];
  let profilePreviewUrl;
  let starterCards = [];
  let current = null;
  let draftId;
  let selectedImage;
  let pendingRemoval = null;
  let previewUrl;
  let bulkQueue = [];
  let bulkRunning = false;

  function showStatus(message, error = false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }
  function showPreview(src) {
    preview.replaceChildren();
    preview.hidden = !src;
    if (!src) return;
    const image = new Image();
    image.src = src;
    image.alt = "Card image preview";
    preview.append(image);
  }
  function fillFolderOptions(select, datalist) {
    const mine = select.value === "mine";
    const paths = new Map();
    for (const item of [...folders, ...cards]) {
      if ((item.mine === true) !== mine) continue;
      const segments = archive.folderParts(item.collection);
      for (let depth = 1; depth <= segments.length; depth++) {
        const path = segments.slice(0, depth).join(" > ");
        const key = archive.folderKey(path);
        if (!paths.has(key)) paths.set(key, path);
      }
    }
    datalist.replaceChildren(...[...paths.values()].sort().map(path => new Option(path, path)));
  }
  function refreshFolderOptions() {
    fillFolderOptions($("bulk-section"), $("bulk-folders"));
    fillFolderOptions($("editor-section"), $("editor-folders"));
  }
  function selectedProfile() {
    const mine = $("profile-section").value === "mine";
    const key = mine ? "owner" : $("profile-name").value.trim().normalize("NFC").toLowerCase();
    return profiles.find(item => item.key === key);
  }
  function refreshProfile() {
    const mine = $("profile-section").value === "mine";
    $("profile-name-label").hidden = mine;
    $("profile-name").required = !mine;
    if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    const file = $("profile-file").files[0];
    profilePreviewUrl = file?.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
    const current = selectedProfile();
    const holder = $("profile-preview");
    holder.replaceChildren();
    holder.hidden = !(profilePreviewUrl || current?.image_path);
    if (!holder.hidden) {
      const img = new Image();
      img.src = profilePreviewUrl || archive.imageUrl(current);
      img.alt = "Creator gallery image preview";
      holder.append(img);
    }
  }
  function updateEditor(item = null) {
    current = item;
    draftId = undefined;
    selectedImage = undefined;
    editor.reset();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = undefined;
    $("form-title").textContent = item ? "Edit card" : "Add a card";
    $("save").textContent = item ? "Save changes" : archive.online ? "Publish card" : "Save to preview";
    $("cancel").hidden = !item;
    file.required = !item;
    $("file-hint").textContent = item ? "Choose a file to replace the current image." : "PNG, JPG, WebP, GIF, or AVIF up to 12 MB.";
    for (const field of fields) editor.elements.namedItem(field).value = item?.[field] || "";
    $("editor-section").value = !item || item.mine === true ? "mine" : "guest";
    fillFolderOptions($("editor-section"), $("editor-folders"));
    showPreview(item ? archive.imageUrl(item, true) : "");
  }
  function action(text, label, listener) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button";
    button.textContent = text;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", listener);
    return button;
  }
  function renderList() {
    const list = $("admin-list");
    const items = archive.arrange(cards, { query: $("admin-query").value });
    list.replaceChildren();
    if (!items.length) {
      const message = document.createElement("p");
      message.textContent = cards.length ? "No matching cards." : "No cards published yet.";
      list.append(message);
      return;
    }
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "admin-item";
      const thumb = document.createElement("span");
      thumb.className = "image-well";
      const img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.src = archive.imageUrl(item, true);
      thumb.append(img);
      const name = document.createElement("strong");
      name.className = "admin-name";
      name.textContent = item.variant ? item.name + " · " + item.variant : item.name;
      const description = document.createElement("div");
      description.className = "admin-card-description";
      const folder = document.createElement("small");
      folder.textContent = archive.folderPath(item).join(" › ");
      description.append(name, folder);
      row.append(thumb, description,
        action("Edit", "Edit " + name.textContent, () => { updateEditor(item); $("form-title").focus(); }),
        action("Remove", "Remove " + name.textContent, () => {
          pendingRemoval = item;
          $("remove-text").textContent = "Remove “" + name.textContent + "” from the public gallery?";
          confirm.returnValue = "cancel";
          confirm.showModal();
        }));
      list.append(row);
    }
  }
  async function loadCards() {
    const [next, savedFolders, savedProfiles] = await Promise.all([archive.list(), archive.listFolders().catch(() => folders), archive.listProfiles()]);
    if (!current) archive.clearImageUrls?.();
    cards = next;
    folders = savedFolders;
    profiles = savedProfiles;
    const names = [...new Set([...cards.filter(item => item.mine !== true).map(item => item.creator || "Uncredited"), ...profiles.filter(item => !item.mine).map(item => item.name)])].sort();
    $("profile-names").replaceChildren(...names.map(name => new Option(name, name)));
    refreshProfile();
    refreshFolderOptions();
    const added = new Set(cards.map(item => item.id));
    const hasStarters = starterCards.some(item => !added.has(item.id));
    $("import").hidden = $("starter-note").hidden = !hasStarters;
    renderList();
  }
  async function showDashboard() {
    if (archive.online && !await archive.isOwner()) {
      await archive.endSession().catch(() => {});
      throw new Error("This session does not have owner access.");
    }
    if (archive.online) starterCards = await archive.readStarters().catch(() => []);
    await loadCards();
    updateEditor();
    login.hidden = true;
    dashboard.hidden = false;
    $("sign-out").hidden = !archive.online;
  }
  function showLogin() {
    updateEditor();
    login.reset();
    login.hidden = false;
    dashboard.hidden = true;
    $("sign-out").hidden = true;
  }
  async function mutate(work, report = showStatus) {
    dashboard.inert = true;
    $("sign-out").disabled = true;
    report("Saving…");
    try {
      const message = await work();
      try { await loadCards(); report(message); }
      catch { report(message + " Reload the page to refresh the list.", true); }
    } catch (error) {
      if (archive.online && !archive.hasSession()) {
        showLogin();
        showStatus(error.message, true);
      } else {
        report(error.message || "The change could not be saved.", true);
      }
    } finally {
      dashboard.inert = false;
      $("sign-out").disabled = false;
    }
  }

  file.addEventListener("change", () => {
    selectedImage = undefined;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const selected = file.files[0];
    previewUrl = selected?.type.startsWith("image/") ? URL.createObjectURL(selected) : undefined;
    showPreview(previewUrl || (current ? archive.imageUrl(current, true) : ""));
    const name = editor.elements.namedItem("name");
    if (selected && !current && !name.value.trim()) name.value = archive.titleFromFilename(selected.name);
  });
  $("profile-section").addEventListener("change", refreshProfile);
  $("profile-name").addEventListener("input", refreshProfile);
  $("profile-file").addEventListener("change", refreshProfile);
  profileForm.addEventListener("submit", event => {
    event.preventDefault();
    const mine = $("profile-section").value === "mine";
    const name = mine ? "My Cards" : $("profile-name").value.trim();
    const chosen = $("profile-file").files[0];
    const previous = selectedProfile();
    void mutate(async () => {
      await archive.saveProfile(name, mine, chosen, previous);
      profileForm.reset();
      refreshProfile();
      return "Saved the gallery image for " + name + ".";
    }, (message, error = false) => {
      $("profile-status").textContent = message;
      $("profile-status").dataset.error = String(error);
    });
  });
  $("cancel").addEventListener("click", () => { updateEditor(); $("form-title").focus(); });
  $("admin-query").addEventListener("input", renderList);
  $("bulk-section").addEventListener("change", refreshFolderOptions);
  $("editor-section").addEventListener("change", refreshFolderOptions);
  folderForm.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(folderForm);
    const mine = values.get("section") === "mine";
    const collection = values.get("path").trim();
    void mutate(async () => {
      await archive.addFolder(mine, collection);
      folderForm.elements.namedItem("path").value = "";
      return "Folder created.";
    }, (message, error = false) => {
      $("folder-status").textContent = message;
      $("folder-status").dataset.error = String(error);
    });
  });
  editor.addEventListener("submit", event => {
    event.preventDefault();
    const values = new FormData(editor);
    const data = Object.fromEntries(fields.map(field => [field, values.get(field).trim()]));
    data.mine = values.get("section") === "mine";
    const selection = file.files[0];
    if (!data.name) { showStatus("Enter a card name.", true); editor.elements.namedItem("name").focus(); return; }
    if (data.creator_url && !archive.safeLink(data.creator_url)) {
      showStatus("Enter a creator link that starts with https:// or http://.", true);
      editor.elements.namedItem("creator_url").focus();
      return;
    }
    void mutate(async () => {
      if (selection) selectedImage ??= await archive.prepareImage(selection);
      if (!current) draftId ??= crypto.randomUUID();
      await archive.save(data, selectedImage, current, draftId);
      const verb = current || !archive.online ? "Saved" : "Published";
      updateEditor();
      return verb + " “" + data.name + "”.";
    });
  });
  confirm.addEventListener("close", () => {
    const item = pendingRemoval;
    pendingRemoval = null;
    if (confirm.returnValue !== "remove" || !item) return;
    void mutate(async () => {
      await archive.remove(item);
      if (current?.id === item.id) updateEditor();
      return "Removed “" + item.name + "”.";
    });
  });
  $("import").addEventListener("click", () => {
    void mutate(async () => {
      const present = new Set(cards.map(item => item.id));
      let imported = 0;
      for (const item of starterCards.filter(card => !present.has(card.id))) {
        try {
          const response = await fetch(item.asset);
          if (!response.ok) throw new Error("A starter image could not be loaded.");
          const blob = await response.blob();
          const original = new File([blob], item.original_name, { type: item.mime_type });
          const image = await archive.prepareImage(original);
          const data = Object.fromEntries(fields.map(field => [field, item[field] || ""]));
          await archive.save({ ...data, mine: item.mine === true }, image, null, item.id);
          imported += 1;
        } catch (error) {
          try { await loadCards(); } catch {}
          throw new Error(imported + " added before import stopped. " + error.message + " Reload before retrying.");
        }
      }
      return "Published " + imported + (imported === 1 ? " starter card." : " starter cards.");
    });
  });
  login.addEventListener("submit", async event => {
    event.preventDefault();
    const values = new FormData(login);
    const submit = login.querySelector("button");
    submit.disabled = true;
    showStatus("Signing in…");
    try {
      await archive.beginSession("", values.get("password"));
      login.reset();
      await showDashboard();
      showStatus("");
    } catch (error) {
      login.elements.namedItem("password").value = "";
      showStatus(error.message || "Could not sign in.", true);
    } finally { submit.disabled = false; }
  });

  $("bulk-files").addEventListener("change", () => {
    bulkQueue = Array.from($("bulk-files").files, file => ({ file, id: crypto.randomUUID(), done: false }));
    $("bulk-status").textContent = bulkQueue.length + (bulkQueue.length === 1 ? " card selected." : " cards selected.");
    $("bulk-errors").replaceChildren();
    $("bulk-errors").hidden = true;
    $("bulk-submit").textContent = "Upload selected cards";
  });
  $("bulk-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (bulkRunning) return;
    bulkRunning = true;
    dashboard.inert = true;
    $("sign-out").disabled = true;
    const report = $("bulk-status");
    const errors = $("bulk-errors");
    errors.replaceChildren();
    errors.hidden = true;
    const collection = $("bulk-collection").value.trim();
    const creator = $("bulk-creator").value.trim();
    const mine = $("bulk-section").value === "mine";
    try {
      for (let i = 0; i < bulkQueue.length; i++) {
        const entry = bulkQueue[i];
        if (entry.done) continue;
        report.textContent = "Uploading " + (i + 1) + " of " + bulkQueue.length + " — " + entry.file.name;
        try {
          const name = archive.titleFromFilename(entry.file.name);
          entry.image ??= await archive.prepareImage(entry.file);
          await archive.save({ name, collection, creator, mine }, entry.image, null, entry.id);
          entry.done = true;
          entry.image = null;
        } catch (error) {
          const item = document.createElement("li");
          item.textContent = entry.file.name + " — " + error.message;
          errors.append(item);
          errors.hidden = false;
          if (!archive.hasSession()) break;
        }
      }
      const published = bulkQueue.filter(entry => entry.done).length;
      const remaining = bulkQueue.length - published;
      report.textContent = published + " published." + (remaining ? " " + remaining + " still to upload." : "");
      $("bulk-submit").textContent = remaining ? "Retry remaining files" : "Upload selected cards";
      if (!remaining) {
        bulkQueue = [];
        $("bulk-form").reset();
      }
      if (!archive.hasSession()) {
        showLogin();
        showStatus("Sign in again to resume the batch.", true);
      } else {
        await loadCards().catch(() => showStatus("Reload the page to refresh the published cards list.", true));
      }
    } finally {
      bulkRunning = false;
      dashboard.inert = false;
      $("sign-out").disabled = false;
    }
  });
  $("sign-out").addEventListener("click", async () => {
    $("sign-out").disabled = true;
    dashboard.inert = true;
    try { await archive.endSession(); showStatus("Signed out."); }
    catch { showStatus("Signed out in this browser. The server could not confirm session revocation.", true); }
    finally {
      showLogin();
      $("sign-out").disabled = false;
      dashboard.inert = false;
    }
  });
  async function initialize() {
    $("local-note").hidden = archive.online;
    try {
      if (archive.online && !await archive.isOwner()) { showLogin(); return; }
      await showDashboard();
    }
    catch (error) { if (archive.online) showLogin(); showStatus(error.message, true); }
  }
  void initialize();
})();
