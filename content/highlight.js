// Renders highlights via the CSS Custom Highlight API — never mutates the
// target page's DOM, so it can't break its layout, selectors or framework re-renders.
(function () {
  const NAME = "wa-annotation";
  const FLASH_NAME = "wa-annotation-flash";
  const supported = typeof CSS !== "undefined" && !!CSS.highlights && typeof Highlight !== "undefined";

  let mainHighlight = null;
  let flashHighlight = null;
  const rangesById = new Map();

  function ensureRegistered() {
    if (!supported) return false;
    if (!mainHighlight) {
      mainHighlight = new Highlight();
      CSS.highlights.set(NAME, mainHighlight);
    }
    if (!flashHighlight) {
      flashHighlight = new Highlight();
      CSS.highlights.set(FLASH_NAME, flashHighlight);
    }
    return true;
  }

  function injectStyle() {
    if (document.getElementById("wa-highlight-style")) return;
    const style = document.createElement("style");
    style.id = "wa-highlight-style";
    style.textContent = `
      ::highlight(${NAME}) { background-color: rgba(255, 201, 77, 0.55); }
      ::highlight(${FLASH_NAME}) { background-color: rgba(108, 93, 211, 0.55); }
    `;
    document.documentElement.appendChild(style);
  }

  function rebuild() {
    if (!mainHighlight) return;
    mainHighlight.clear();
    for (const range of rangesById.values()) mainHighlight.add(range);
  }

  function setHighlight(id, range) {
    if (!ensureRegistered()) return;
    rangesById.set(id, range);
    rebuild();
  }

  function removeHighlight(id) {
    rangesById.delete(id);
    rebuild();
  }

  function clearAll() {
    rangesById.clear();
    rebuild();
  }

  function getRange(id) {
    return rangesById.get(id) || null;
  }

  function flash(id) {
    if (!ensureRegistered()) return;
    const range = rangesById.get(id);
    if (!range) return;
    flashHighlight.clear();
    flashHighlight.add(range);
    setTimeout(() => flashHighlight.clear(), 1200);
  }

  function findAnnotationIdAtPoint(x, y) {
    let node, offset;
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (!pos) return null;
      node = pos.offsetNode;
      offset = pos.offset;
    } else if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (!r) return null;
      node = r.startContainer;
      offset = r.startOffset;
    } else {
      return null;
    }
    for (const [id, range] of rangesById.entries()) {
      try {
        if (range.comparePoint(node, offset) === 0) return id;
      } catch {
        // node not in the same tree as the range — not a match.
      }
    }
    return null;
  }

  window.WA = window.WA || {};
  window.WA.Highlight = {
    isSupported: () => supported,
    injectStyle,
    setHighlight,
    removeHighlight,
    clearAll,
    getRange,
    flash,
    findAnnotationIdAtPoint,
  };
})();
