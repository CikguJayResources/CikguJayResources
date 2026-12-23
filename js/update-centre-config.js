/**
 * CikguJayResources Software Update Centre — API Base Configuration
 * Automatically targets local Wrangler dev server on localhost/127.0.0.1
 * and https://updates-api.cikgujayresources.my in production.
 */
(function () {
  "use strict";
  const host = window.location.hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  window.CJR_UPDATE_API_BASE =
    window.CJR_UPDATE_API_BASE ||
    (isLocal ? "http://127.0.0.1:8787" : "https://cjr-update-centre.ahmedbaihaki01-de5.workers.dev");
})();
