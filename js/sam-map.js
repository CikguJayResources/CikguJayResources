/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — INTERACTIVE SAM MALAYSIA MAP COMPONENT (js/sam-map.js)
 * Reusable dark-navy Leaflet + MarkerCluster map for both:
 *   1. Homepage preview section (#sam-map-preview)
 *   2. Dedicated /sam page full map view (#sam-full-map)
 * Strictly displays ONLY published schools with verified GPS coordinates
 * from the shared SAM D1 database (/api/v1/sam/map).
 * ==========================================================================
 */

(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");

  // Covers Peninsular Malaysia, Sabah, Sarawak & W.P. Labuan
  const MALAYSIA_BOUNDS = [
    [0.85, 99.55],
    [7.45, 119.35]
  ];
  const MALAYSIA_CENTER = [4.15, 109.45];

  const LEAFLET_CSS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
  const LEAFLET_JS = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
  const CLUSTER_CSS = "https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.css";
  const CLUSTER_DEFAULT_CSS = "https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css";
  const CLUSTER_JS = "https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js";

  const SHIELD_SVG =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="M9 12l2 2 4-4"></path></svg>';

  const COPY = {
    ms: {
      mappedBadge: (mapped, total) => `${mapped} daripada ${total} Sekolah Dipetakan`,
      mappedOnly: (mapped) => `${mapped} Sekolah Disahkan di Peta`,
      searchPlaceholder: "Cari sekolah di peta...",
      allStates: "Semua Negeri",
      allCategories: "Semua Kategori",
      fitAll: "Papar Semua Malaysia",
      legendSchool: "Sekolah STiM Disahkan",
      legendCluster: "Kluster Sekolah Berdekatan",
      viewInDirectory: "Lihat dalam Direktori SAM →",
      emptyMappedTitle: "Lokasi sekolah sedang dalam pengesahan",
      emptyMappedDesc: "Sekolah akan muncul secara automatik di peta Malaysia sebaik sahaja koordinat disahkan melalui Admin SAM.",
      emptyFilterTitle: "Tiada lokasi sekolah sepadan",
      emptyFilterDesc: "Cuba kosongkan penapis negeri, kategori atau carian untuk melihat semua sekolah di Malaysia.",
      loadError: "Tidak dapat memuatkan peta Malaysia buat masa ini. Sila muat semula halaman."
    },
    en: {
      mappedBadge: (mapped, total) => `${mapped} of ${total} Schools Mapped`,
      mappedOnly: (mapped) => `${mapped} Verified Schools on Map`,
      searchPlaceholder: "Search schools on map...",
      allStates: "All States",
      allCategories: "All Categories",
      fitAll: "Fit All Malaysia",
      legendSchool: "Verified STiM School",
      legendCluster: "Nearby School Cluster",
      viewInDirectory: "View in SAM Directory →",
      emptyMappedTitle: "School coordinates are being verified",
      emptyMappedDesc: "Schools appear automatically on the Malaysia map once coordinates are confirmed in SAM Admin.",
      emptyFilterTitle: "No matching school locations",
      emptyFilterDesc: "Try clearing the state, category, or search filters to view all mapped schools across Malaysia.",
      loadError: "Unable to load the Malaysia map right now. Please refresh the page."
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

  let assetsPromise = null;

  function loadCss(href) {
    if (document.querySelector(`link[href="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  function ensureLeafletAssets() {
    if (window.L && typeof window.L.markerClusterGroup === "function") {
      return Promise.resolve(window.L);
    }
    if (assetsPromise) return assetsPromise;
    loadCss(LEAFLET_CSS);
    loadCss(CLUSTER_CSS);
    loadCss(CLUSTER_DEFAULT_CSS);
    assetsPromise = loadScript(LEAFLET_JS)
      .then(() => loadScript(CLUSTER_JS))
      .then(() => {
        if (!window.L) throw new Error("Leaflet unavailable");
        return window.L;
      });
    return assetsPromise;
  }

  function createSchoolIcon(L, school) {
    const hasLogo = school.logo_verified && school.logo_url;
    const html = hasLogo
      ? `<div class="sam-map-pin sam-map-pin--logo" title="${esc(school.full_name)}"><img src="${esc(school.logo_url)}" alt="${esc(school.full_name)}" loading="lazy" /></div>`
      : `<div class="sam-map-pin sam-map-pin--shield" title="${esc(school.full_name)}">${SHIELD_SVG}</div>`;
    return L.divIcon({
      html,
      className: "sam-map-pin-wrap",
      iconSize: [38, 38],
      iconAnchor: [19, 19],
      popupAnchor: [0, -22]
    });
  }

  function createPopupHtml(school, options) {
    const Lcopy = COPY[getLang()] || COPY.ms;
    const hasLogo = school.logo_verified && school.logo_url;
    const dirBase = options.directoryUrl || "sam/index.html";
    const dirHref = `${dirBase}?q=${encodeURIComponent(school.full_name)}`;
    const linkAttr = options.onSelectDirectory
      ? `href="${esc(dirHref)}" data-sam-map-dir="${esc(school.full_name)}"`
      : `href="${esc(dirHref)}"`;

    return `
      <div class="sam-map-popup">
        <div class="sam-map-popup__head">
          <div class="sam-map-popup__logo${hasLogo ? " is-light" : ""}">
            ${
              hasLogo
                ? `<img src="${esc(school.logo_url)}" alt="${esc(school.full_name)}" />`
                : `<span class="sam-logo-placeholder">${SHIELD_SVG}</span>`
            }
          </div>
          <div class="sam-map-popup__meta">
            <span class="sam-map-popup__cat">${esc(school.category || "SK")}</span>
            <h4 class="sam-map-popup__title">${esc(school.full_name)}</h4>
          </div>
        </div>
        <div class="sam-map-popup__loc">
          ${school.district ? `<span>${esc(school.district)}</span>` : ""}
          ${school.district && school.state ? `<span class="sam-map-popup__sep">·</span>` : ""}
          ${school.state ? `<strong>${esc(school.state)}</strong>` : ""}
        </div>
        <a ${linkAttr} class="sam-map-popup__link">${esc(Lcopy.viewInDirectory)}</a>
      </div>
    `;
  }

  async function mountMap(rootEl, options = {}) {
    if (!rootEl) return null;
    const mode = options.mode === "full" ? "full" : "preview";
    const showControls = options.showControls !== false;

    const Lcopy = COPY[getLang()] || COPY.ms;

    rootEl.innerHTML = `
      <div class="sam-map-shell sam-map-shell--${mode}">
        ${
          showControls
            ? `<div class="sam-map-toolbar">
                <div class="sam-map-toolbar__filters">
                  <input type="search" class="form-control sam-map-search" placeholder="${esc(Lcopy.searchPlaceholder)}" aria-label="${esc(Lcopy.searchPlaceholder)}" />
                  <select class="form-control sam-map-state" aria-label="${esc(Lcopy.allStates)}">
                    <option value="">${esc(Lcopy.allStates)}</option>
                  </select>
                  <select class="form-control sam-map-cat" aria-label="${esc(Lcopy.allCategories)}">
                    <option value="">${esc(Lcopy.allCategories)}</option>
                  </select>
                </div>
                <div class="sam-map-toolbar__meta">
                  <span class="sam-map-count-pill"></span>
                  <button type="button" class="btn btn--glass btn--sm sam-map-fit-btn">${esc(Lcopy.fitAll)}</button>
                </div>
              </div>`
            : `<div class="sam-map-topbar">
                <span class="sam-map-count-pill"></span>
                <button type="button" class="btn btn--glass btn--sm sam-map-fit-btn">${esc(Lcopy.fitAll)}</button>
              </div>`
        }
        <div class="sam-map-canvas-wrap">
          <div class="sam-map-canvas" role="region" aria-label="Peta interaktif sekolah pengguna STiM di Malaysia"></div>
          <div class="sam-map-overlay-empty" style="display:none;"></div>
        </div>
        <div class="sam-map-legend">
          <div class="sam-map-legend__items">
            <span class="sam-map-legend__item"><span class="sam-map-legend__dot sam-map-legend__dot--school"></span><span data-legend="school">${esc(Lcopy.legendSchool)}</span></span>
            <span class="sam-map-legend__item"><span class="sam-map-legend__dot sam-map-legend__dot--cluster"></span><span data-legend="cluster">${esc(Lcopy.legendCluster)}</span></span>
          </div>
          <span class="sam-map-legend__coverage">Semenanjung Malaysia · Sabah · Sarawak · W.P. Labuan</span>
        </div>
      </div>
    `;

    const canvasEl = rootEl.querySelector(".sam-map-canvas");
    const emptyEl = rootEl.querySelector(".sam-map-overlay-empty");
    const countPill = rootEl.querySelector(".sam-map-count-pill");
    const fitBtn = rootEl.querySelector(".sam-map-fit-btn");
    const searchInput = rootEl.querySelector(".sam-map-search");
    const stateSelect = rootEl.querySelector(".sam-map-state");
    const catSelect = rootEl.querySelector(".sam-map-cat");

    let L;
    try {
      L = await ensureLeafletAssets();
    } catch (_) {
      if (emptyEl) {
        emptyEl.style.display = "flex";
        emptyEl.innerHTML = `<div class="sam-map-empty-card"><p>${esc(Lcopy.loadError)}</p></div>`;
      }
      return null;
    }

    const map = L.map(canvasEl, {
      center: MALAYSIA_CENTER,
      zoom: mode === "preview" ? 5 : 6,
      minZoom: 4,
      maxZoom: 18,
      scrollWheelZoom: mode === "full",
      tap: true,
      worldCopyJump: false
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    map.fitBounds(MALAYSIA_BOUNDS, { padding: [20, 20] });

    const clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      maxClusterRadius: 46,
      iconCreateFunction: function (cluster) {
        const count = cluster.getChildCount();
        const sizeClass = count >= 20 ? "lg" : count >= 8 ? "md" : "sm";
        return L.divIcon({
          html: `<div class="sam-cluster-bubble sam-cluster-bubble--${sizeClass}"><span>${count}</span></div>`,
          className: "sam-cluster-wrap",
          iconSize: [44, 44]
        });
      }
    });
    map.addLayer(clusterGroup);

    let allMappedSchools = [];
    let totalPublished = 0;
    let facets = { states: [], categories: [] };
    let externalFilter = { q: "", state: "", district: "", category: "" };

    function populateSelects() {
      if (!stateSelect || !catSelect) return;
      const copy = COPY[getLang()] || COPY.ms;
      const curState = stateSelect.value;
      const curCat = catSelect.value;
      stateSelect.innerHTML =
        `<option value="">${esc(copy.allStates)}</option>` +
        facets.states.map((s) => `<option value="${esc(s)}" ${s === curState ? "selected" : ""}>${esc(s)}</option>`).join("");
      catSelect.innerHTML =
        `<option value="">${esc(copy.allCategories)}</option>` +
        facets.categories.map((c) => `<option value="${esc(c)}" ${c === curCat ? "selected" : ""}>${esc(c)}</option>`).join("");
    }

    function getActiveFilters() {
      if (!showControls) return externalFilter;
      return {
        q: (searchInput?.value || "").trim().toLowerCase(),
        state: stateSelect?.value || "",
        district: externalFilter.district || "",
        category: catSelect?.value || ""
      };
    }

    function renderMarkers(shouldFit = false) {
      const copy = COPY[getLang()] || COPY.ms;
      const f = getActiveFilters();

      const visible = allMappedSchools.filter((s) => {
        if (f.state && s.state !== f.state) return false;
        if (f.district && s.district !== f.district) return false;
        if (f.category && s.category !== f.category) return false;
        if (f.q) {
          const hay = `${s.full_name} ${s.school_code} ${s.district} ${s.state} ${s.category}`.toLowerCase();
          if (!hay.includes(f.q)) return false;
        }
        return true;
      });

      clusterGroup.clearLayers();
      const latLngs = [];

      visible.forEach((s) => {
        if (typeof s.latitude !== "number" || typeof s.longitude !== "number") return;
        const marker = L.marker([s.latitude, s.longitude], {
          icon: createSchoolIcon(L, s),
          title: s.full_name
        });
        marker.bindPopup(createPopupHtml(s, options), {
          className: "sam-leaflet-popup",
          maxWidth: 280,
          minWidth: 220
        });
        marker.on("popupopen", () => {
          if (typeof options.onSelectDirectory === "function") {
            const link = document.querySelector(`.sam-map-popup__link[data-sam-map-dir="${CSS.escape(s.full_name)}"]`);
            if (link) {
              link.addEventListener("click", (ev) => {
                ev.preventDefault();
                options.onSelectDirectory(s);
              }, { once: true });
            }
          }
        });
        clusterGroup.addLayer(marker);
        latLngs.push([s.latitude, s.longitude]);
      });

      if (countPill) {
        countPill.textContent =
          totalPublished > 0
            ? copy.mappedBadge(visible.length, totalPublished)
            : copy.mappedOnly(visible.length);
      }

      if (emptyEl) {
        if (allMappedSchools.length === 0) {
          emptyEl.style.display = "flex";
          emptyEl.innerHTML = `<div class="sam-map-empty-card"><h4>${esc(copy.emptyMappedTitle)}</h4><p>${esc(copy.emptyMappedDesc)}</p></div>`;
        } else if (visible.length === 0) {
          emptyEl.style.display = "flex";
          emptyEl.innerHTML = `<div class="sam-map-empty-card"><h4>${esc(copy.emptyFilterTitle)}</h4><p>${esc(copy.emptyFilterDesc)}</p></div>`;
        } else {
          emptyEl.style.display = "none";
        }
      }

      if (shouldFit) {
        if (latLngs.length === 1) {
          map.setView(latLngs[0], 11, { animate: true });
        } else if (latLngs.length > 1) {
          map.fitBounds(L.latLngBounds(latLngs), { padding: [36, 36], maxZoom: 12 });
        } else {
          map.fitBounds(MALAYSIA_BOUNDS, { padding: [20, 20] });
        }
      }
    }

    function updateI18nLabels() {
      const copy = COPY[getLang()] || COPY.ms;
      if (searchInput) searchInput.placeholder = copy.searchPlaceholder;
      if (fitBtn) fitBtn.textContent = copy.fitAll;
      const legSchool = rootEl.querySelector('[data-legend="school"]');
      const legCluster = rootEl.querySelector('[data-legend="cluster"]');
      if (legSchool) legSchool.textContent = copy.legendSchool;
      if (legCluster) legCluster.textContent = copy.legendCluster;
      populateSelects();
      renderMarkers(false);
    }

    fitBtn?.addEventListener("click", () => {
      const bounds = clusterGroup.getBounds();
      if (bounds && bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
      } else {
        map.fitBounds(MALAYSIA_BOUNDS, { padding: [20, 20] });
      }
    });

    searchInput?.addEventListener("input", () => renderMarkers(true));
    stateSelect?.addEventListener("change", () => renderMarkers(true));
    catSelect?.addEventListener("change", () => renderMarkers(true));
    document.addEventListener("cjr:langchange", updateI18nLabels);

    // Fetch live verified schools from D1 (or use injected dataset from /sam directory)
    async function loadFromApi() {
      try {
        const res = await fetch(`${API_BASE}/api/v1/sam/map`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        allMappedSchools = Array.isArray(data.schools) ? data.schools : [];
        totalPublished = Number(data.total_published ?? allMappedSchools.length);
        facets = data.facets || { states: [], categories: [] };
        populateSelects();
        renderMarkers(true);
      } catch (_) {
        if (emptyEl) {
          emptyEl.style.display = "flex";
          emptyEl.innerHTML = `<div class="sam-map-empty-card"><p>${esc((COPY[getLang()] || COPY.ms).loadError)}</p></div>`;
        }
      }
    }

    if (Array.isArray(options.initialSchools)) {
      allMappedSchools = options.initialSchools.filter((s) => s.location_verified && typeof s.latitude === "number" && typeof s.longitude === "number");
      totalPublished = Number(options.totalPublished ?? options.initialSchools.length);
      facets = {
        states: Array.from(new Set(allMappedSchools.map((s) => s.state).filter(Boolean))).sort(),
        categories: Array.from(new Set(allMappedSchools.map((s) => s.category).filter(Boolean))).sort()
      };
      populateSelects();
      renderMarkers(true);
    } else {
      await loadFromApi();
    }

    return {
      map,
      invalidateSize: () => {
        setTimeout(() => {
          map.invalidateSize();
          const bounds = clusterGroup.getBounds();
          if (bounds && bounds.isValid()) {
            map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
          } else {
            map.fitBounds(MALAYSIA_BOUNDS, { padding: [20, 20] });
          }
        }, 60);
      },
      setSchools: (schools, totalPub) => {
        allMappedSchools = (schools || []).filter((s) => s.location_verified && typeof s.latitude === "number" && typeof s.longitude === "number");
        totalPublished = Number(totalPub ?? (schools || []).length);
        renderMarkers(true);
      },
      setExternalFilter: (filter) => {
        externalFilter = { q: "", state: "", district: "", category: "", ...(filter || {}) };
        renderMarkers(true);
      },
      reload: loadFromApi
    };
  }

  // Auto-mount homepage preview container if present
  function autoMountHomepagePreview() {
    const previewRoot = document.getElementById("sam-homepage-map");
    if (!previewRoot) return;
    mountMap(previewRoot, {
      mode: "preview",
      showControls: true,
      directoryUrl: "sam/index.html"
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMountHomepagePreview);
  } else {
    autoMountHomepagePreview();
  }

  window.CJRSamMap = {
    mount: mountMap,
    ensureLeafletAssets,
    MALAYSIA_BOUNDS,
    MALAYSIA_CENTER
  };
})();
