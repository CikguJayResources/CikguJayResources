/**
 * Public STiM Helper Page Controller — Uses shared multi-product widget
 */
(function () {
  "use strict";

  function init() {
    if (window.CJR && typeof window.CJR.mountProductUpdates === "function") {
      window.CJR.mountProductUpdates({
        productId: "stim-helper",
        displayName: "STiM Helper",
        downloadRootId: "stim-helper-download-root",
        changelogRootId: "stim-helper-changelog-root",
        historyRootId: "stim-helper-history-root",
        contactHref: "../pages/contact.html"
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
