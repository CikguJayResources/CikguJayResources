/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — SHARED GLOBAL SITE CHROME (HEADER, MOBILE DRAWER & FOOTER)
 * Single reusable source of truth across all public pages:
 * Utama · STiM · STiM Helper · Tentang · FAQ · Hubungi + BM/EN + Lesen Sekolah
 * ==========================================================================
 */

(function () {
  "use strict";

  const TELEGRAM_URL = "https://t.me/+88J_rELDVDQ2MTQ1";
  const DEMO_URL = "https://drive.google.com/drive/folders/1BQvZ1HqFFkTlLWcPjMuRIpewvRudAHbI?usp=sharing";
  const CHECKOUT_URL = "https://cikgujayresources.bcl.my/form/stim-school-time-manager-bycikgujayresources";

  const TELEGRAM_SVG =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z"/></svg>';

  function detectRootPrefix() {
    const bodyRoot = document.body?.getAttribute("data-root");
    if (bodyRoot !== null && bodyRoot !== undefined) return bodyRoot;
    const p = window.location.pathname.replace(/\\/g, "/").toLowerCase();
    if (
      p.includes("/pages/") ||
      p.includes("/stim-helper/") ||
      p.includes("/updates/") ||
      p.includes("/sam/") ||
      p.includes("/sekolah/")
    ) {
      return "../";
    }
    return "";
  }

  function detectActiveKey() {
    if (document.body && document.body.hasAttribute("data-nav-active")) {
      return document.body.getAttribute("data-nav-active") || "";
    }
    const p = window.location.pathname.replace(/\\/g, "/").toLowerCase();
    if (p.includes("/stim-helper")) return "stim-helper";
    if (p.includes("/pages/products") || p.includes("/pages/product-details")) return "stim";
    if (p.includes("/pages/about")) return "about";
    if (p.includes("/pages/faq")) return "faq";
    if (p.includes("/pages/contact")) return "contact";
    if (p.includes("/updates")) return "updates";
    if (p.includes("/sam") || p.includes("/sekolah")) return "sam";
    if (p === "/" || p === "/index.html") return "home";
    return "";
  }

  function buildNavItems(root) {
    return [
      { key: "home", href: `${root}index.html`, i18n: "nav.home", label: "Utama" },
      { key: "stim", href: `${root}pages/products.html`, i18n: "nav.products", label: "STiM" },
      { key: "stim-helper", href: `${root}stim-helper/index.html`, i18n: "nav.stimHelper", label: "STiM Helper" },
      { key: "about", href: `${root}pages/about.html`, i18n: "nav.about", label: "Tentang" },
      { key: "faq", href: `${root}pages/faq.html`, i18n: "nav.faq", label: "FAQ" },
      { key: "contact", href: `${root}pages/contact.html`, i18n: "nav.contact", label: "Hubungi" }
    ];
  }

  function renderHeaderMarkup(root, activeKey) {
    const items = buildNavItems(root);
    const desktopLinks = items
      .map((item) => {
        const active = item.key === activeKey;
        return `<li><a href="${item.href}" class="nav-link${active ? " is-active" : ""}"${
          active ? ' aria-current="page"' : ""
        } data-i18n="${item.i18n}">${item.label}</a></li>`;
      })
      .join("");

    return `
      <div class="container nav-inner">
        <a href="${root}index.html" class="brand-logo" aria-label="Cikgu Jay Resources">
          <img src="${root}assets/images/logo-official-white.png" alt="Cikgu Jay Resources" class="brand-logo__img" height="40" />
        </a>

        <nav aria-label="Primary navigation">
          <ul class="nav-menu">${desktopLinks}</ul>
        </nav>

        <div class="nav-actions">
          <div class="lang-switcher" role="group" aria-label="Tukar bahasa laman web" data-i18n-aria="nav.langAria">
            <button type="button" class="lang-switcher__btn is-active" data-lang-switch="ms" aria-pressed="true">BM</button>
            <button type="button" class="lang-switcher__btn" data-lang-switch="en" aria-pressed="false">EN</button>
          </div>
          <a href="${root}pages/contact.html" class="btn btn--mint btn--sm" data-i18n="nav.schoolLicensing">Lesen Sekolah</a>
        </div>

        <div class="nav-mobile-Cluster">
          <div class="lang-switcher" role="group" aria-label="Tukar bahasa laman web" data-i18n-aria="nav.langAria">
            <button type="button" class="lang-switcher__btn is-active" data-lang-switch="ms" aria-pressed="true">BM</button>
            <button type="button" class="lang-switcher__btn" data-lang-switch="en" aria-pressed="false">EN</button>
          </div>
          <button
            type="button"
            class="nav-toggle"
            id="nav-toggle"
            aria-expanded="false"
            aria-controls="mobile-drawer"
            aria-label="Open navigation menu"
          >
            <svg class="nav-toggle__icon-open" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
            <svg class="nav-toggle__icon-close" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  function renderDrawerMarkup(root, activeKey) {
    const items = buildNavItems(root);
    const mobileLinks = items
      .map((item) => {
        const active = item.key === activeKey;
        return `<li><a href="${item.href}" class="mobile-nav-link${active ? " is-active" : ""}"${
          active ? ' aria-current="page"' : ""
        } data-i18n="${item.i18n}">${item.label}</a></li>`;
      })
      .join("");

    return `
      <nav aria-label="Mobile navigation">
        <ul class="mobile-nav-list">${mobileLinks}</ul>
      </nav>
      <div class="mobile-drawer__footer">
        <a href="${root}pages/contact.html" class="btn btn--mint btn--full" data-i18n="nav.schoolLicensing">Lesen Sekolah</a>
        <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer" class="btn btn--telegram btn--full">
          ${TELEGRAM_SVG}
          <span data-i18n="telegram.cta">Telegram Rasmi STiM</span>
        </a>
        <p class="mobile-drawer__tagline" data-i18n="nav.tagline">Alatan Pintar. Pengajaran Lebih Baik.</p>
      </div>
    `;
  }

  function renderFooterMarkup(root) {
    return `
      <div class="container">
        <div class="footer-grid">
          <div>
            <a href="${root}index.html" class="brand-logo" aria-label="Cikgu Jay Resources">
              <img src="${root}assets/images/logo-official-white.png" alt="Cikgu Jay Resources" class="brand-logo__img brand-logo__img--footer" height="42" />
            </a>
            <p class="footer-brand__desc" data-i18n="footer.desc">
              Pembangun STiM — perisian penjadualan waktu &amp; guru ganti (relif) luar talian untuk sekolah di Malaysia.
            </p>
          </div>

          <div>
            <h3 class="footer-col__title" data-i18n="footer.nav">Navigasi</h3>
            <ul class="footer-links">
              <li><a href="${root}index.html" class="footer-link" data-i18n="nav.home">Utama</a></li>
              <li><a href="${root}pages/products.html" class="footer-link" data-i18n="nav.products">STiM</a></li>
              <li><a href="${root}stim-helper/index.html" class="footer-link" data-i18n="nav.stimHelper">STiM Helper</a></li>
              <li><a href="${root}pages/about.html" class="footer-link" data-i18n="nav.about">Tentang</a></li>
              <li><a href="${root}pages/faq.html" class="footer-link" data-i18n="nav.faq">FAQ</a></li>
              <li><a href="${root}pages/contact.html" class="footer-link" data-i18n="nav.contact">Hubungi</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-col__title" data-i18n="footer.software">Perisian &amp; Kemas Kini</h3>
            <ul class="footer-links">
              <li><a href="${root}updates/index.html" class="footer-link" data-i18n="footer.link.updateCentre">Pusat Kemas Kini Perisian</a></li>
              <li><a href="${root}sam/index.html" class="footer-link" data-i18n="footer.link.sam">SAM — Sekolah Pengguna STiM</a></li>
              <li><a href="${root}pages/products.html#kemas-kini-stim" class="footer-link" data-i18n="footer.link.stimUpdates">Kemas Kini Rasmi STiM</a></li>
              <li><a href="${root}stim-helper/index.html" class="footer-link" data-i18n="footer.link.stimHelper">Muat Turun STiM Helper</a></li>
              <li><a href="${DEMO_URL}" target="_blank" rel="noopener noreferrer" class="footer-link" data-i18n="footer.link.demo">Muat Turun Demo (Percuma)</a></li>
              <li><a href="${CHECKOUT_URL}" target="_blank" rel="noopener noreferrer" class="footer-link" data-i18n="footer.link.buy">Tempah Lesen (RM 299)</a></li>
            </ul>
          </div>

          <div>
            <h3 class="footer-col__title" data-i18n="footer.contact">Hubungi &amp; Sokongan</h3>
            <ul class="footer-links">
              <li><a href="mailto:jaypah2@gmail.com" class="footer-link">jaypah2@gmail.com</a></li>
              <li><a href="mailto:ahmedbaihaki01@gmail.com" class="footer-link">ahmedbaihaki01@gmail.com</a></li>
              <li><a href="${root}pages/contact.html" class="footer-link" data-i18n="footer.inquiry">Borang Pertanyaan</a></li>
              <li>
                <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer" class="footer-link footer-link--telegram">
                  ${TELEGRAM_SVG}
                  <span data-i18n="telegram.footer">Saluran Telegram STiM</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div class="footer-bottom">
          <p data-i18n="footer.rights">&copy; 2026 Cikgu Jay Resources. Hak cipta terpelihara.</p>
          <div class="footer-legal">
            <a href="${root}pages/privacy.html" class="footer-link" data-i18n="footer.privacy">Dasar Privasi</a>
            <a href="${root}pages/terms.html" class="footer-link" data-i18n="footer.terms">Terma &amp; Syarat</a>
          </div>
        </div>
      </div>
    `;
  }

  function mountGlobalChrome() {
    const root = detectRootPrefix();
    const activeKey = detectActiveKey();

    const headerEl = document.getElementById("site-header");
    if (headerEl) {
      headerEl.innerHTML = renderHeaderMarkup(root, activeKey);
    }

    const drawerEl = document.getElementById("mobile-drawer");
    if (drawerEl) {
      drawerEl.innerHTML = renderDrawerMarkup(root, activeKey);
    }

    const footerEl = document.querySelector("footer.site-footer");
    if (footerEl) {
      footerEl.innerHTML = renderFooterMarkup(root);
    }

    // Re-apply current language if i18n already initialized
    if (window.CJR && window.CJR.i18n && typeof window.CJR.i18n.setLang === "function") {
      window.CJR.i18n.setLang(window.CJR.i18n.getLang());
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountGlobalChrome);
  } else {
    mountGlobalChrome();
  }
})();
