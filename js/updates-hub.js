/**
 * Centralised Public Software Update Centre Hub Controller (/updates/)
 * Dynamically lists all active official CikguJayResources products (STiM & STiM Helper).
 */
(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");

  const COPY = {
    ms: {
      loading: "Memuatkan senarai produk rasmi daripada Pusat Kemas Kini...",
      latestVersion: "Versi Stabil Terkini",
      notPublished: "Belum Diterbitkan",
      releaseDate: "Tarikh Keluaran",
      platforms: "Platform Tersedia",
      platformsPending: "Belum ada pakej diterbitkan",
      viewUpdates: "Lihat Kemas Kini",
      policyLicensed: "Pemegang Lesen STiM",
      policyAuth: "Pelanggan Disahkan",
      policyPublic: "Muat Turun Awam",
      error: "Tidak dapat memuatkan data Pusat Kemas Kini buat masa ini."
    },
    en: {
      loading: "Loading official products from the Software Update Centre...",
      latestVersion: "Latest Stable Version",
      notPublished: "Not Published Yet",
      releaseDate: "Release Date",
      platforms: "Available Platforms",
      platformsPending: "No published packages yet",
      viewUpdates: "View Updates",
      policyLicensed: "STiM License Holders",
      policyAuth: "Authenticated Access",
      policyPublic: "Public Download",
      error: "Unable to load Software Update Centre data right now."
    }
  };

  function getLang() {
    if (window.CJR && window.CJR.i18n && typeof window.CJR.i18n.getLang === "function") {
      return window.CJR.i18n.getLang() === "en" ? "en" : "ms";
    }
    return "ms";
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function productUpdatesHref(p) {
    if (p.id === "stim") return "../pages/products.html#kemas-kini-stim";
    if (p.id === "stim-helper") return "../stim-helper/index.html";
    return p.homepage_url ? `..${p.homepage_url}` : "../pages/products.html";
  }

  let cachedProducts = null;

  function render() {
    const root = document.getElementById("updates-hub-grid");
    if (!root || !cachedProducts) return;
    const lang = getLang();
    const L = COPY[lang] || COPY.ms;

    root.innerHTML = cachedProducts
      .map((p) => {
        const desc = lang === "en" ? (p.description_en || p.description_ms) : (p.description_ms || p.description_en);
        const logoSrc = p.logo_url && p.logo_url.startsWith("/") && !p.logo_url.startsWith("/api/")
          ? `..${p.logo_url}`
          : p.logo_url || "../assets/icons/favicon-192.png";

        const availPlats = Array.isArray(p.available_platforms) ? p.available_platforms : [];
        const platText = availPlats.length
          ? Array.from(new Set(availPlats.map((x) => `${x.os === "macos" ? "macOS" : "Windows"} (${x.arch})`))).join(", ")
          : L.platformsPending;

        const policyBadge =
          p.download_policy === "licensed"
            ? `<span class="uc-badge uc-badge--licensed">${esc(L.policyLicensed)}</span>`
            : p.download_policy === "authenticated"
            ? `<span class="uc-badge uc-badge--beta">${esc(L.policyAuth)}</span>`
            : `<span class="uc-badge uc-badge--stable">${esc(L.policyPublic)}</span>`;

        return `
          <article class="uc-hub-card">
            <div>
              <div class="uc-hub-card__head">
                <img src="${esc(logoSrc)}" alt="${esc(p.name)}" class="uc-hub-card__logo" width="56" height="56" />
                <div>
                  <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin-bottom:0.25rem;">
                    <h2 style="font-size:1.35rem;">${esc(p.name)}</h2>
                    ${policyBadge}
                  </div>
                  <p style="font-size:0.84rem;color:var(--color-text-muted);">${esc(p.full_name || p.publisher)}</p>
                </div>
              </div>

              <p style="color:var(--color-text-secondary);margin-top:1rem;font-size:0.94rem;">${esc(desc)}</p>

              <div class="uc-meta-grid">
                <div class="uc-meta-item">
                  <span>${esc(L.latestVersion)}</span>
                  <strong>${p.current_stable_version ? `v${esc(p.current_stable_version)}` : esc(L.notPublished)}</strong>
                </div>
                <div class="uc-meta-item">
                  <span>${esc(L.releaseDate)}</span>
                  <strong>${p.latest_release_date ? esc(p.latest_release_date) : "—"}</strong>
                </div>
                <div class="uc-meta-item">
                  <span>${esc(L.platforms)}</span>
                  <strong style="font-size:0.82rem;">${esc(platText)}</strong>
                </div>
              </div>
            </div>

            <div>
              <a href="${esc(productUpdatesHref(p))}" class="btn btn--mint btn--full">${esc(L.viewUpdates)} &rarr;</a>
            </div>
          </article>
        `;
      })
      .join("");
  }

  async function init() {
    const root = document.getElementById("updates-hub-grid");
    if (!root) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/products`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      cachedProducts = data.products || [];
      render();
    } catch (_) {
      const L = COPY[getLang()] || COPY.ms;
      root.innerHTML = `<div class="uc-empty" style="grid-column:1/-1;"><p style="color:var(--color-text-muted);">${esc(L.error)}</p></div>`;
    }
  }

  document.addEventListener("cjr:langchange", render);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
