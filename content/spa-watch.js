// SPA URL-change detection. Stub for M0/M1 — real implementation lands in M3
// (history.pushState/replaceState patch + popstate/hashchange + webNavigation relay).
(function () {
  function onUrlChange(_callback) {
    // no-op for now
  }

  window.WA = window.WA || {};
  window.WA.SpaWatch = { onUrlChange };
})();
