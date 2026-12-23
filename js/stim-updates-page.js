/**
 * Public STiM Official Updates Widget Mount (pages/products.html)
 */
(function () {
  "use strict";

  function init() {
    if (window.CJR && typeof window.CJR.mountProductUpdates === "function") {
      window.CJR.mountProductUpdates({
        productId: "stim",
        displayName: "STiM",
        downloadRootId: "stim-download-root",
        changelogRootId: "stim-changelog-root",
        historyRootId: "stim-history-root",
        contactHref: "contact.html"
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
