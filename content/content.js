// Main content-script orchestrator: wires selection capture, the popover,
// highlight rendering and storage together for the current page.
(function () {
  const { Storage, Anchor, Highlight, Popover } = window.WA;

  Highlight.injectStyle();

  const state = {
    urlNormalized: Storage.normalizeUrl(location.href),
    domain: Storage.getDomain(location.href),
    annotations: new Map(), // id -> annotation (in-memory cache for this page)
  };

  async function persistPatch(id, patch) {
    const current = state.annotations.get(id);
    if (!current) return;
    const updated = { ...current, ...patch, id, _now: new Date().toISOString() };
    const saved = await Storage.saveAnnotation(state.urlNormalized, state.domain, updated);
    state.annotations.set(id, saved);
  }

  async function loadAndRenderAnnotations() {
    Highlight.clearAll();
    state.annotations.clear();
    const stored = await Storage.getAnnotationsForUrl(state.urlNormalized);
    for (const annotation of stored) {
      state.annotations.set(annotation.id, annotation);
      const resolved = Anchor.reanchor(annotation.anchor);
      if (resolved) {
        Highlight.setHighlight(annotation.id, resolved.range);
        if (annotation.status !== "active") {
          await persistPatch(annotation.id, { status: "active" });
        }
      } else if (annotation.status !== "lost") {
        await persistPatch(annotation.id, { status: "lost" });
      }
    }
  }

  function handleSelectionMouseUp() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
    const text = selection.toString().trim();
    if (!text) return;
    const range = selection.getRangeAt(0).cloneRange();
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    Popover.show(rect, {
      onSave: async ({ title, category, note, suggestedReplacement, priority }) => {
        const anchor = Anchor.captureAnchor(range);
        const now = new Date().toISOString();
        const saved = await Storage.saveAnnotation(state.urlNormalized, state.domain, {
          url: location.href,
          pageTitle: document.title,
          urlNormalized: state.urlNormalized,
          domain: state.domain,
          anchor,
          title,
          category,
          note,
          suggestedReplacement,
          priority,
          status: "active",
          _now: now,
        });
        state.annotations.set(saved.id, saved);
        const resolved = Anchor.reanchor(saved.anchor);
        if (resolved) Highlight.setHighlight(saved.id, resolved.range);
        window.getSelection()?.removeAllRanges();
      },
    });
  }

  function handleClick(e) {
    if (!Highlight.isSupported()) return;
    const id = Highlight.findAnnotationIdAtPoint(e.clientX, e.clientY);
    if (!id) return;
    const annotation = state.annotations.get(id);
    const range = Highlight.getRange(id);
    if (!annotation || !range) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = range.getBoundingClientRect();
    Popover.show(rect, {
      existing: annotation,
      onSave: async ({ title, category, note, suggestedReplacement, priority }) => {
        await persistPatch(id, { title, category, note, suggestedReplacement, priority });
      },
      onDelete: async () => {
        await Storage.deleteAnnotation(state.urlNormalized, id);
        state.annotations.delete(id);
        Highlight.removeHighlight(id);
      },
    });
  }

  document.addEventListener("mouseup", () => setTimeout(handleSelectionMouseUp, 0));
  document.addEventListener("click", handleClick, true);

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "wa:scrollToAnnotation" && msg.id) {
      const range = Highlight.getRange(msg.id);
      if (range) {
        const target = range.startContainer.nodeType === Node.TEXT_NODE
          ? range.startContainer.parentElement
          : range.startContainer;
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        Highlight.flash(msg.id);
      }
    }
  });

  window.WA.SpaWatch.onUrlChange(() => {
    state.urlNormalized = Storage.normalizeUrl(location.href);
    state.domain = Storage.getDomain(location.href);
    loadAndRenderAnnotations();
  });

  loadAndRenderAnnotations();
})();
