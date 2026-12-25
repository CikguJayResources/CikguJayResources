/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — INTERACTIVE SAM MALAYSIA MAP COMPONENT (js/sam-map.js)
 * Reusable dark-navy Leaflet + MarkerCluster map supporting 3 instant modes:
 *   1. Individu (default) — Every verified school shown as an individual
 *      circular logo bubble with adaptive collision-aware fan-out / bubble-string
 *      and subtle leader lines back to exact geographic coordinates.
 *   2. Kelompok — Classic numbered MarkerCluster grouping with click-to-zoom.
 *   3. Senarai  — Searchable school list (including unmapped schools) alongside
 *      the interactive map (collapsible bottom sheet on mobile).
 * Single source of truth: live SAM D1 database (/api/v1/sam/schools).
 * ==========================================================================
 */

(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");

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
      modeIndividual: "Individu",
      modeCluster: "Kelompok",
      modeList: "Senarai",
      mappedBadge: (mapped, total) => `${mapped} daripada ${total} Sekolah Dipetakan`,
      mappedOnly: (mapped) => `${mapped} Sekolah Disahkan di Peta`,
      searchPlaceholder: "Cari nama sekolah...",
      allStates: "Semua Negeri",
      allDistricts: "Semua Daerah",
      allCategories: "Semua Kategori",
      fitAll: "Paparkan Semua Malaysia",
      legendSchool: "Sekolah STiM (Individu)",
      legendLeader: "Garis Lokasi Sebenar",
      legendCluster: "Kelompok Sekolah",
      viewInDirectory: "Lihat Butiran Sekolah →",
      unmappedBadge: "Lokasi belum disahkan",
      mappedPinLabel: "Lihat di peta",
      listSheetTitle: (n) => `Senarai Sekolah (${n})`,
      listEmpty: "Tiada sekolah sepadan dengan penapis semasa.",
      emptyMappedTitle: "Lokasi sekolah sedang dalam pengesahan",
      emptyMappedDesc: "Sekolah akan muncul secara automatik di peta Malaysia sebaik sahaja koordinat disahkan melalui Admin SAM.",
      emptyFilterTitle: "Tiada lokasi sekolah sepadan",
      emptyFilterDesc: "Cuba kosongkan penapis negeri, daerah, kategori atau carian untuk melihat semua sekolah di Malaysia.",
      loadError: "Tidak dapat memuatkan peta Malaysia buat masa ini. Sila muat semula halaman."
    },
    en: {
      modeIndividual: "Individual",
      modeCluster: "Cluster",
      modeList: "List",
      mappedBadge: (mapped, total) => `${mapped} of ${total} Schools Mapped`,
      mappedOnly: (mapped) => `${mapped} Verified Schools on Map`,
      searchPlaceholder: "Search school name...",
      allStates: "All States",
      allDistricts: "All Districts",
      allCategories: "All Categories",
      fitAll: "Show All Malaysia",
      legendSchool: "STiM School (Individual)",
      legendLeader: "True Location Leader Line",
      legendCluster: "School Cluster",
      viewInDirectory: "View School Details →",
      unmappedBadge: "Location pending review",
      mappedPinLabel: "Focus on map",
      listSheetTitle: (n) => `School Directory (${n})`,
      listEmpty: "No schools match the current filters.",
      emptyMappedTitle: "School coordinates are being verified",
      emptyMappedDesc: "Schools appear automatically on the Malaysia map once coordinates are confirmed in SAM Admin.",
      emptyFilterTitle: "No matching school locations",
      emptyFilterDesc: "Try clearing the state, district, category, or search filters to view all mapped schools across Malaysia.",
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

  function isMappedSchool(s) {
    return Boolean(
      s &&
      s.location_verified &&
      typeof s.latitude === "number" &&
      typeof s.longitude === "number" &&
      Number.isFinite(s.latitude) &&
      Number.isFinite(s.longitude)
    );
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

  function createSchoolIcon(L, school, isSelected) {
    const hasLogo = school.logo_verified && school.logo_url;
    const label = school.display_name || school.full_name;
    const selClass = isSelected ? " is-selected" : "";
    const html = hasLogo
      ? `<div class="sam-map-pin sam-map-pin--logo${selClass}" title="${esc(label)}"><img src="${esc(school.logo_url)}" alt="${esc(label)}" loading="lazy" decoding="async" /></div>`
      : `<div class="sam-map-pin sam-map-pin--shield${selClass}" title="${esc(label)}">${SHIELD_SVG}</div>`;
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
    const title = school.full_name || school.display_name;
    const dirBase = options.directoryUrl || "sam/index.html";
    const dirHref = `${dirBase}?q=${encodeURIComponent(school.display_name || school.full_name)}`;
    const linkAttr = options.onSelectDirectory
      ? `href="${esc(dirHref)}" data-sam-map-dir="${esc(school.id)}"`
      : `href="${esc(dirHref)}"`;
    const typeLabel = school.school_type || school.category || "SK";

    return `
      <div class="sam-map-popup">
        <div class="sam-map-popup__head">
          <div class="sam-map-popup__logo${hasLogo ? " is-light" : ""}">
            ${
              hasLogo
                ? `<img src="${esc(school.logo_url)}" alt="${esc(title)}" />`
                : `<span class="sam-logo-placeholder">${SHIELD_SVG}</span>`
            }
          </div>
          <div class="sam-map-popup__meta">
            <span class="sam-map-popup__cat">${esc(typeLabel)}</span>
            <h4 class="sam-map-popup__title">${esc(title)}</h4>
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

  /**
   * Collision-aware visual layout for Individual Mode.
   * Projects true lat/lng to screen pixels, groups overlapping bubbles,
   * and arranges nearby schools in a compact horizontal bubble-string (country zoom)
   * or radial fan (regional/dense groups) with thin leader lines back to exact coordinates.
   * Never modifies original school coordinates.
   */
  function computeVisualPositions(L, map, schools) {
    const zoom = map.getZoom();
    const isCountryZoom = zoom <= 7;
    const isRegionalZoom = zoom >= 8 && zoom <= 11;
    const collisionRadius = isCountryZoom ? 42 : isRegionalZoom ? 38 : 26;
    const bubbleStep = isCountryZoom ? 42 : 40;

    const nodes = schools.map((s) => {
      const pt = map.latLngToLayerPoint([s.latitude, s.longitude]);
      return { school: s, x: pt.x, y: pt.y, vx: pt.x, vy: pt.y, displaced: false };
    });

    // Build connected components of colliding markers in pixel space
    const visited = new Uint8Array(nodes.length);
    const groups = [];
    for (let i = 0; i < nodes.length; i++) {
      if (visited[i]) continue;
      const queue = [i];
      visited[i] = 1;
      const comp = [];
      while (queue.length) {
        const cur = queue.shift();
        comp.push(nodes[cur]);
        for (let j = 0; j < nodes.length; j++) {
          if (visited[j]) continue;
          const dx = nodes[cur].x - nodes[j].x;
          const dy = nodes[cur].y - nodes[j].y;
          if (dx * dx + dy * dy < collisionRadius * collisionRadius) {
            visited[j] = 1;
            queue.push(j);
          }
        }
      }
      groups.push(comp);
    }

    for (const comp of groups) {
      if (comp.length <= 1) continue;

      // Deterministic west-to-east ordering so visual fan never jumps randomly
      comp.sort((a, b) => (a.x - b.x) || (a.y - b.y) || a.school.id.localeCompare(b.school.id));

      let cx = 0;
      let cy = 0;
      for (const n of comp) {
        cx += n.x;
        cy += n.y;
      }
      cx /= comp.length;
      cy /= comp.length;

      const count = comp.length;
      if (isCountryZoom && count <= 5) {
        // Compact horizontal bubble-string slightly arched above the centroid
        const totalW = (count - 1) * bubbleStep;
        const startX = cx - totalW / 2;
        const liftY = count >= 3 ? -18 : -12;
        for (let i = 0; i < count; i++) {
          const norm = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // -1..1
          comp[i].vx = startX + i * bubbleStep;
          comp[i].vy = cy + liftY - (1 - norm * norm) * 10;
          comp[i].displaced = true;
        }
      } else {
        // Radial fan / concentric rings for larger or regional groups
        const ring1Cap = Math.min(count, 8);
        const r1 = Math.max(40, (ring1Cap * bubbleStep) / (2 * Math.PI));
        for (let i = 0; i < ring1Cap; i++) {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI) / ring1Cap;
          comp[i].vx = cx + Math.cos(angle) * r1;
          comp[i].vy = cy + Math.sin(angle) * r1;
          comp[i].displaced = true;
        }
        if (count > ring1Cap) {
          const rem = count - ring1Cap;
          const r2 = r1 + bubbleStep + 4;
          for (let i = 0; i < rem; i++) {
            const angle = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / rem;
            comp[ring1Cap + i].vx = cx + Math.cos(angle) * r2;
            comp[ring1Cap + i].vy = cy + Math.sin(angle) * r2;
            comp[ring1Cap + i].displaced = true;
          }
        }
      }
    }

    return nodes.map((n) => ({
      school: n.school,
      trueLatLng: [n.school.latitude, n.school.longitude],
      displayLatLng: n.displaced ? map.layerPointToLatLng(L.point(n.vx, n.vy)) : [n.school.latitude, n.school.longitude],
      displaced: n.displaced
    }));
  }

  async function mountMap(rootEl, options = {}) {
    if (!rootEl) return null;
    const mode = options.mode === "full" ? "full" : "preview";
    const showControls = options.showControls !== false;
    const Lcopy = COPY[getLang()] || COPY.ms;

    rootEl.innerHTML = `
      <div class="sam-map-shell sam-map-shell--${mode}">
        <div class="sam-map-modebar">
          <div class="sam-map-mode-switch" role="tablist" aria-label="Mod paparan peta SAM">
            <button type="button" class="sam-map-mode-btn is-active" role="tab" aria-selected="true" data-map-mode="individual">${esc(Lcopy.modeIndividual)}</button>
            <button type="button" class="sam-map-mode-btn" role="tab" aria-selected="false" data-map-mode="cluster">${esc(Lcopy.modeCluster)}</button>
            <button type="button" class="sam-map-mode-btn" role="tab" aria-selected="false" data-map-mode="list">${esc(Lcopy.modeList)}</button>
          </div>
          <div class="sam-map-modebar__actions">
            <span class="sam-map-count-pill"></span>
            <button type="button" class="btn btn--glass btn--sm sam-map-fit-btn">${esc(Lcopy.fitAll)}</button>
          </div>
        </div>
        ${
          showControls
            ? `<div class="sam-map-toolbar">
                <div class="sam-map-toolbar__filters">
                  <input type="search" class="form-control sam-map-search" placeholder="${esc(Lcopy.searchPlaceholder)}" aria-label="${esc(Lcopy.searchPlaceholder)}" />
                  <select class="form-control sam-map-state" aria-label="${esc(Lcopy.allStates)}">
                    <option value="">${esc(Lcopy.allStates)}</option>
                  </select>
                  <select class="form-control sam-map-district" aria-label="${esc(Lcopy.allDistricts)}">
                    <option value="">${esc(Lcopy.allDistricts)}</option>
                  </select>
                  <select class="form-control sam-map-cat" aria-label="${esc(Lcopy.allCategories)}">
                    <option value="">${esc(Lcopy.allCategories)}</option>
                  </select>
                </div>
              </div>`
            : ""
        }
        <div class="sam-map-body">
          <aside class="sam-map-list-panel" aria-label="Senarai sekolah SAM">
            <button type="button" class="sam-map-sheet-handle" aria-expanded="false">
              <span class="sam-map-sheet-pill" aria-hidden="true"></span>
              <span class="sam-map-sheet-title">${esc(Lcopy.listSheetTitle(0))}</span>
              <span class="sam-map-sheet-chevron" aria-hidden="true">▴</span>
            </button>
            <div class="sam-map-list-controls">
              <input type="search" class="form-control sam-list-search" placeholder="${esc(Lcopy.searchPlaceholder)}" aria-label="${esc(Lcopy.searchPlaceholder)}" />
              <div class="sam-map-list-selects">
                <select class="form-control sam-list-state" aria-label="${esc(Lcopy.allStates)}">
                  <option value="">${esc(Lcopy.allStates)}</option>
                </select>
                <select class="form-control sam-list-district" aria-label="${esc(Lcopy.allDistricts)}">
                  <option value="">${esc(Lcopy.allDistricts)}</option>
                </select>
              </div>
            </div>
            <div class="sam-map-list-items" role="list"></div>
          </aside>
          <div class="sam-map-canvas-wrap">
            <div class="sam-map-canvas" role="region" aria-label="Peta interaktif sekolah pengguna STiM di Malaysia"></div>
            <div class="sam-map-overlay-empty" style="display:none;"></div>
          </div>
        </div>
        <div class="sam-map-legend">
          <div class="sam-map-legend__items">
            <span class="sam-map-legend__item"><span class="sam-map-legend__dot sam-map-legend__dot--school"></span><span data-legend="school">${esc(Lcopy.legendSchool)}</span></span>
            <span class="sam-map-legend__item"><span class="sam-map-legend__line"></span><span data-legend="leader">${esc(Lcopy.legendLeader)}</span></span>
            <span class="sam-map-legend__item"><span class="sam-map-legend__dot sam-map-legend__dot--cluster"></span><span data-legend="cluster">${esc(Lcopy.legendCluster)}</span></span>
          </div>
          <span class="sam-map-legend__coverage">Semenanjung Malaysia · Sabah · Sarawak · W.P. Labuan</span>
        </div>
      </div>
    `;

    const shellEl = rootEl.querySelector(".sam-map-shell");
    const bodyEl = rootEl.querySelector(".sam-map-body");
    const canvasEl = rootEl.querySelector(".sam-map-canvas");
    const emptyEl = rootEl.querySelector(".sam-map-overlay-empty");
    const countPill = rootEl.querySelector(".sam-map-count-pill");
    const fitBtn = rootEl.querySelector(".sam-map-fit-btn");
    const modeBtns = Array.from(rootEl.querySelectorAll("[data-map-mode]"));

    const searchInput = rootEl.querySelector(".sam-map-search");
    const stateSelect = rootEl.querySelector(".sam-map-state");
    const districtSelect = rootEl.querySelector(".sam-map-district");
    const catSelect = rootEl.querySelector(".sam-map-cat");

    const listPanel = rootEl.querySelector(".sam-map-list-panel");
    const sheetHandle = rootEl.querySelector(".sam-map-sheet-handle");
    const sheetTitleEl = rootEl.querySelector(".sam-map-sheet-title");
    const listSearchInput = rootEl.querySelector(".sam-list-search");
    const listStateSelect = rootEl.querySelector(".sam-list-state");
    const listDistrictSelect = rootEl.querySelector(".sam-list-district");
    const listItemsEl = rootEl.querySelector(".sam-map-list-items");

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

    map.fitBounds(MALAYSIA_BOUNDS, { padding: [22, 22] });

    // Layer 1: Individual Mode (separate markers + subtle leader lines)
    const leaderLayer = L.layerGroup();
    const individualLayer = L.layerGroup();

    // Layer 2: Cluster Mode (MarkerCluster)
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

    let displayMode = options.defaultDisplayMode || "individual"; // "individual" | "cluster" | "list"
    let allSchools = []; // All published schools (mapped + unmapped for List mode)
    let totalPublished = 0;
    let selectedSchoolId = null;
    let externalFilter = { q: "", state: "", district: "", category: "" };
    let localFilter = { q: "", state: "", district: "", category: "" };

    const iconCache = new Map();
    const individualMarkersById = new Map();
    const clusterMarkersById = new Map();
    let visibleMappedSchools = [];

    function getCachedIcon(school, isSelected) {
      const key = `${school.id}::${school.logo_url || ""}::${isSelected ? "1" : "0"}`;
      if (!iconCache.has(key)) {
        iconCache.set(key, createSchoolIcon(L, school, isSelected));
      }
      return iconCache.get(key);
    }

    function getActiveFilters() {
      return {
        q: (localFilter.q || externalFilter.q || "").trim().toLowerCase(),
        state: localFilter.state || externalFilter.state || "",
        district: localFilter.district || externalFilter.district || "",
        category: localFilter.category || externalFilter.category || ""
      };
    }

    function buildFacets() {
      const statesSet = new Set();
      const categoriesSet = new Set();
      const districtsByState = {};
      const allDistrictsSet = new Set();
      for (const s of allSchools) {
        if (s.state) statesSet.add(s.state);
        if (s.category) categoriesSet.add(s.category);
        if (s.district) {
          allDistrictsSet.add(s.district);
          if (s.state) {
            if (!districtsByState[s.state]) districtsByState[s.state] = [];
            if (!districtsByState[s.state].includes(s.district)) {
              districtsByState[s.state].push(s.district);
            }
          }
        }
      }
      Object.keys(districtsByState).forEach((k) => districtsByState[k].sort((a, b) => a.localeCompare(b)));
      return {
        states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
        districts: Array.from(allDistrictsSet).sort((a, b) => a.localeCompare(b)),
        districtsByState,
        categories: Array.from(categoriesSet).sort((a, b) => a.localeCompare(b))
      };
    }

    function populateFilterControls() {
      const copy = COPY[getLang()] || COPY.ms;
      const facets = buildFacets();
      const curState = localFilter.state || "";
      const curDist = localFilter.district || "";
      const curCat = localFilter.category || "";
      const distList = curState && facets.districtsByState[curState] ? facets.districtsByState[curState] : facets.districts;

      const stateOpts =
        `<option value="">${esc(copy.allStates)}</option>` +
        facets.states.map((s) => `<option value="${esc(s)}" ${s === curState ? "selected" : ""}>${esc(s)}</option>`).join("");
      const distOpts =
        `<option value="">${esc(copy.allDistricts)}</option>` +
        distList.map((d) => `<option value="${esc(d)}" ${d === curDist ? "selected" : ""}>${esc(d)}</option>`).join("");
      const catOpts =
        `<option value="">${esc(copy.allCategories)}</option>` +
        facets.categories.map((c) => `<option value="${esc(c)}" ${c === curCat ? "selected" : ""}>${esc(c)}</option>`).join("");

      if (stateSelect) stateSelect.innerHTML = stateOpts;
      if (districtSelect) districtSelect.innerHTML = distOpts;
      if (catSelect) catSelect.innerHTML = catOpts;
      if (listStateSelect) listStateSelect.innerHTML = stateOpts;
      if (listDistrictSelect) listDistrictSelect.innerHTML = distOpts;
      if (searchInput && searchInput.value !== localFilter.q) searchInput.value = localFilter.q;
      if (listSearchInput && listSearchInput.value !== localFilter.q) listSearchInput.value = localFilter.q;
    }

    function filterSchools(list) {
      const f = getActiveFilters();
      return list.filter((s) => {
        if (f.state && s.state !== f.state) return false;
        if (f.district && s.district !== f.district) return false;
        if (f.category && s.category !== f.category) return false;
        if (f.q) {
          const hay = `${s.full_name} ${s.display_name || ""} ${s.school_code || ""} ${s.district || ""} ${s.state || ""} ${s.category || ""}`.toLowerCase();
          if (!hay.includes(f.q)) return false;
        }
        return true;
      });
    }

    function highlightSelectedMarker(nextId) {
      const prevId = selectedSchoolId;
      selectedSchoolId = nextId || null;

      [prevId, selectedSchoolId].forEach((id) => {
        if (!id) return;
        const school = allSchools.find((s) => s.id === id);
        if (!school) return;
        const isSel = id === selectedSchoolId;
        const im = individualMarkersById.get(id);
        if (im) {
          im.setIcon(getCachedIcon(school, isSel));
          im.setZIndexOffset(isSel ? 1200 : 0);
        }
        const cm = clusterMarkersById.get(id);
        if (cm) {
          cm.setIcon(getCachedIcon(school, isSel));
          cm.setZIndexOffset(isSel ? 1200 : 0);
        }
      });

      if (listItemsEl) {
        listItemsEl.querySelectorAll(".sam-map-list-item").forEach((el) => {
          el.classList.toggle("is-selected", el.getAttribute("data-school-id") === selectedSchoolId);
        });
      }
    }

    function bindSchoolMarkerEvents(marker, school) {
      const tooltipName = school.display_name || school.full_name;
      marker.bindTooltip(esc(tooltipName), {
        direction: "top",
        offset: [0, -18],
        className: "sam-map-tooltip",
        opacity: 0.96
      });

      marker.bindPopup(createPopupHtml(school, options), {
        className: "sam-leaflet-popup",
        maxWidth: 290,
        minWidth: 225
      });

      marker.on("click", () => {
        highlightSelectedMarker(school.id);
      });

      marker.on("popupopen", () => {
        highlightSelectedMarker(school.id);
        if (typeof options.onSelectDirectory === "function") {
          const link = document.querySelector(`.sam-map-popup__link[data-sam-map-dir="${CSS.escape(school.id)}"]`);
          if (link) {
            link.addEventListener("click", (ev) => {
              ev.preventDefault();
              options.onSelectDirectory(school);
            }, { once: true });
          }
        }
      });
    }

    function renderIndividualLayer() {
      leaderLayer.clearLayers();
      individualLayer.clearLayers();
      individualMarkersById.clear();

      if (!visibleMappedSchools.length) return;
      const placed = computeVisualPositions(L, map, visibleMappedSchools);

      for (const item of placed) {
        const s = item.school;
        if (item.displaced) {
          L.polyline([item.trueLatLng, item.displayLatLng], {
            color: "#B7F0D0",
            weight: 1.35,
            opacity: 0.52,
            dashArray: "3 3",
            interactive: false
          }).addTo(leaderLayer);

          L.circleMarker(item.trueLatLng, {
            radius: 3.2,
            color: "#B7F0D0",
            fillColor: "#15B98A",
            fillOpacity: 0.92,
            weight: 1,
            interactive: false
          }).addTo(leaderLayer);
        }

        const isSel = s.id === selectedSchoolId;
        const marker = L.marker(item.displayLatLng, {
          icon: getCachedIcon(s, isSel),
          title: s.display_name || s.full_name,
          zIndexOffset: isSel ? 1200 : 0
        });
        bindSchoolMarkerEvents(marker, s);
        marker.addTo(individualLayer);
        individualMarkersById.set(s.id, marker);
      }
    }

    function renderClusterLayer() {
      clusterGroup.clearLayers();
      clusterMarkersById.clear();
      for (const s of visibleMappedSchools) {
        const isSel = s.id === selectedSchoolId;
        const marker = L.marker([s.latitude, s.longitude], {
          icon: getCachedIcon(s, isSel),
          title: s.display_name || s.full_name,
          zIndexOffset: isSel ? 1200 : 0
        });
        bindSchoolMarkerEvents(marker, s);
        clusterGroup.addLayer(marker);
        clusterMarkersById.set(s.id, marker);
      }
    }

    function attachActiveLayers() {
      const useCluster = displayMode === "cluster";
      if (useCluster) {
        if (map.hasLayer(leaderLayer)) map.removeLayer(leaderLayer);
        if (map.hasLayer(individualLayer)) map.removeLayer(individualLayer);
        if (!map.hasLayer(clusterGroup)) map.addLayer(clusterGroup);
      } else {
        if (map.hasLayer(clusterGroup)) map.removeLayer(clusterGroup);
        if (!map.hasLayer(leaderLayer)) map.addLayer(leaderLayer);
        if (!map.hasLayer(individualLayer)) map.addLayer(individualLayer);
        renderIndividualLayer();
      }
    }

    function renderListPanel(filteredAll) {
      if (!listItemsEl) return;
      const copy = COPY[getLang()] || COPY.ms;
      if (sheetTitleEl) sheetTitleEl.textContent = copy.listSheetTitle(filteredAll.length);

      if (!filteredAll.length) {
        listItemsEl.innerHTML = `<div class="sam-map-list-empty">${esc(copy.listEmpty)}</div>`;
        return;
      }

      listItemsEl.innerHTML = filteredAll
        .map((s) => {
          const mapped = isMappedSchool(s);
          const hasLogo = s.logo_verified && s.logo_url;
          const title = s.display_name || s.full_name;
          const loc = [s.district, s.state].filter(Boolean).join(", ");
          const isSel = s.id === selectedSchoolId;
          return `
            <button type="button" class="sam-map-list-item${isSel ? " is-selected" : ""}${mapped ? "" : " is-unmapped"}" role="listitem" data-school-id="${esc(s.id)}">
              <span class="sam-map-list-logo${hasLogo ? " is-light" : ""}">
                ${hasLogo ? `<img src="${esc(s.logo_url)}" alt="${esc(title)}" loading="lazy" decoding="async" />` : `<span class="sam-logo-placeholder">${SHIELD_SVG}</span>`}
              </span>
              <span class="sam-map-list-info">
                <strong class="sam-map-list-name">${esc(title)}</strong>
                <span class="sam-map-list-loc">${esc(loc || s.state || "—")}</span>
                <span class="sam-map-list-badge ${mapped ? "is-mapped" : "is-pending"}">
                  ${mapped ? esc(copy.mappedPinLabel) : esc(copy.unmappedBadge)}
                </span>
              </span>
            </button>
          `;
        })
        .join("");

      listItemsEl.querySelectorAll(".sam-map-list-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sid = btn.getAttribute("data-school-id");
          const school = allSchools.find((x) => x.id === sid);
          if (!school) return;

          if (isMappedSchool(school)) {
            highlightSelectedMarker(school.id);
            // Collapse mobile bottom sheet so map + popup are immediately visible
            if (window.innerWidth < 900 && listPanel) {
              listPanel.classList.remove("is-expanded");
              sheetHandle?.setAttribute("aria-expanded", "false");
            }
            const targetZoom = Math.max(map.getZoom(), 13);
            map.flyTo([school.latitude, school.longitude], targetZoom, { duration: 0.65 });
            map.once("moveend", () => {
              renderIndividualLayer();
              const marker = individualMarkersById.get(school.id);
              if (marker) marker.openPopup();
            });
          } else if (typeof options.onSelectDirectory === "function") {
            options.onSelectDirectory(school);
          } else {
            const dirBase = options.directoryUrl || "sam/index.html";
            window.location.href = `${dirBase}?q=${encodeURIComponent(school.display_name || school.full_name)}`;
          }
        });
      });
    }

    function renderAll(shouldFit = false) {
      const copy = COPY[getLang()] || COPY.ms;
      const filteredAll = filterSchools(allSchools);
      visibleMappedSchools = filteredAll.filter(isMappedSchool);
      const totalMapped = allSchools.filter(isMappedSchool).length;

      if (countPill) {
        countPill.textContent =
          totalPublished > 0
            ? copy.mappedBadge(visibleMappedSchools.length, totalPublished)
            : copy.mappedOnly(visibleMappedSchools.length);
      }

      renderClusterLayer();
      attachActiveLayers();
      renderListPanel(filteredAll);

      if (emptyEl) {
        if (totalMapped === 0) {
          emptyEl.style.display = "flex";
          emptyEl.innerHTML = `<div class="sam-map-empty-card"><h4>${esc(copy.emptyMappedTitle)}</h4><p>${esc(copy.emptyMappedDesc)}</p></div>`;
        } else if (visibleMappedSchools.length === 0) {
          emptyEl.style.display = "flex";
          emptyEl.innerHTML = `<div class="sam-map-empty-card"><h4>${esc(copy.emptyFilterTitle)}</h4><p>${esc(copy.emptyFilterDesc)}</p></div>`;
        } else {
          emptyEl.style.display = "none";
        }
      }

      if (shouldFit) {
        fitVisibleBounds();
      }
    }

    function fitVisibleBounds() {
      if (visibleMappedSchools.length === 1) {
        map.setView([visibleMappedSchools[0].latitude, visibleMappedSchools[0].longitude], 11, { animate: true });
      } else if (visibleMappedSchools.length > 1) {
        const latLngs = visibleMappedSchools.map((s) => [s.latitude, s.longitude]);
        map.fitBounds(L.latLngBounds(latLngs), { padding: [46, 46], maxZoom: 12 });
      } else {
        map.fitBounds(MALAYSIA_BOUNDS, { padding: [22, 22] });
      }
    }

    function setDisplayMode(nextMode) {
      if (!["individual", "cluster", "list"].includes(nextMode)) return;
      displayMode = nextMode;

      modeBtns.forEach((btn) => {
        const active = btn.getAttribute("data-map-mode") === displayMode;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });

      const isList = displayMode === "list";
      bodyEl?.classList.toggle("is-list-mode", isList);
      shellEl?.classList.toggle("is-list-mode", isList);

      // On mobile, start the bottom sheet expanded slightly when entering List mode
      if (isList && window.innerWidth < 900 && listPanel) {
        listPanel.classList.add("is-expanded");
        sheetHandle?.setAttribute("aria-expanded", "true");
      }

      setTimeout(() => {
        map.invalidateSize();
        attachActiveLayers();
      }, 60);
    }

    // Zoom-adaptive re-layout in Individual & List modes (smooth, <2ms)
    map.on("zoomend", () => {
      if (displayMode !== "cluster") {
        renderIndividualLayer();
      }
    });

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => setDisplayMode(btn.getAttribute("data-map-mode")));
    });

    sheetHandle?.addEventListener("click", () => {
      if (!listPanel) return;
      const expanded = listPanel.classList.toggle("is-expanded");
      sheetHandle.setAttribute("aria-expanded", String(expanded));
    });

    fitBtn?.addEventListener("click", () => {
      fitVisibleBounds();
    });

    function onLocalFilterChange(patch, resetDistrict = false) {
      localFilter = { ...localFilter, ...patch };
      if (resetDistrict) localFilter.district = "";
      populateFilterControls();
      renderAll(true);
    }

    searchInput?.addEventListener("input", (e) => onLocalFilterChange({ q: e.target.value }));
    stateSelect?.addEventListener("change", (e) => onLocalFilterChange({ state: e.target.value }, true));
    districtSelect?.addEventListener("change", (e) => onLocalFilterChange({ district: e.target.value }));
    catSelect?.addEventListener("change", (e) => onLocalFilterChange({ category: e.target.value }));

    listSearchInput?.addEventListener("input", (e) => onLocalFilterChange({ q: e.target.value }));
    listStateSelect?.addEventListener("change", (e) => onLocalFilterChange({ state: e.target.value }, true));
    listDistrictSelect?.addEventListener("change", (e) => onLocalFilterChange({ district: e.target.value }));

    function updateI18nLabels() {
      const copy = COPY[getLang()] || COPY.ms;
      modeBtns.forEach((btn) => {
        const m = btn.getAttribute("data-map-mode");
        btn.textContent = m === "cluster" ? copy.modeCluster : m === "list" ? copy.modeList : copy.modeIndividual;
      });
      if (fitBtn) fitBtn.textContent = copy.fitAll;
      if (searchInput) searchInput.placeholder = copy.searchPlaceholder;
      if (listSearchInput) listSearchInput.placeholder = copy.searchPlaceholder;
      const legSchool = rootEl.querySelector('[data-legend="school"]');
      const legLeader = rootEl.querySelector('[data-legend="leader"]');
      const legCluster = rootEl.querySelector('[data-legend="cluster"]');
      if (legSchool) legSchool.textContent = copy.legendSchool;
      if (legLeader) legLeader.textContent = copy.legendLeader;
      if (legCluster) legCluster.textContent = copy.legendCluster;
      populateFilterControls();
      renderAll(false);
    }

    document.addEventListener("cjr:langchange", updateI18nLabels);

    // Fetch ALL published schools from /api/v1/sam/schools so both mapped pins & unmapped list entries share 1 source of truth
    async function loadFromApi() {
      try {
        const res = await fetch(`${API_BASE}/api/v1/sam/schools`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        allSchools = Array.isArray(data.schools) ? data.schools : [];
        totalPublished = Number(data.total_published ?? allSchools.length);
        populateFilterControls();
        renderAll(true);
      } catch (_) {
        if (emptyEl) {
          emptyEl.style.display = "flex";
          emptyEl.innerHTML = `<div class="sam-map-empty-card"><p>${esc((COPY[getLang()] || COPY.ms).loadError)}</p></div>`;
        }
      }
    }

    setDisplayMode(displayMode);

    if (Array.isArray(options.initialSchools) && options.initialSchools.length) {
      allSchools = options.initialSchools;
      totalPublished = Number(options.totalPublished ?? options.initialSchools.length);
      populateFilterControls();
      renderAll(true);
    } else {
      await loadFromApi();
    }

    return {
      map,
      setDisplayMode,
      invalidateSize: () => {
        setTimeout(() => {
          map.invalidateSize();
          fitVisibleBounds();
          if (displayMode !== "cluster") renderIndividualLayer();
        }, 70);
      },
      setSchools: (schools, totalPub) => {
        allSchools = Array.isArray(schools) ? schools : [];
        totalPublished = Number(totalPub ?? allSchools.length);
        populateFilterControls();
        renderAll(true);
      },
      setExternalFilter: (filter) => {
        externalFilter = { q: "", state: "", district: "", category: "", ...(filter || {}) };
        renderAll(true);
      },
      reload: loadFromApi
    };
  }

  function autoMountHomepagePreview() {
    const previewRoot = document.getElementById("sam-homepage-map");
    if (!previewRoot) return;
    mountMap(previewRoot, {
      mode: "preview",
      showControls: true,
      defaultDisplayMode: "individual",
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
