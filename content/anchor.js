// Anchor capture + resolution: turns a page Selection Range into a durable
// description (CSS selector + text context), and resolves it back to a Range
// later. M1 scope: CSS-selector resolution only. Fuzzy text fallback added in M2.
(function () {
  const BLOCK_TAGS = new Set([
    "P", "DIV", "LI", "TD", "TH", "SECTION", "ARTICLE", "HEADER", "FOOTER",
    "MAIN", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6",
  ]);

  function getContainerElement(range) {
    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    let el = node;
    let depth = 0;
    while (el && el.parentElement && depth < 6) {
      if (BLOCK_TAGS.has(el.tagName)) return el;
      el = el.parentElement;
      depth++;
    }
    return node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  }

  function collectTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = n.parentElement;
        if (parent) {
          const style = getComputedStyle(parent);
          if (style.display === "none" || style.visibility === "hidden") {
            return NodeFilter.FILTER_REJECT;
          }
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    return nodes;
  }

  function getSurroundingText(range, container, contextLength) {
    const textNodes = collectTextNodes(container);
    let fullText = "";
    let startOffset = -1;
    let endOffset = -1;
    for (const node of textNodes) {
      const nodeStart = fullText.length;
      fullText += node.nodeValue;
      if (node === range.startContainer) startOffset = nodeStart + range.startOffset;
      if (node === range.endContainer) endOffset = nodeStart + range.endOffset;
    }
    if (startOffset === -1) startOffset = 0;
    if (endOffset === -1) endOffset = fullText.length;
    return {
      exactText: fullText.slice(startOffset, endOffset),
      prefix: fullText.slice(Math.max(0, startOffset - contextLength), startOffset),
      suffix: fullText.slice(endOffset, endOffset + contextLength),
    };
  }

  function isGenericClass(cls) {
    if (/^(css-|sc-|_|jsx-)/.test(cls)) return true;
    if (/^[a-z0-9]{6,}$/i.test(cls) && /\d/.test(cls)) return true;
    return false;
  }

  function attrSelector(attr, value) {
    return `[${attr}="${String(value).replace(/"/g, '\\"')}"]`;
  }

  function generateSelector(el) {
    if (el.id) return `#${CSS.escape(el.id)}`;
    for (const attr of ["data-testid", "data-qa", "data-test"]) {
      const val = el.getAttribute(attr);
      if (val) return attrSelector(attr, val);
    }

    const parts = [];
    let node = el;
    let depth = 0;
    while (node && node.nodeType === Node.ELEMENT_NODE && depth < 5) {
      if (node.id) {
        parts.unshift(`#${CSS.escape(node.id)}`);
        break;
      }
      const testAttr = ["data-testid", "data-qa", "data-test"].find((a) => node.getAttribute(a));
      if (testAttr) {
        parts.unshift(attrSelector(testAttr, node.getAttribute(testAttr)));
        break;
      }

      let part = node.tagName.toLowerCase();
      const usableClasses = Array.from(node.classList || []).filter((c) => !isGenericClass(c));
      if (usableClasses.length > 0) {
        part += "." + usableClasses.map((c) => CSS.escape(c)).join(".");
      }

      const parent = node.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (siblings.length > 1) {
          part += `:nth-of-type(${siblings.indexOf(node) + 1})`;
        }
      }
      parts.unshift(part);
      node = parent;
      depth++;
    }
    return parts.join(" > ");
  }

  function resolveSelector(selector) {
    if (!selector) return null;
    try {
      return document.querySelector(selector);
    } catch {
      return null;
    }
  }

  function verifyElementText(el, exactText) {
    return !!el && !!el.textContent && el.textContent.includes(exactText.trim());
  }

  function captureAnchor(range, contextLength = 40) {
    const container = getContainerElement(range);
    const { exactText, prefix, suffix } = getSurroundingText(range, container, contextLength);
    return {
      strategy: "css",
      cssSelector: generateSelector(container),
      exactText,
      prefix,
      suffix,
      tagName: container.tagName,
      role: container.getAttribute("role") || null,
    };
  }

  // Resolves an anchor to a live Range. M1: CSS selector only.
  // Returns { range, strategy } or null if it couldn't be located.
  function reanchor(anchor) {
    const el = resolveSelector(anchor.cssSelector);
    if (el && verifyElementText(el, anchor.exactText)) {
      const range = findTextRangeWithin(el, anchor.exactText);
      if (range) return { range, strategy: "css" };
    }
    return null;
  }

  function findTextRangeWithin(container, exactText) {
    const textNodes = collectTextNodes(container);
    let fullText = "";
    const boundaries = [];
    for (const node of textNodes) {
      boundaries.push({ node, start: fullText.length });
      fullText += node.nodeValue;
    }
    const idx = fullText.indexOf(exactText);
    if (idx === -1) return null;
    const endIdx = idx + exactText.length;

    const range = document.createRange();
    let set = 0;
    for (let i = 0; i < boundaries.length; i++) {
      const { node, start } = boundaries[i];
      const end = start + node.nodeValue.length;
      if (set === 0 && idx >= start && idx < end) {
        range.setStart(node, idx - start);
        set = 1;
      }
      if (set === 1 && endIdx >= start && endIdx <= end) {
        range.setEnd(node, endIdx - start);
        set = 2;
        break;
      }
    }
    return set === 2 ? range : null;
  }

  window.WA = window.WA || {};
  window.WA.Anchor = {
    getContainerElement,
    collectTextNodes,
    generateSelector,
    resolveSelector,
    verifyElementText,
    captureAnchor,
    reanchor,
    findTextRangeWithin,
  };
})();
