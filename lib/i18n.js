// Thin wrapper around chrome.i18n for the side panel's static markup.
// Chrome picks the locale from the browser's own language settings and falls
// back to default_locale automatically — nothing to configure here.
(function () {
  function t(key, substitutions) {
    return chrome.i18n.getMessage(key, substitutions) || key;
  }

  function apply(root = document) {
    root.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });
  }

  window.WA = window.WA || {};
  window.WA.I18n = { t, apply };
})();
