(function () {
  const { Storage } = window.WA;
  const { CATEGORIES_BY_VALUE, PRIORITIES_BY_VALUE, DEFAULT_PRIORITY, PRIORITY_ORDER } = window.WA.Constants;
  const t = window.WA.I18n.t;
  window.WA.I18n.apply();

  const listEl = document.getElementById("list");
  const titleEl = document.getElementById("page-title");
  const urlEl = document.getElementById("page-url");
  const exportBtn = document.getElementById("export-page");
  const storageEl = document.getElementById("storage-usage");

  let currentTab = null;
  let currentUrlNormalized = null;

  function escapeHtml(s) {
    return (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function categoryBadge(category) {
    const cat = CATEGORIES_BY_VALUE[category];
    if (!cat) return "";
    return `<span class="badge" style="background:${cat.color}">${cat.label}</span>`;
  }

  function priorityTag(priority) {
    const prio = PRIORITIES_BY_VALUE[priority] || PRIORITIES_BY_VALUE[DEFAULT_PRIORITY];
    return `<span class="priority-tag" style="color:${prio.color}">${prio.dot} ${prio.label}</span>`;
  }

  function sortByImportance(annotations) {
    return [...annotations].sort((a, b) => {
      const pa = PRIORITY_ORDER[a.priority] ?? PRIORITY_ORDER[DEFAULT_PRIORITY];
      const pb = PRIORITY_ORDER[b.priority] ?? PRIORITY_ORDER[DEFAULT_PRIORITY];
      return pa - pb || a.createdAt.localeCompare(b.createdAt);
    });
  }

  function renderList(annotations) {
    if (!annotations.length) {
      listEl.className = "empty";
      listEl.innerHTML = `<div class="empty-icon">✎</div>${escapeHtml(t("emptyStateNoAnnotations"))}`;
      return;
    }
    listEl.className = "";
    listEl.innerHTML = sortByImportance(annotations)
      .map((a) => {
        const lost = a.status === "lost";
        const prio = PRIORITIES_BY_VALUE[a.priority] || PRIORITIES_BY_VALUE[DEFAULT_PRIORITY];
        return `
          <div class="card ${lost ? "lost" : ""}" data-id="${a.id}" style="border-left: 4px solid ${prio.color}">
            <div class="card-top">
              ${priorityTag(a.priority)}
              ${categoryBadge(a.category)}
              ${lost ? `<span class="lost-badge">${escapeHtml(t("lostBadge"))}</span>` : ""}
            </div>
            ${a.title ? `<div class="card-title">${escapeHtml(a.title)}</div>` : ""}
            <div class="quote">…${escapeHtml(a.anchor.prefix)}<mark>${escapeHtml(a.anchor.exactText)}</mark>${escapeHtml(a.anchor.suffix)}…</div>
            <div class="note">${escapeHtml(a.note)}</div>
            ${a.suggestedReplacement ? `<div class="replacement">→ ${escapeHtml(a.suggestedReplacement)}</div>` : ""}
            <div class="actions">
              ${lost ? "" : `<button class="ghost scroll-to" data-id="${a.id}">${escapeHtml(t("goToButton"))}</button>`}
              <button class="danger delete" data-id="${a.id}">${escapeHtml(t("deleteButton"))}</button>
            </div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll(".scroll-to").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (currentTab?.id) {
          chrome.tabs.sendMessage(currentTab.id, { type: "wa:scrollToAnnotation", id: btn.dataset.id });
        }
      });
    });
    listEl.querySelectorAll(".delete").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await Storage.deleteAnnotation(currentUrlNormalized, btn.dataset.id);
        refresh();
      });
    });
  }

  async function refresh() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    if (!tab?.url || !/^https?:/.test(tab.url)) {
      titleEl.textContent = "—";
      urlEl.textContent = t("pageInfoDefaultUrl");
      currentUrlNormalized = null;
      listEl.className = "empty";
      listEl.innerHTML = `<div class="empty-icon">✎</div>${escapeHtml(t("emptyStateNoPage"))}`;
      exportBtn.disabled = true;
      storageEl.textContent = "";
      return;
    }
    exportBtn.disabled = false;
    currentUrlNormalized = Storage.normalizeUrl(tab.url);
    titleEl.textContent = tab.title || tab.url;
    urlEl.textContent = tab.url;
    const annotations = await Storage.getAnnotationsForUrl(currentUrlNormalized);
    renderList(annotations);

    const { used, quota } = await Storage.getBytesInUse();
    storageEl.textContent = `${t("storageUsageLabel")} : ${(used / 1024).toFixed(1)} ${t("kiloBytesUnit")} / ${(quota / 1024 / 1024).toFixed(0)} ${t("megaBytesUnit")}`;
  }

  exportBtn.addEventListener("click", async () => {
    if (!currentUrlNormalized) return;
    const annotations = await Storage.getAnnotationsForUrl(currentUrlNormalized);
    const payload = Storage.buildExportPayload(
      { type: "page", value: currentUrlNormalized },
      [{ urlNormalized: currentUrlNormalized, annotations }]
    );
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const stamp = payload.exportedAt.replace(/[:.]/g, "-");
    chrome.downloads.download({ url, filename: `annota-page-${stamp}.json`, saveAs: true });
  });

  chrome.tabs.onActivated.addListener(refresh);
  chrome.tabs.onUpdated.addListener((_id, changeInfo) => {
    if (changeInfo.status === "complete" || changeInfo.url) refresh();
  });

  // The bug the user reported: annotations saved from the content script
  // (mouseup → popover → save) never reached the panel while it stayed open
  // on the same tab, because only tab-switch/navigation triggered a refresh.
  // Storage is the one thing both sides always touch, so listen there instead.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !currentUrlNormalized) return;
    if (`annotations::${currentUrlNormalized}` in changes) refresh();
  });

  refresh();
})();
