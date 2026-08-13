// Shared storage layer for Web Annotator.
// Loaded both as a content script file and as a plain <script> in the side panel —
// no import/export, everything hangs off window.WA.Storage.
(function () {
  const SCHEMA_VERSION = 1;

  function normalizeUrl(rawUrl) {
    const u = new URL(rawUrl);
    return u.origin + u.pathname;
  }

  function getDomain(rawUrl) {
    return new URL(rawUrl).hostname;
  }

  function annotationsKey(urlNormalized) {
    return `annotations::${urlNormalized}`;
  }

  function domainIndexKey(domain) {
    return `domainIndex::${domain}`;
  }

  async function getMeta() {
    const { meta } = await chrome.storage.local.get("meta");
    return meta || { totalCount: 0, schemaVersion: SCHEMA_VERSION, lastExportAt: null };
  }

  async function updateMeta(patch) {
    const meta = await getMeta();
    const next = { ...meta, ...patch };
    await chrome.storage.local.set({ meta: next });
    return next;
  }

  async function getAnnotationsForUrl(urlNormalized) {
    const key = annotationsKey(urlNormalized);
    const result = await chrome.storage.local.get(key);
    return result[key] || [];
  }

  async function getDomainIndex(domain) {
    const key = domainIndexKey(domain);
    const result = await chrome.storage.local.get(key);
    return result[key] || [];
  }

  async function addUrlToDomainIndex(urlNormalized, domain) {
    const key = domainIndexKey(domain);
    const current = await getDomainIndex(domain);
    if (!current.includes(urlNormalized)) {
      current.push(urlNormalized);
      await chrome.storage.local.set({ [key]: current });
    }
  }

  function makeId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }

  // Read-merge-write to reduce (not eliminate) multi-tab race windows on the same URL.
  async function saveAnnotation(urlNormalized, domain, annotation) {
    const key = annotationsKey(urlNormalized);
    const current = await getAnnotationsForUrl(urlNormalized);
    const isNew = !annotation.id;
    const id = annotation.id || makeId();
    const now = annotation.createdAt || annotation._now;
    const next = isNew
      ? [...current, { ...annotation, id, createdAt: now, updatedAt: now }]
      : current.map((a) => (a.id === id ? { ...a, ...annotation, id, updatedAt: annotation._now } : a));

    await chrome.storage.local.set({ [key]: next });
    await addUrlToDomainIndex(urlNormalized, domain);
    if (isNew) {
      const meta = await getMeta();
      await updateMeta({ totalCount: (meta.totalCount || 0) + 1 });
    }
    return next.find((a) => a.id === id);
  }

  async function deleteAnnotation(urlNormalized, id) {
    const key = annotationsKey(urlNormalized);
    const current = await getAnnotationsForUrl(urlNormalized);
    const next = current.filter((a) => a.id !== id);
    await chrome.storage.local.set({ [key]: next });
    const meta = await getMeta();
    await updateMeta({ totalCount: Math.max(0, (meta.totalCount || 0) - 1) });
  }

  async function getAllAnnotationEntries() {
    const all = await chrome.storage.local.get(null);
    return Object.entries(all)
      .filter(([k]) => k.startsWith("annotations::"))
      .map(([k, annotations]) => ({ urlNormalized: k.slice("annotations::".length), annotations }));
  }

  async function getBytesInUse() {
    const used = await chrome.storage.local.getBytesInUse(null);
    const quota = chrome.storage.local.QUOTA_BYTES || 10 * 1024 * 1024;
    return { used, quota };
  }

  // Reviewers weigh remarks by importance first — sort blocking > important >
  // minor so the export/side-panel order itself signals what to act on first.
  function byImportance(a, b) {
    const { PRIORITY_ORDER, DEFAULT_PRIORITY } = window.WA.Constants;
    const pa = PRIORITY_ORDER[a.priority] ?? PRIORITY_ORDER[DEFAULT_PRIORITY];
    const pb = PRIORITY_ORDER[b.priority] ?? PRIORITY_ORDER[DEFAULT_PRIORITY];
    return pa - pb || a.createdAt.localeCompare(b.createdAt);
  }

  function buildExportPayload(scope, entries) {
    const pages = entries
      .filter((e) => e.annotations.length > 0)
      .map((e) => {
        const first = e.annotations[0];
        return {
          url: first.url,
          pageTitle: first.pageTitle,
          domain: first.domain,
          annotations: [...e.annotations].sort(byImportance).map((a) => ({
            id: a.id,
            createdAt: a.createdAt,
            updatedAt: a.updatedAt,
            status: a.status,
            anchor: a.anchor,
            title: a.title ?? null,
            category: a.category ?? null,
            note: a.note,
            suggestedReplacement: a.suggestedReplacement ?? null,
            priority: a.priority ?? window.WA.Constants.DEFAULT_PRIORITY,
          })),
        };
      });

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: SCHEMA_VERSION,
      scope,
      annotationCount: pages.reduce((sum, p) => sum + p.annotations.length, 0),
      pages,
    };
  }

  function exportPayloadToMarkdown(payload) {
    const t = window.WA.I18n.t;
    const lines = [`# ${t("exportHeading")} (${payload.exportedAt})`, ""];
    for (const page of payload.pages) {
      lines.push(`## ${page.pageTitle || page.url}`, "", `${t("urlLabel")}: ${page.url}`, "");
      for (const a of page.annotations) {
        const prio = window.WA.Constants.PRIORITIES_BY_VALUE[a.priority];
        const cat = window.WA.Constants.CATEGORIES_BY_VALUE[a.category];
        const heading = a.title || a.anchor.exactText;
        lines.push(`### ${prio ? prio.dot + " " : ""}${a.status === "lost" ? `⚠️ (${t("lostBadge")}) ` : ""}${heading}`);
        lines.push("");
        if (prio) lines.push(`- ${t("importanceFieldLabel")}: ${prio.label}`);
        if (cat) lines.push(`- ${t("typeFieldLabel")}: ${cat.label}`);
        lines.push(`- ${t("contextLabel")}: …${a.anchor.prefix || ""} **${a.anchor.exactText}** ${a.anchor.suffix || ""}…`);
        lines.push(`- ${t("selectorLabel")}: \`${a.anchor.cssSelector || t("noSelector")}\``);
        lines.push(`- ${t("noteLabel")}: ${a.note}`);
        if (a.suggestedReplacement) {
          lines.push(`- ${t("replacementFieldLabel")}: ${a.suggestedReplacement}`);
        }
        lines.push(`- ${t("capturedAtLabel")}: ${a.createdAt}`);
        lines.push("");
      }
    }
    return lines.join("\n");
  }

  window.WA = window.WA || {};
  window.WA.Storage = {
    SCHEMA_VERSION,
    normalizeUrl,
    getDomain,
    getAnnotationsForUrl,
    getDomainIndex,
    saveAnnotation,
    deleteAnnotation,
    getAllAnnotationEntries,
    getBytesInUse,
    buildExportPayload,
    exportPayloadToMarkdown,
    getMeta,
    updateMeta,
  };
})();
