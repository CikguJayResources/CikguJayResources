/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — SAM DIRECTORY PAGE CONTROLLER (/sam/)
 * Live search, State/District cascading filters, Category filter,
 * Alphabetical sorting, Clear Filters, Stats & Responsive Card Grid.
 * ==========================================================================
 */

(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");

  const SHIELD_SVG =
    '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="M9 12l2 2 4-4"></path></svg>';

  const COPY = {
    ms: {
      totalSchools: (n) => `${n} Sekolah Bersama STiM`,
      statesStat: (n) => `${n} Negeri & W.P.`,
      districtsStat: (n) => `${n} Daerah`,
      showing: (shown, total) => `Memaparkan ${shown} daripada ${total} sekolah diterbitkan`,
      allStates: "Semua Negeri",
      allDistricts: "Semua Daerah",
      allCategories: "Semua Kategori",
      emptyTitle: "Tiada sekolah sepadan ditemui",
      emptyDesc: "Cuba ubah kata kunci carian atau kosongkan penapis negeri, daerah dan kategori.",
      clearFilters: "Kosongkan Penapis",
      visitLink: "Laman Rasmi",
      loading: "Memuatkan direktori sekolah STiM Across Malaysia...",
      error: "Tidak dapat memuatkan direktori sekolah buat masa ini. Sila muat semula halaman."
    },
    en: {
      totalSchools: (n) => `${n} Schools With STiM`,
      statesStat: (n) => `${n} States & F.T.`,
      districtsStat: (n) => `${n} Districts`,
      showing: (shown, total) => `Showing ${shown} of ${total} published schools`,
      allStates: "All States",
      allDistricts: "All Districts",
      allCategories: "All Categories",
      emptyTitle: "No matching schools found",
      emptyDesc: "Try adjusting your search keywords or clearing the state, district, and category filters.",
      clearFilters: "Clear Filters",
      visitLink: "Official Page",
      loading: "Loading STiM Across Malaysia school directory...",
      error: "Unable to load the school directory right now. Please refresh the page."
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

  function initSamDirectory() {
    const gridEl = document.getElementById("sam-dir-grid");
    if (!gridEl) return;

    const searchInput = document.getElementById("sam-search-input");
    const stateSelect = document.getElementById("sam-state-select");
    const districtSelect = document.getElementById("sam-district-select");
    const categorySelect = document.getElementById("sam-category-select");
    const sortSelect = document.getElementById("sam-sort-select");
    const clearBtn = document.getElementById("sam-clear-filters");

    const statTotalEl = document.getElementById("sam-stat-total");
    const statStatesEl = document.getElementById("sam-stat-states");
    const statDistrictsEl = document.getElementById("sam-stat-districts");
    const resultCountEl = document.getElementById("sam-result-count");
    const mapViewEl = document.getElementById("sam-map-view");
    const mapMountEl = document.getElementById("sam-full-map");
    const tabListBtn = document.getElementById("sam-tab-list");
    const tabMapBtn = document.getElementById("sam-tab-map");

    let allSchools = [];
    let facets = { states: [], districts: [], districts_by_state: {}, categories: [] };
    let totalPublished = 0;
    let statesCount = 0;
    let districtsCount = 0;
    let currentView = "list";
    let mapController = null;

    // Respect initial URL query params (?view=map and/or ?q=...)
    const initParams = new URLSearchParams(window.location.search);
    if (initParams.get("q") && searchInput) {
      searchInput.value = initParams.get("q");
    }
    if (initParams.get("view") === "map") {
      currentView = "map";
    }

    function syncMapFilters() {
      if (!mapController) return;
      mapController.setExternalFilter({
        q: (searchInput?.value || "").trim().toLowerCase(),
        state: stateSelect?.value || "",
        district: districtSelect?.value || "",
        category: categorySelect?.value || ""
      });
    }

    async function switchView(nextView, pushUrl = true) {
      currentView = nextView === "map" ? "map" : "list";
      const isMap = currentView === "map";

      if (gridEl) gridEl.style.display = isMap ? "none" : "";
      if (mapViewEl) mapViewEl.style.display = isMap ? "block" : "none";

      if (tabListBtn) {
        tabListBtn.classList.toggle("is-active", !isMap);
        tabListBtn.setAttribute("aria-selected", String(!isMap));
      }
      if (tabMapBtn) {
        tabMapBtn.classList.toggle("is-active", isMap);
        tabMapBtn.setAttribute("aria-selected", String(isMap));
      }

      if (pushUrl && window.history && window.history.replaceState) {
        const u = new URL(window.location.href);
        if (isMap) u.searchParams.set("view", "map");
        else u.searchParams.delete("view");
        window.history.replaceState({}, "", u.toString());
      }

      if (isMap && mapMountEl && window.CJRSamMap) {
        if (!mapController) {
          mapController = await window.CJRSamMap.mount(mapMountEl, {
            mode: "full",
            showControls: false,
            directoryUrl: "index.html",
            initialSchools: allSchools,
            totalPublished,
            onSelectDirectory: (school) => {
              if (searchInput) searchInput.value = school.full_name;
              switchView("list", true);
              render();
            }
          });
        }
        syncMapFilters();
        mapController?.invalidateSize();
      }
    }

    tabListBtn?.addEventListener("click", () => switchView("list", true));
    tabMapBtn?.addEventListener("click", () => switchView("map", true));

    function populateFilterSelects() {
      const L = COPY[getLang()] || COPY.ms;
      const curState = stateSelect.value;
      const curDist = districtSelect.value;
      const curCat = categorySelect.value;

      stateSelect.innerHTML =
        `<option value="">${esc(L.allStates)}</option>` +
        facets.states.map((s) => `<option value="${esc(s)}" ${s === curState ? "selected" : ""}>${esc(s)}</option>`).join("");

      const distList = curState && facets.districts_by_state[curState]
        ? facets.districts_by_state[curState]
        : facets.districts;

      districtSelect.innerHTML =
        `<option value="">${esc(L.allDistricts)}</option>` +
        distList.map((d) => `<option value="${esc(d)}" ${d === curDist ? "selected" : ""}>${esc(d)}</option>`).join("");

      categorySelect.innerHTML =
        `<option value="">${esc(L.allCategories)}</option>` +
        facets.categories.map((c) => `<option value="${esc(c)}" ${c === curCat ? "selected" : ""}>${esc(c)}</option>`).join("");
    }

    function render() {
      const L = COPY[getLang()] || COPY.ms;
      const q = (searchInput?.value || "").trim().toLowerCase();
      const st = stateSelect?.value || "";
      const dist = districtSelect?.value || "";
      const cat = categorySelect?.value || "";
      const sort = sortSelect?.value || "alpha_asc";

      let list = allSchools.filter((s) => {
        if (st && s.state !== st) return false;
        if (dist && s.district !== dist) return false;
        if (cat && s.category !== cat) return false;
        if (q) {
          const hay = `${s.full_name} ${s.school_code} ${s.state} ${s.district} ${s.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      list.sort((a, b) => {
        if (sort === "alpha_desc") return b.full_name.localeCompare(a.full_name, "ms");
        if (sort === "state_asc") {
          const stCmp = (a.state || "").localeCompare(b.state || "", "ms");
          return stCmp !== 0 ? stCmp : a.full_name.localeCompare(b.full_name, "ms");
        }
        return a.full_name.localeCompare(b.full_name, "ms");
      });

      if (statTotalEl) statTotalEl.textContent = L.totalSchools(totalPublished);
      if (statStatesEl) statStatesEl.textContent = L.statesStat(statesCount);
      if (statDistrictsEl) statDistrictsEl.textContent = L.districtsStat(districtsCount);
      if (resultCountEl) resultCountEl.textContent = L.showing(list.length, totalPublished);
      syncMapFilters();

      if (!list.length) {
        gridEl.innerHTML = `
          <div class="uc-empty" style="grid-column:1 / -1;">
            <h3 style="font-size:1.2rem;margin-bottom:0.45rem;">${esc(L.emptyTitle)}</h3>
            <p style="color:var(--color-text-muted);margin-bottom:1rem;">${esc(L.emptyDesc)}</p>
            <button type="button" class="btn btn--mint btn--sm" id="sam-empty-reset">${esc(L.clearFilters)}</button>
          </div>
        `;
        document.getElementById("sam-empty-reset")?.addEventListener("click", resetFilters);
        return;
      }

      gridEl.innerHTML = list
        .map((s) => {
          const hasLogo = s.logo_verified && s.logo_url;
          const location = [s.district, s.state].filter(Boolean).join(", ");
          return `
            <article class="sam-dir-card">
              <div class="sam-dir-card__head">
                <div class="sam-dir-logo${hasLogo ? " sam-logo-frame--light" : ""}">
                  ${
                    hasLogo
                      ? `<img src="${esc(s.logo_url)}" alt="${esc(s.full_name)}" loading="lazy" decoding="async" />`
                      : `<span class="sam-logo-placeholder" aria-hidden="true">${SHIELD_SVG}</span>`
                  }
                </div>
                <div class="sam-dir-card__info">
                  <div class="sam-dir-card__badges">
                    <span class="uc-badge uc-badge--stable">${esc(s.category)}</span>
                    ${s.school_code ? `<span class="sam-dir-code">${esc(s.school_code)}</span>` : ""}
                  </div>
                  <h2 class="sam-dir-card__title">${esc(s.full_name)}</h2>
                  ${location ? `<p class="sam-dir-card__loc">${esc(location)}</p>` : ""}
                </div>
              </div>
              ${
                s.website_url
                  ? `<div class="sam-dir-card__foot">
                      <a href="${esc(s.website_url)}" target="_blank" rel="noopener noreferrer" class="sam-dir-ext-link">${esc(L.visitLink)} &nearr;</a>
                    </div>`
                  : ""
              }
            </article>
          `;
        })
        .join("");
    }

    function resetFilters() {
      if (searchInput) searchInput.value = "";
      if (stateSelect) stateSelect.value = "";
      if (districtSelect) districtSelect.value = "";
      if (categorySelect) categorySelect.value = "";
      if (sortSelect) sortSelect.value = "alpha_asc";
      populateFilterSelects();
      render();
    }

    searchInput?.addEventListener("input", render);
    stateSelect?.addEventListener("change", () => {
      if (districtSelect) districtSelect.value = "";
      populateFilterSelects();
      render();
    });
    districtSelect?.addEventListener("change", render);
    categorySelect?.addEventListener("change", render);
    sortSelect?.addEventListener("change", render);
    clearBtn?.addEventListener("click", resetFilters);

    document.addEventListener("cjr:langchange", () => {
      populateFilterSelects();
      render();
    });

    async function load() {
      const L = COPY[getLang()] || COPY.ms;
      gridEl.innerHTML = `<div class="uc-empty" style="grid-column:1 / -1;"><p style="color:var(--color-text-muted);">${esc(L.loading)}</p></div>`;
      try {
        const res = await fetch(`${API_BASE}/api/v1/sam/schools`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        allSchools = Array.isArray(data.schools) ? data.schools : [];
        facets = data.facets || facets;
        totalPublished = Number(data.total_published ?? allSchools.length);
        statesCount = Number(data.states_count ?? facets.states.length);
        districtsCount = Number(data.districts_count ?? facets.districts.length);
        populateFilterSelects();
        render();
        if (mapController) {
          mapController.setSchools(allSchools, totalPublished);
        }
        await switchView(currentView, false);
      } catch (_) {
        const errL = COPY[getLang()] || COPY.ms;
        gridEl.innerHTML = `<div class="uc-empty" style="grid-column:1 / -1;"><p style="color:var(--color-text-muted);">${esc(errL.error)}</p></div>`;
      }
    }

    load();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSamDirectory);
  } else {
    initSamDirectory();
  }
})();
