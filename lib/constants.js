// Shared vocabulary for annotations — used by the popover (content script)
// and the side panel, so the two stay in sync automatically. Labels are
// resolved through chrome.i18n so they follow the browser's language.
(function () {
  const t = window.WA.I18n.t;

  const CATEGORIES = [
    { value: "content", label: t("categoryContent"), color: "#3B82F6" },
    { value: "bug", label: t("categoryBug"), color: "#EF4444" },
    { value: "suggestion", label: t("categorySuggestion"), color: "#22C55E" },
    { value: "question", label: t("categoryQuestion"), color: "#F59E0B" },
  ];

  // "Importance" — deliberately a 3-level, plain-language choice (not a raw
  // numeric weight) so anyone annotating can signal how strongly they feel
  // about a remark without having to think about a scale.
  const PRIORITIES = [
    { value: "minor", label: t("priorityMinor"), dot: "⚪", color: "#9CA3AF" },
    { value: "important", label: t("priorityImportant"), dot: "🟠", color: "#F59E0B" },
    { value: "blocking", label: t("priorityBlocking"), dot: "🔴", color: "#EF4444" },
  ];
  const DEFAULT_PRIORITY = "important";
  // blocking > important > minor, for sorting reviewer-facing lists/exports.
  const PRIORITY_ORDER = { blocking: 0, important: 1, minor: 2 };

  function byValue(list) {
    return Object.fromEntries(list.map((item) => [item.value, item]));
  }

  window.WA = window.WA || {};
  window.WA.Constants = {
    CATEGORIES,
    CATEGORIES_BY_VALUE: byValue(CATEGORIES),
    PRIORITIES,
    PRIORITIES_BY_VALUE: byValue(PRIORITIES),
    DEFAULT_PRIORITY,
    PRIORITY_ORDER,
  };
})();
