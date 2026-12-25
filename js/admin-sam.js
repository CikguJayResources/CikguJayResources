/**
 * ==========================================================================
 * CikguJayResources Admin Dashboard — SAM (STiM Across Malaysia) Module
 * Provides School Management (CRUD, Logo Upload with Live Preview, Bulk Actions,
 * CSV/Excel Import & Export, Duplicate Detection) + Billboard Display Settings.
 * ==========================================================================
 */

(function () {
  "use strict";

  const MALAYSIA_STATES = [
    "Johor",
    "Kedah",
    "Kelantan",
    "Melaka",
    "Negeri Sembilan",
    "Pahang",
    "Perak",
    "Perlis",
    "Pulau Pinang",
    "Sabah",
    "Sarawak",
    "Selangor",
    "Terengganu",
    "W.P. Kuala Lumpur",
    "W.P. Labuan",
    "W.P. Putrajaya"
  ];

  const SCHOOL_CATEGORIES = ["SK", "SMK", "SJKC", "SJKT", "SRA", "Lain-lain"];

  const NEUTRAL_SHIELD_SVG =
    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="M9 12l2 2 4-4"></path></svg>';

  const state = {
    subtab: "schools", // "schools" | "settings"
    q: "",
    filterState: "",
    filterCategory: "",
    filterStatus: "",
    filterLogo: "",
    filterLocation: "",
    filterReview: "",
    selectedIds: new Set()
  };

  const LOC_BADGE = {
    verified: { cls: "verified", label: "✓ Disahkan" },
    pending: { cls: "pending", label: "⏳ Menunggu" },
    ambiguous: { cls: "ambiguous", label: "⚠ Ambiguous" },
    failed: { cls: "failed", label: "✕ Gagal" },
    missing: { cls: "missing", label: "— Tiada" }
  };

  function locPillHtml(status) {
    const info = LOC_BADGE[status] || LOC_BADGE.missing;
    return `<span class="sam-loc-pill sam-loc-pill--${info.cls}">${info.label}</span>`;
  }

  async function initAdminMapPicker(containerId, initialLat, initialLng, onPick) {
    const el = document.getElementById(containerId);
    if (!el || !window.CJRSamMap) return null;
    const L = await window.CJRSamMap.ensureLeafletAssets().catch(() => null);
    if (!L) {
      el.innerHTML = `<p style="padding:1rem;color:var(--color-text-muted);font-size:0.82rem;">Peta tidak dapat dimuatkan. Sila masukkan koordinat secara manual.</p>`;
      return null;
    }

    const hasInit = typeof initialLat === "number" && typeof initialLng === "number" && Number.isFinite(initialLat) && Number.isFinite(initialLng);
    const map = L.map(el, {
      center: hasInit ? [initialLat, initialLng] : [4.15, 109.45],
      zoom: hasInit ? 13 : 5,
      minZoom: 4,
      maxZoom: 18
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    let marker = null;

    function setPin(lat, lng, zoom = 14) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      if (!marker) {
        marker = L.marker([lat, lng], { draggable: true }).addTo(map);
        marker.on("dragend", () => {
          const pos = marker.getLatLng();
          onPick(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)), true);
        });
      } else {
        marker.setLatLng([lat, lng]);
      }
      map.setView([lat, lng], Math.max(map.getZoom(), zoom));
    }

    if (hasInit) setPin(initialLat, initialLng, 13);

    map.on("click", (ev) => {
      const lat = Number(ev.latlng.lat.toFixed(6));
      const lng = Number(ev.latlng.lng.toFixed(6));
      setPin(lat, lng, Math.max(map.getZoom(), 12));
      onPick(lat, lng, true);
    });

    setTimeout(() => map.invalidateSize(), 120);

    return { map, setPin };
  }

  function parseCsvText(text) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field.trim());
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && clean[i + 1] === "\n") i++;
        row.push(field.trim());
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    if (field.length || row.length) {
      row.push(field.trim());
      if (row.some((c) => c !== "")) rows.push(row);
    }
    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
    return rows.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = cols[idx] ?? ""; });
      return {
        full_name: obj.full_name || obj.nama_sekolah || obj.nama_penuh || obj.name || obj.sekolah || "",
        school_code: obj.school_code || obj.kod_sekolah || obj.kod || "",
        category: obj.category || obj.kategori || "",
        state: obj.state || obj.negeri || "",
        district: obj.district || obj.daerah || obj.ppd || "",
        latitude: obj.latitude || obj.lat || "",
        longitude: obj.longitude || obj.lng || obj.lon || "",
        full_address: obj.full_address || obj.alamat || obj.address || "",
        website_url: obj.website_url || obj.laman_web || obj.website || "",
        status: obj.status || "published",
        is_featured: obj.is_featured || obj.featured || ""
      };
    });
  }

  function loadXlsxLibrary() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      s.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(new Error("Gagal memuatkan pembaca Excel.")));
      s.onerror = () => reject(new Error("Tidak dapat memuatkan pembaca Excel. Sila eksport fail sebagai CSV."));
      document.head.appendChild(s);
    });
  }

  async function renderSamModule(ctx) {
    const { mainEl, api, esc, showConfirmModal, uploadFileWithProgress, API_BASE } = ctx;

    const params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.filterState) params.set("state", state.filterState);
    if (state.filterCategory) params.set("category", state.filterCategory);
    if (state.filterStatus) params.set("status", state.filterStatus);
    if (state.filterLogo) params.set("logo_verified", state.filterLogo);
    if (state.filterLocation) params.set("location_status", state.filterLocation);
    if (state.filterReview) params.set("review_required", state.filterReview);

    const data = await api(`/api/v1/admin/sam/schools?${params.toString()}`);
    const ov = data.overview || {};
    const schools = data.schools || [];
    const settings = data.settings || {};

    // Prune stale selections
    const visibleIds = new Set(schools.map((s) => s.id));
    Array.from(state.selectedIds).forEach((id) => { if (!visibleIds.has(id)) state.selectedIds.delete(id); });

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <h2 style="font-size:1.5rem;">SAM — STiM Across Malaysia</h2>
          <p style="font-size:0.84rem;color:var(--color-text-muted);">Pengurusan pangkalan data sekolah pengguna STiM &amp; tetapan papan iklan halaman utama secara automatik.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
          <button type="button" class="btn ${state.subtab === "schools" ? "btn--mint" : "btn--glass"} btn--sm" data-sam-subtab="schools">Pengurusan Sekolah</button>
          <button type="button" class="btn ${state.subtab === "settings" ? "btn--mint" : "btn--glass"} btn--sm" data-sam-subtab="settings">Tetapan Papan Iklan</button>
        </div>
      </div>

      <div class="admin-stats">
        <div class="admin-stat"><span>Sekolah Berdaftar</span><strong>${ov.total_schools ?? 0}</strong><small>Jumlah rekod dalam D1</small></div>
        <div class="admin-stat"><span>Diterbitkan (Awam)</span><strong>${ov.published_schools ?? 0}</strong><small>Dipaparkan di SAM</small></div>
        <div class="admin-stat"><span>Disembunyikan</span><strong>${ov.hidden_schools ?? 0}</strong><small>Tidak terpapar awam</small></div>
        <div class="admin-stat" id="sam-stat-unverified" style="cursor:pointer;" title="Klik untuk tapis sekolah tanpa logo disahkan">
          <span>Tanpa Logo Disahkan</span>
          <strong style="color:${(ov.unverified_logos ?? 0) > 0 ? "#FCD34D" : "var(--color-secondary)"};">${ov.unverified_logos ?? 0}</strong>
          <small>Klik untuk semakan pantas</small>
        </div>
        <div class="admin-stat"><span>Negeri Diwakili</span><strong>${ov.states_represented ?? 0}</strong><small>Seluruh Malaysia</small></div>
        <div class="admin-stat" id="sam-stat-loc-verified" style="cursor:pointer;" title="Klik untuk tapis sekolah dengan lokasi disahkan">
          <span>Lokasi Disahkan</span>
          <strong style="color:var(--color-secondary);">${ov.verified_locations ?? 0}</strong>
          <small>Dipaparkan di Peta Malaysia</small>
        </div>
        <div class="admin-stat" id="sam-stat-loc-review" style="cursor:pointer;" title="Klik untuk tapis sekolah yang perlu pengesahan lokasi">
          <span>Perlu Semakan Lokasi</span>
          <strong style="color:${((ov.pending_locations ?? 0) + (ov.missing_locations ?? 0) + (ov.issue_locations ?? 0)) > 0 ? "#FCD34D" : "var(--color-secondary)"};">${(ov.pending_locations ?? 0) + (ov.missing_locations ?? 0) + (ov.issue_locations ?? 0)}</strong>
          <small>${ov.pending_locations ?? 0} tunggu · ${ov.missing_locations ?? 0} tiada · ${ov.issue_locations ?? 0} isu</small>
        </div>
        <div class="admin-stat" id="sam-stat-review" style="cursor:pointer;" title="Klik untuk tapis rekod bertanda Perlu Semakan">
          <span>Rekod Perlu Semakan</span>
          <strong style="color:${(ov.review_required_count ?? 0) > 0 ? "#FCD34D" : "var(--color-secondary)"};">${ov.review_required_count ?? 0}</strong>
          <small>Semakan kod / negeri / aset</small>
        </div>
      </div>

      <div id="sam-subtab-body"></div>
    `;

    mainEl.querySelectorAll("[data-sam-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.subtab = btn.getAttribute("data-sam-subtab");
        renderSamModule(ctx);
      });
    });

    document.getElementById("sam-stat-unverified")?.addEventListener("click", () => {
      state.subtab = "schools";
      state.filterLogo = state.filterLogo === "0" ? "" : "0";
      renderSamModule(ctx);
    });

    document.getElementById("sam-stat-loc-verified")?.addEventListener("click", () => {
      state.subtab = "schools";
      state.filterLocation = state.filterLocation === "verified" ? "" : "verified";
      renderSamModule(ctx);
    });

    document.getElementById("sam-stat-loc-review")?.addEventListener("click", () => {
      state.subtab = "schools";
      state.filterLocation = state.filterLocation === "needs_review" ? "" : "needs_review";
      renderSamModule(ctx);
    });

    document.getElementById("sam-stat-review")?.addEventListener("click", () => {
      state.subtab = "schools";
      state.filterReview = state.filterReview === "1" ? "" : "1";
      renderSamModule(ctx);
    });

    const bodyEl = document.getElementById("sam-subtab-body");
    if (state.subtab === "settings") {
      renderBillboardSettings(bodyEl, settings, ctx);
    } else {
      renderSchoolsTable(bodyEl, schools, ctx);
    }
  }

  function renderSchoolsTable(bodyEl, schools, ctx) {
    const { api, esc, showConfirmModal, uploadFileWithProgress, API_BASE } = ctx;

    bodyEl.innerHTML = `
      <div class="admin-header-bar" style="margin-bottom:0.85rem;">
        <div class="admin-filter-row" style="margin-bottom:0;">
          <input type="search" id="sam-q" class="form-control" placeholder="Cari nama / kod / daerah..." value="${esc(state.q)}" />
          <select id="sam-f-state" class="form-control">
            <option value="">Semua Negeri</option>
            ${MALAYSIA_STATES.map((st) => `<option value="${esc(st)}" ${state.filterState === st ? "selected" : ""}>${esc(st)}</option>`).join("")}
          </select>
          <select id="sam-f-cat" class="form-control">
            <option value="">Semua Kategori</option>
            ${SCHOOL_CATEGORIES.map((cat) => `<option value="${esc(cat)}" ${state.filterCategory === cat ? "selected" : ""}>${esc(cat)}</option>`).join("")}
          </select>
          <select id="sam-f-status" class="form-control">
            <option value="">Semua Status</option>
            <option value="published" ${state.filterStatus === "published" ? "selected" : ""}>Diterbitkan</option>
            <option value="hidden" ${state.filterStatus === "hidden" ? "selected" : ""}>Disembunyikan</option>
          </select>
          <select id="sam-f-logo" class="form-control">
            <option value="">Semua Logo</option>
            <option value="1" ${state.filterLogo === "1" ? "selected" : ""}>Logo Disahkan</option>
            <option value="0" ${state.filterLogo === "0" ? "selected" : ""}>Perlu Semakan Logo</option>
          </select>
          <select id="sam-f-loc" class="form-control">
            <option value="">Semua Lokasi</option>
            <option value="verified" ${state.filterLocation === "verified" ? "selected" : ""}>Lokasi Disahkan</option>
            <option value="pending" ${state.filterLocation === "pending" ? "selected" : ""}>Menunggu Pengesahan</option>
            <option value="ambiguous" ${state.filterLocation === "ambiguous" ? "selected" : ""}>Ambiguous</option>
            <option value="failed" ${state.filterLocation === "failed" ? "selected" : ""}>Carian Gagal</option>
            <option value="missing" ${state.filterLocation === "missing" ? "selected" : ""}>Tiada Lokasi</option>
            <option value="needs_review" ${state.filterLocation === "needs_review" ? "selected" : ""}>Semua Perlu Semakan</option>
          </select>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
          <button type="button" id="sam-add-btn" class="btn btn--mint btn--sm">+ Tambah Sekolah</button>
          <button type="button" id="sam-geocode-batch-btn" class="btn btn--glass btn--sm">Kesan Lokasi Pukal</button>
          <button type="button" id="sam-verify-queue-btn" class="btn btn--glass btn--sm">Semak Lokasi</button>
          <button type="button" id="sam-import-btn" class="btn btn--glass btn--sm">Import CSV / Excel</button>
          <a href="${API_BASE}/api/v1/admin/sam/schools/export.csv" class="btn btn--outline btn--sm">Eksport CSV</a>
        </div>
      </div>

      <div id="sam-bulk-bar" class="admin-panel admin-panel--highlight" style="display:${state.selectedIds.size ? "flex" : "none"};justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.65rem;padding:0.85rem 1.1rem;">
        <strong id="sam-bulk-count">${state.selectedIds.size} sekolah dipilih</strong>
        <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">
          <button type="button" class="btn btn--mint btn--sm" data-sam-bulk="publish">Terbit Dipilih</button>
          <button type="button" class="btn btn--glass btn--sm" data-sam-bulk="hide">Sembunyi Dipilih</button>
          <button type="button" class="btn btn--glass btn--sm" data-sam-bulk="feature">Tandakan Pilihan</button>
          <button type="button" class="btn btn--outline btn--sm" data-sam-bulk="delete">Padam Dipilih</button>
        </div>
      </div>

      <div class="admin-panel">
        ${
          schools.length === 0
            ? `<p style="color:var(--color-text-muted);">Tiada rekod sekolah ditemui bagi penapis dipilih.</p>`
            : `<table class="admin-table">
                <thead>
                  <tr>
                    <th style="width:32px;"><input type="checkbox" id="sam-check-all" aria-label="Pilih semua" /></th>
                    <th>Logo</th>
                    <th>Nama Sekolah &amp; Kod</th>
                    <th>Kategori</th>
                    <th>Negeri &amp; Daerah</th>
                    <th>Lokasi GPS</th>
                    <th>Status</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  ${schools
                    .map(
                      (s) => `
                    <tr>
                      <td><input type="checkbox" class="sam-row-check" value="${esc(s.id)}" ${state.selectedIds.has(s.id) ? "checked" : ""} /></td>
                      <td>
                        <div style="width:46px;height:46px;border-radius:10px;background:${s.logo_verified && s.logo_url ? "rgba(255,255,255,0.92)" : "var(--bg-inset)"};border:1px solid var(--color-border);display:flex;align-items:center;justify-content:center;padding:4px;color:var(--color-text-muted);">
                          ${
                            s.logo_verified && s.logo_url
                              ? `<img src="${esc(s.logo_url)}" alt="${esc(s.full_name)}" loading="lazy" style="max-width:100%;max-height:100%;object-fit:contain;" />`
                              : NEUTRAL_SHIELD_SVG
                          }
                        </div>
                      </td>
                      <td>
                        <strong>${esc(s.display_name || s.full_name)}</strong>
                        ${s.is_featured ? `<span style="color:var(--color-secondary);font-size:0.72rem;margin-left:0.35rem;">★ Pilihan</span>` : ""}
                        ${s.review_required ? `<span class="sam-loc-pill sam-loc-pill--ambiguous" style="margin-left:0.35rem;">⚠ Semakan</span>` : ""}
                        ${s.display_name && s.display_name !== s.full_name ? `<div style="font-size:0.74rem;color:var(--color-text-secondary);">${esc(s.full_name)}</div>` : ""}
                        <div style="font-size:0.75rem;color:var(--color-text-muted);margin-top:0.15rem;">
                          ${s.school_code ? `<code>${esc(s.school_code)}</code>${s.alternate_school_code ? ` <span style="color:#FCD34D;">(alt: ${esc(s.alternate_school_code)})</span>` : ""} · ` : ""}
                          ${!s.logo_verified ? `<span style="color:#FCD34D;">⏳ Logo: Menunggu Aset</span>` : `<span style="color:var(--color-secondary);">✓ Logo: Disahkan</span>`}
                          ${Array.isArray(s.source_urls) && s.source_urls.length ? ` · <span style="color:var(--color-text-secondary);">${s.source_urls.length} sumber</span>` : ""}
                        </div>
                      </td>
                      <td><span class="product-tag">${esc(s.category)}</span></td>
                      <td><strong>${esc(s.state || "—")}</strong><br/><span style="font-size:0.76rem;color:var(--color-text-muted);">${esc(s.district || "—")}</span></td>
                      <td>
                        ${locPillHtml(s.location_status)}
                        <div style="font-family:var(--font-mono);font-size:0.68rem;color:var(--color-text-muted);margin-top:0.2rem;">
                          ${s.latitude != null && s.longitude != null ? `${Number(s.latitude).toFixed(4)}, ${Number(s.longitude).toFixed(4)}` : "Belum dipetakan"}
                        </div>
                      </td>
                      <td><span class="status-pill status-pill--${s.status === "published" ? "published" : "archived"}">${s.status === "published" ? "Diterbitkan" : "Disembunyikan"}</span></td>
                      <td>
                        <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">
                          <button type="button" class="btn btn--glass btn--sm" data-sam-action="location" data-id="${esc(s.id)}">Lokasi</button>
                          <button type="button" class="btn btn--glass btn--sm" data-sam-action="edit" data-id="${esc(s.id)}">Sunting</button>
                          <button type="button" class="btn btn--glass btn--sm" data-sam-action="toggle" data-id="${esc(s.id)}">${s.status === "published" ? "Sembunyi" : "Terbit"}</button>
                          <button type="button" class="btn btn--outline btn--sm" data-sam-action="delete" data-id="${esc(s.id)}">Padam</button>
                        </div>
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>`
        }
      </div>
    `;

    // Filter bindings
    document.getElementById("sam-q")?.addEventListener("change", (e) => { state.q = e.target.value.trim(); renderSamModule(ctx); });
    document.getElementById("sam-f-state")?.addEventListener("change", (e) => { state.filterState = e.target.value; renderSamModule(ctx); });
    document.getElementById("sam-f-cat")?.addEventListener("change", (e) => { state.filterCategory = e.target.value; renderSamModule(ctx); });
    document.getElementById("sam-f-status")?.addEventListener("change", (e) => { state.filterStatus = e.target.value; renderSamModule(ctx); });
    document.getElementById("sam-f-logo")?.addEventListener("change", (e) => { state.filterLogo = e.target.value; renderSamModule(ctx); });
    document.getElementById("sam-f-loc")?.addEventListener("change", (e) => { state.filterLocation = e.target.value; renderSamModule(ctx); });

    // Multi-select checkboxes
    function syncBulkBar() {
      const bar = document.getElementById("sam-bulk-bar");
      const cnt = document.getElementById("sam-bulk-count");
      if (bar) bar.style.display = state.selectedIds.size ? "flex" : "none";
      if (cnt) cnt.textContent = `${state.selectedIds.size} sekolah dipilih`;
    }

    const checkAll = document.getElementById("sam-check-all");
    checkAll?.addEventListener("change", () => {
      bodyEl.querySelectorAll(".sam-row-check").forEach((cb) => {
        cb.checked = checkAll.checked;
        if (cb.checked) state.selectedIds.add(cb.value);
        else state.selectedIds.delete(cb.value);
      });
      syncBulkBar();
    });

    bodyEl.querySelectorAll(".sam-row-check").forEach((cb) => {
      cb.addEventListener("change", () => {
        if (cb.checked) state.selectedIds.add(cb.value);
        else state.selectedIds.delete(cb.value);
        syncBulkBar();
      });
    });

    bodyEl.querySelectorAll("[data-sam-bulk]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.getAttribute("data-sam-bulk");
        const ids = Array.from(state.selectedIds);
        if (!ids.length) return;
        const labelMap = {
          publish: "Terbitkan",
          hide: "Sembunyikan",
          feature: "Tandakan sebagai Pilihan",
          delete: "Padam secara kekal"
        };
        showConfirmModal({
          title: `${labelMap[action]} ${ids.length} sekolah?`,
          bodyHtml: `Tindakan pukal ini akan serta-merta menyelaraskan papan iklan halaman utama dan direktori <code>/sam</code>.`,
          onConfirm: async () => {
            await api("/api/v1/admin/sam/schools/bulk", {
              method: "POST",
              body: JSON.stringify({ action, ids })
            });
            state.selectedIds.clear();
            renderSamModule(ctx);
          }
        });
      });
    });

    document.getElementById("sam-add-btn")?.addEventListener("click", () => openSchoolModal(null, ctx));
    document.getElementById("sam-import-btn")?.addEventListener("click", () => openImportModal(ctx));

    document.getElementById("sam-geocode-batch-btn")?.addEventListener("click", () => {
      const selected = Array.from(state.selectedIds);
      showConfirmModal({
        title: selected.length ? `Kesan Lokasi ${selected.length} Sekolah Dipilih?` : "Kesan Lokasi Automatik (Pukal)",
        okLabel: "Mula Pengesanan",
        bodyHtml: `<p style="font-size:0.84rem;color:var(--color-text-muted);">Sistem akan menggunakan OpenStreetMap Nominatim (dengan cache &amp; kawalan kadar 1 saat/permintaan) untuk mengesan sehingga 8 sekolah yang belum mempunyai lokasi. Hasil yang dikesan ditanda <strong>Menunggu Pengesahan</strong> supaya pentadbir dapat menyemak dan mengesahkannya sebelum terpapar di peta awam.</p>`,
        onConfirm: async () => {
          const res = await api("/api/v1/admin/sam/schools/geocode-batch", {
            method: "POST",
            body: JSON.stringify(selected.length ? { ids: selected.slice(0, 10) } : { limit: 8 })
          });
          alert(
            `Pengesanan lokasi selesai (${res.processed} diproses):\n` +
            `• Berjaya dikesan (menunggu pengesahan): ${res.identified_pending}\n` +
            `• Perlu semakan manual (ambiguous): ${res.ambiguous}\n` +
            `• Gagal ditemui: ${res.failed}\n` +
            `• Baki belum dikesan: ${res.remaining_unmapped}`
          );
          renderSamModule(ctx);
        }
      });
    });

    document.getElementById("sam-verify-queue-btn")?.addEventListener("click", () => {
      const queue = schools.filter((s) => s.location_status !== "verified");
      if (!queue.length) {
        alert("Semua sekolah dalam paparan semasa sudah mempunyai lokasi yang disahkan!");
        return;
      }
      openLocationModal(queue[0], ctx, queue.slice(1));
    });

    bodyEl.querySelectorAll("[data-sam-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.getAttribute("data-sam-action");
        const school = schools.find((x) => x.id === btn.getAttribute("data-id"));
        if (!school) return;

        if (action === "location") {
          openLocationModal(school, ctx, []);
        } else if (action === "edit") {
          openSchoolModal(school, ctx);
        } else if (action === "toggle") {
          const next = school.status === "published" ? "hidden" : "published";
          await api(`/api/v1/admin/sam/schools/${encodeURIComponent(school.id)}`, {
            method: "PATCH",
            body: JSON.stringify({ status: next })
          });
          renderSamModule(ctx);
        } else if (action === "delete") {
          showConfirmModal({
            title: `Padam ${school.full_name}?`,
            bodyHtml: `Rekod <strong>${esc(school.full_name)}</strong> (${esc(school.state)}) dan fail logonya di R2 akan dipadam secara kekal.`,
            onConfirm: async () => {
              await api(`/api/v1/admin/sam/schools/${encodeURIComponent(school.id)}`, { method: "DELETE" });
              state.selectedIds.delete(school.id);
              renderSamModule(ctx);
            }
          });
        }
      });
    });
  }

  function openSchoolModal(school, ctx) {
    const { api, esc, showConfirmModal, uploadFileWithProgress, API_BASE } = ctx;
    const isEdit = Boolean(school);

    showConfirmModal({
      title: isEdit ? `Sunting Sekolah: ${school.full_name}` : "Tambah Sekolah Baharu ke SAM",
      okLabel: isEdit ? "Simpan Perubahan" : "Simpan Sekolah",
      bodyHtml: `<p style="font-size:0.82rem;color:var(--color-text-muted);">Perubahan akan diselaraskan secara automatik ke papan iklan halaman utama dan direktori <code>/sam</code>.</p>`,
      extraHtml: `
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Nama Penuh Rasmi Sekolah *</label>
            <input type="text" id="sm-name" class="form-control" value="${esc(school?.full_name || "")}" placeholder="cth: Sekolah Kebangsaan Taman Melati" required />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Paparan (Display Name)</label>
            <input type="text" id="sm-display" class="form-control" value="${esc(school?.display_name || school?.full_name || "")}" placeholder="cth: SK Taman Melati" />
          </div>
          <div class="form-group">
            <label class="form-label">Kod Sekolah (Pilihan)</label>
            <input type="text" id="sm-code" class="form-control" value="${esc(school?.school_code || "")}" placeholder="cth: WBA0012" />
          </div>
          <div class="form-group">
            <label class="form-label">Kod Alternatif / Percanggahan</label>
            <input type="text" id="sm-altcode" class="form-control" value="${esc(school?.alternate_school_code || "")}" placeholder="cth: NJA4006 (jika ada)" />
          </div>
          <div class="form-group">
            <label class="form-label">Kategori Sekolah</label>
            <select id="sm-cat" class="form-control">
              ${SCHOOL_CATEGORIES.map((c) => `<option value="${esc(c)}" ${(school?.category || "SK") === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Negeri *</label>
            <select id="sm-state" class="form-control">
              <option value="">-- Pilih Negeri --</option>
              ${MALAYSIA_STATES.map((st) => `<option value="${esc(st)}" ${school?.state === st ? "selected" : ""}>${esc(st)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Daerah</label>
            <input type="text" id="sm-district" class="form-control" value="${esc(school?.district || "")}" placeholder="cth: Kota Belud" />
          </div>
          <div class="form-group">
            <label class="form-label">PPD / Agensi Pendidikan</label>
            <input type="text" id="sm-ppd" class="form-control" value="${esc(school?.ppd_agency || "")}" placeholder="cth: PPD Baram" />
          </div>
          <div class="form-group">
            <label class="form-label">Poskod</label>
            <input type="text" id="sm-postcode" class="form-control" value="${esc(school?.postcode || "")}" placeholder="cth: 98050" />
          </div>
          <div class="form-group">
            <label class="form-label">Tarikh Pendaftaran (Pilihan)</label>
            <input type="date" id="sm-regdate" class="form-control" value="${esc(school?.registration_date || "")}" />
          </div>
        </div>
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Laman Web / Media Sosial Rasmi (Pilihan)</label>
            <input type="url" id="sm-web" class="form-control" value="${esc(school?.website_url || "")}" placeholder="https://..." />
          </div>
          <div class="form-group">
            <label class="form-label">Status Penerbitan</label>
            <select id="sm-status" class="form-control">
              <option value="published" ${(school?.status || "published") === "published" ? "selected" : ""}>Diterbitkan (Awam)</option>
              <option value="hidden" ${school?.status === "hidden" ? "selected" : ""}>Disembunyikan (Hidden)</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="checkbox-pill" style="display:inline-flex;">
            <input type="checkbox" id="sm-featured" ${school?.is_featured ? "checked" : ""} />
            <span>Tandakan sebagai Sekolah Pilihan (Featured)</span>
          </label>
        </div>
        <div class="form-group">
          <label class="form-label">Logo Rasmi Sekolah (PNG / JPG / WEBP / SVG, maks 2 MB)</label>
          <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;">
            <div id="sm-logo-preview" style="width:72px;height:72px;border-radius:12px;background:rgba(255,255,255,0.92);border:1px solid var(--color-border-strong);display:flex;align-items:center;justify-content:center;padding:6px;flex-shrink:0;">
              ${
                school?.logo_verified && school?.logo_url
                  ? `<img src="${esc(school.logo_url)}" alt="Pratonton" style="max-width:100%;max-height:100%;object-fit:contain;" />`
                  : `<span style="color:#334155;font-size:0.7rem;text-align:center;">Tiada Logo</span>`
              }
            </div>
            <input type="file" id="sm-logo-file" class="form-control" style="flex:1;" accept=".png,.jpg,.jpeg,.webp,.svg" />
          </div>
        </div>
        <div class="form-group" style="margin-top:0.85rem;padding-top:0.85rem;border-top:1px solid var(--color-border-white);">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;">
            <label class="form-label" style="margin:0;">Lokasi Geografi &amp; Peta Malaysia ${locPillHtml(school?.location_status || "missing")}</label>
            <button type="button" id="sm-detect-loc-btn" class="btn btn--glass btn--sm">Kesan Lokasi Automatik</button>
          </div>
          <div class="admin-form-grid">
            <div class="form-group" style="margin-bottom:0.5rem;">
              <label class="form-label">Latitud (Latitude)</label>
              <input type="number" step="0.000001" id="sm-lat" class="form-control" value="${school?.latitude != null ? esc(school.latitude) : ""}" placeholder="cth: 3.139003" />
            </div>
            <div class="form-group" style="margin-bottom:0.5rem;">
              <label class="form-label">Longitud (Longitude)</label>
              <input type="number" step="0.000001" id="sm-lng" class="form-control" value="${school?.longitude != null ? esc(school.longitude) : ""}" placeholder="cth: 101.686855" />
            </div>
          </div>
          <div class="form-group" style="margin-bottom:0.5rem;">
            <label class="form-label">Alamat Penuh (Pilihan)</label>
            <input type="text" id="sm-address" class="form-control" value="${esc(school?.full_address || "")}" placeholder="Alamat penuh sekolah..." />
          </div>
          <div id="sm-geo-status" style="font-size:0.78rem;color:var(--color-text-muted);margin-bottom:0.4rem;">
            ${school?.geocode_note ? esc(school.geocode_note) : "Klik 'Kesan Lokasi Automatik' atau klik pada peta untuk meletakkan/melaras pin."}
          </div>
          <div id="sm-geo-candidates" style="display:flex;flex-direction:column;gap:0.35rem;margin-bottom:0.4rem;"></div>
          <div id="sm-map-picker" class="sam-admin-map-picker"></div>
          <label class="checkbox-pill" style="display:inline-flex;margin-top:0.55rem;">
            <input type="checkbox" id="sm-loc-verified" ${school?.location_status === "verified" ? "checked" : ""} />
            <span>Sahkan Koordinat Lokasi (paparkan sebagai penanda di Peta Malaysia awam)</span>
          </label>
        </div>
        <div class="form-group" style="margin-top:0.85rem;padding-top:0.85rem;border-top:1px solid var(--color-border-white);">
          <label class="checkbox-pill" style="display:inline-flex;margin-bottom:0.5rem;">
            <input type="checkbox" id="sm-review-req" ${school?.review_required ? "checked" : ""} />
            <span>Tandakan Rekod Ini Perlu Semakan Pentadbir (Review Required)</span>
          </label>
          <textarea id="sm-review-notes" class="form-control" rows="2" placeholder="Nota semakan / percanggahan kod / lokasi...">${esc(school?.review_notes || "")}</textarea>
          ${
            Array.isArray(school?.source_urls) && school.source_urls.length
              ? `<div style="margin-top:0.55rem;">
                  <div style="font-size:0.75rem;color:var(--color-text-muted);margin-bottom:0.25rem;">Pautan Sumber Rujukan (${school.source_urls.length}):</div>
                  <div style="display:flex;flex-direction:column;gap:0.2rem;font-size:0.74rem;">
                    ${school.source_urls
                      .map((u, idx) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="color:var(--color-secondary);word-break:break-all;">${idx + 1}. ${esc(u)} &nearr;</a>`)
                      .join("")}
                  </div>
                </div>`
              : ""
          }
        </div>
      `,
      onConfirm: async () => {
        const latRaw = document.getElementById("sm-lat").value.trim();
        const lngRaw = document.getElementById("sm-lng").value.trim();
        const hasCoords = latRaw !== "" && lngRaw !== "";
        const verifiedChecked = document.getElementById("sm-loc-verified").checked;
        const payload = {
          full_name: document.getElementById("sm-name").value.trim(),
          display_name: document.getElementById("sm-display").value.trim(),
          school_code: document.getElementById("sm-code").value.trim(),
          alternate_school_code: document.getElementById("sm-altcode").value.trim(),
          category: document.getElementById("sm-cat").value,
          state: document.getElementById("sm-state").value,
          district: document.getElementById("sm-district").value.trim(),
          ppd_agency: document.getElementById("sm-ppd").value.trim(),
          postcode: document.getElementById("sm-postcode").value.trim(),
          registration_date: document.getElementById("sm-regdate").value || null,
          website_url: document.getElementById("sm-web").value.trim(),
          status: document.getElementById("sm-status").value,
          is_featured: document.getElementById("sm-featured").checked,
          review_required: document.getElementById("sm-review-req").checked,
          review_notes: document.getElementById("sm-review-notes").value.trim(),
          latitude: hasCoords ? Number(latRaw) : null,
          longitude: hasCoords ? Number(lngRaw) : null,
          full_address: document.getElementById("sm-address").value.trim(),
          location_status: hasCoords ? (verifiedChecked ? "verified" : "pending") : "missing",
          geocode_source: hasCoords ? (verifiedChecked ? "manual" : "nominatim") : ""
        };

        let targetId = school?.id;
        if (isEdit) {
          await api(`/api/v1/admin/sam/schools/${encodeURIComponent(school.id)}`, {
            method: "PATCH",
            body: JSON.stringify(payload)
          });
        } else {
          const created = await api("/api/v1/admin/sam/schools", {
            method: "POST",
            body: JSON.stringify(payload)
          });
          targetId = created.school.id;
        }

        const logoFile = document.getElementById("sm-logo-file")?.files?.[0];
        if (logoFile && targetId) {
          const fd = new FormData();
          fd.append("file", logoFile);
          await uploadFileWithProgress(`${API_BASE}/api/v1/admin/sam/schools/${encodeURIComponent(targetId)}/logo`, fd);
        }

        renderSamModule(ctx);
      }
    });

    // Interactive map picker + auto-detect wiring
    let picker = null;
    initAdminMapPicker(
      "sm-map-picker",
      school?.latitude != null ? Number(school.latitude) : null,
      school?.longitude != null ? Number(school.longitude) : null,
      (lat, lng) => {
        const latEl = document.getElementById("sm-lat");
        const lngEl = document.getElementById("sm-lng");
        const verEl = document.getElementById("sm-loc-verified");
        if (latEl) latEl.value = String(lat);
        if (lngEl) lngEl.value = String(lng);
        if (verEl) verEl.checked = true;
      }
    ).then((p) => { picker = p; });

    document.getElementById("sm-detect-loc-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("sm-detect-loc-btn");
      const statusEl = document.getElementById("sm-geo-status");
      const candEl = document.getElementById("sm-geo-candidates");
      const nameVal = document.getElementById("sm-name").value.trim();
      const stateVal = document.getElementById("sm-state").value.trim();
      const distVal = document.getElementById("sm-district").value.trim();
      if (!nameVal) {
        statusEl.textContent = "Sila masukkan nama sekolah terlebih dahulu.";
        return;
      }
      btn.disabled = true;
      btn.textContent = "Mencari...";
      statusEl.textContent = "Menghubungi OpenStreetMap Nominatim...";
      candEl.innerHTML = "";
      try {
        const resp = await api("/api/v1/admin/sam/geocode", {
          method: "POST",
          body: JSON.stringify({ full_name: nameVal, district: distVal, state: stateVal })
        });
        const r = resp.result;
        statusEl.innerHTML = `${locPillHtml(r.status)} <span style="margin-left:0.35rem;">${esc(r.note)}</span>`;
        if (r.latitude != null && r.longitude != null) {
          document.getElementById("sm-lat").value = String(r.latitude);
          document.getElementById("sm-lng").value = String(r.longitude);
          if (r.display_name && !document.getElementById("sm-address").value.trim()) {
            document.getElementById("sm-address").value = r.display_name;
          }
          picker?.setPin(r.latitude, r.longitude, 14);
        }
        if (Array.isArray(r.candidates) && r.candidates.length > 1) {
          candEl.innerHTML = r.candidates
            .slice(0, 4)
            .map(
              (c, idx) =>
                `<button type="button" class="btn btn--glass btn--sm" data-cand-idx="${idx}" style="text-align:left;justify-content:flex-start;font-size:0.74rem;white-space:normal;">📍 ${esc(c.display_name)}</button>`
            )
            .join("");
          candEl.querySelectorAll("[data-cand-idx]").forEach((cb) => {
            cb.addEventListener("click", () => {
              const c = r.candidates[Number(cb.getAttribute("data-cand-idx"))];
              document.getElementById("sm-lat").value = String(c.latitude);
              document.getElementById("sm-lng").value = String(c.longitude);
              document.getElementById("sm-address").value = c.display_name;
              picker?.setPin(c.latitude, c.longitude, 15);
            });
          });
        }
      } catch (err) {
        statusEl.textContent = err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = "Kesan Lokasi Automatik";
      }
    });

    // Live logo preview before saving
    document.getElementById("sm-logo-file")?.addEventListener("change", (ev) => {
      const f = ev.target.files?.[0];
      const box = document.getElementById("sm-logo-preview");
      if (!f || !box) return;
      const reader = new FileReader();
      reader.onload = () => {
        box.innerHTML = `<img src="${reader.result}" alt="Pratonton Logo" style="max-width:100%;max-height:100%;object-fit:contain;" />`;
      };
      reader.readAsDataURL(f);
    });
  }

  function openLocationModal(school, ctx, remainingQueue = []) {
    const { api, esc, showConfirmModal } = ctx;
    let manualMoved = false;
    let picker = null;

    showConfirmModal({
      title: `Pengesahan Lokasi: ${school.full_name}`,
      okLabel: remainingQueue.length ? `Sahkan & Seterusnya (${remainingQueue.length} lagi)` : "Sahkan Koordinat Lokasi",
      bodyHtml: `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
          <span>${esc([school.district, school.state].filter(Boolean).join(", "))} · ${locPillHtml(school.location_status)}</span>
          <button type="button" id="loc-rerun-btn" class="btn btn--glass btn--sm">Kesan Semula Automatik</button>
        </div>
      `,
      extraHtml: `
        <div class="admin-form-grid">
          <div class="form-group" style="margin-bottom:0.5rem;">
            <label class="form-label">Latitud</label>
            <input type="number" step="0.000001" id="loc-lat" class="form-control" value="${school.latitude != null ? esc(school.latitude) : ""}" />
          </div>
          <div class="form-group" style="margin-bottom:0.5rem;">
            <label class="form-label">Longitud</label>
            <input type="number" step="0.000001" id="loc-lng" class="form-control" value="${school.longitude != null ? esc(school.longitude) : ""}" />
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0.5rem;">
          <label class="form-label">Alamat Penuh (Pilihan)</label>
          <input type="text" id="loc-addr" class="form-control" value="${esc(school.full_address || "")}" />
        </div>
        <div id="loc-note" style="font-size:0.78rem;color:var(--color-text-muted);margin-bottom:0.4rem;">
          ${esc(school.geocode_note || "Klik pada peta atau seret penanda untuk melaras kedudukan sebenar sekolah.")}
        </div>
        <div id="loc-cands" style="display:flex;flex-direction:column;gap:0.35rem;margin-bottom:0.4rem;"></div>
        <div id="loc-map-picker" class="sam-admin-map-picker"></div>
        ${
          remainingQueue.length
            ? `<div style="margin-top:0.55rem;text-align:right;">
                <button type="button" id="loc-skip-btn" class="btn btn--outline btn--sm">Langkau Sekolah Ini →</button>
              </div>`
            : ""
        }
      `,
      onConfirm: async () => {
        const lat = Number(document.getElementById("loc-lat").value.trim());
        const lng = Number(document.getElementById("loc-lng").value.trim());
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          throw new Error("Sila kesan lokasi secara automatik atau klik peta untuk menetapkan koordinat GPS terlebih dahulu.");
        }
        await api(`/api/v1/admin/sam/schools/${encodeURIComponent(school.id)}/verify-location`, {
          method: "POST",
          body: JSON.stringify({
            latitude: lat,
            longitude: lng,
            full_address: document.getElementById("loc-addr").value.trim(),
            manual: manualMoved
          })
        });
        if (remainingQueue.length) {
          setTimeout(() => openLocationModal(remainingQueue[0], ctx, remainingQueue.slice(1)), 120);
        } else {
          renderSamModule(ctx);
        }
      }
    });

    initAdminMapPicker(
      "loc-map-picker",
      school.latitude != null ? Number(school.latitude) : null,
      school.longitude != null ? Number(school.longitude) : null,
      (lat, lng) => {
        manualMoved = true;
        document.getElementById("loc-lat").value = String(lat);
        document.getElementById("loc-lng").value = String(lng);
      }
    ).then((p) => { picker = p; });

    document.getElementById("loc-skip-btn")?.addEventListener("click", () => {
      openLocationModal(remainingQueue[0], ctx, remainingQueue.slice(1));
    });

    document.getElementById("loc-rerun-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("loc-rerun-btn");
      const noteEl = document.getElementById("loc-note");
      const candEl = document.getElementById("loc-cands");
      btn.disabled = true;
      btn.textContent = "Mencari...";
      candEl.innerHTML = "";
      try {
        const resp = await api(`/api/v1/admin/sam/schools/${encodeURIComponent(school.id)}/geocode`, {
          method: "POST",
          body: JSON.stringify({ force_refresh: true })
        });
        const r = resp.result;
        noteEl.innerHTML = `${locPillHtml(r.status)} <span style="margin-left:0.35rem;">${esc(r.note)}</span>`;
        if (r.latitude != null && r.longitude != null) {
          document.getElementById("loc-lat").value = String(r.latitude);
          document.getElementById("loc-lng").value = String(r.longitude);
          if (r.display_name) document.getElementById("loc-addr").value = r.display_name;
          picker?.setPin(r.latitude, r.longitude, 14);
        }
        if (Array.isArray(r.candidates) && r.candidates.length > 1) {
          candEl.innerHTML = r.candidates
            .slice(0, 4)
            .map(
              (c, idx) =>
                `<button type="button" class="btn btn--glass btn--sm" data-lcand="${idx}" style="text-align:left;justify-content:flex-start;font-size:0.74rem;white-space:normal;">📍 ${esc(c.display_name)}</button>`
            )
            .join("");
          candEl.querySelectorAll("[data-lcand]").forEach((cb) => {
            cb.addEventListener("click", () => {
              const c = r.candidates[Number(cb.getAttribute("data-lcand"))];
              manualMoved = true;
              document.getElementById("loc-lat").value = String(c.latitude);
              document.getElementById("loc-lng").value = String(c.longitude);
              document.getElementById("loc-addr").value = c.display_name;
              picker?.setPin(c.latitude, c.longitude, 15);
            });
          });
        }
      } catch (err) {
        noteEl.textContent = err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = "Kesan Semula Automatik";
      }
    });
  }

  function openImportModal(ctx) {
    const { api, esc, showConfirmModal } = ctx;
    let parsedRows = [];

    showConfirmModal({
      title: "Import Pukal Sekolah (CSV / Excel)",
      okLabel: "Mula Import & Kesan Lokasi",
      bodyHtml: `<p style="font-size:0.83rem;color:var(--color-text-muted);">Muat naik fail <code>.csv</code> atau <code>.xlsx</code> dengan lajur: <code>full_name</code> (atau <code>nama_sekolah</code>), <code>state</code>, <code>district</code>, <code>category</code>, <code>school_code</code>, serta pilihan <code>latitude</code>, <code>longitude</code>, <code>full_address</code>. Koordinat sedia ada bagi rekod pendua dikekalkan; sekolah baharu akan dikesan lokasinya secara automatik untuk pengesahan pentadbir.</p>`,
      extraHtml: `
        <div class="form-group">
          <label class="form-label">Pilih Fail JSON, CSV atau Excel (.json, .csv, .xlsx, .xls)</label>
          <input type="file" id="sam-import-file" class="form-control" accept=".json,.csv,.xlsx,.xls" />
        </div>
        <div class="form-group" style="display:flex;flex-direction:column;gap:0.45rem;">
          <label class="checkbox-pill" style="display:inline-flex;">
            <input type="checkbox" id="sam-import-upsert" checked />
            <span>Mod Idempotent (kemas kini metadata sekolah sedia ada tanpa mencipta pendua)</span>
          </label>
          <label class="checkbox-pill" style="display:inline-flex;">
            <input type="checkbox" id="sam-import-autogeo" checked />
            <span>Jalankan pengesanan lokasi automatik (OpenStreetMap) bagi sekolah baharu</span>
          </label>
        </div>
        <div id="sam-import-preview" style="font-size:0.82rem;color:var(--color-text-secondary);"></div>
      `,
      onConfirm: async () => {
        if (!parsedRows.length) throw new Error("Sila pilih fail JSON, CSV atau Excel yang mengandungi sekurang-kurangnya 1 rekod sekolah.");
        const autoGeocode = document.getElementById("sam-import-autogeo")?.checked !== false;
        const upsertMode = document.getElementById("sam-import-upsert")?.checked === true;
        const res = await api("/api/v1/admin/sam/schools/import", {
          method: "POST",
          body: JSON.stringify({ rows: parsedRows, auto_geocode: autoGeocode, mode: upsertMode ? "upsert" : "skip" })
        });
        alert(
          `Laporan Import Pukal SAM:\n` +
          `• Sekolah baharu ditambah: ${res.inserted ?? 0}\n` +
          `• Rekod sedia ada dikemas kini: ${res.updated_existing ?? 0}\n` +
          `• Lokasi berjaya dikesan: ${res.identified_locations ?? 0}\n` +
          `• Menunggu pengesahan lokasi: ${res.awaiting_verification ?? 0}\n` +
          `• Carian lokasi gagal: ${res.failed_searches ?? 0}\n` +
          `• Rekod pendua dilangkau: ${res.skipped_duplicates ?? 0}\n` +
          (res.remaining_to_geocode > 0 ? `• Baki belum dikesan: ${res.remaining_to_geocode} (gunakan butang 'Kesan Lokasi Pukal')` : "")
        );
        renderSamModule(ctx);
      }
    });

    document.getElementById("sam-import-file")?.addEventListener("change", async (ev) => {
      const file = ev.target.files?.[0];
      const previewEl = document.getElementById("sam-import-preview");
      if (!file || !previewEl) return;
      previewEl.textContent = "Membaca fail...";
      try {
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".json")) {
          const text = await file.text();
          const data = JSON.parse(text);
          parsedRows = Array.isArray(data) ? data : (Array.isArray(data.schools) ? data.schools : []);
        } else if (lower.endsWith(".csv")) {
          const text = await file.text();
          parsedRows = parseCsvText(text);
        } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
          const XLSX = await loadXlsxLibrary();
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: "array" });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const csv = XLSX.utils.sheet_to_csv(sheet);
          parsedRows = parseCsvText(csv);
        } else {
          throw new Error("Format fail tidak disokong. Sila gunakan .json, .csv atau .xlsx.");
        }
        const sample = parsedRows.slice(0, 3).map((r) => `${r.display_name || r.official_name || r.full_name} (${r.state})`).join(", ");
        previewEl.innerHTML = `<strong style="color:var(--color-secondary);">${parsedRows.length} baris dikesan.</strong>${sample ? `<br/>Contoh: ${esc(sample)}` : ""}`;
      } catch (err) {
        parsedRows = [];
        previewEl.innerHTML = `<span style="color:#FCA5A5;">${esc(err.message)}</span>`;
      }
    });
  }

  function renderBillboardSettings(bodyEl, s, ctx) {
    const { api, esc } = ctx;
    bodyEl.innerHTML = `
      <form id="sam-settings-form" class="admin-panel">
        <h3 style="font-size:1.12rem;margin-bottom:0.35rem;">Tetapan Paparan Papan Iklan SAM (Halaman Utama)</h3>
        <p style="font-size:0.83rem;color:var(--color-text-muted);margin-bottom:1.1rem;">Semua tetapan disimpan secara kekal di pangkalan data Cloudflare D1 dan dikemas kini serta-merta di laman utama.</p>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Status Papan Iklan</label>
            <select id="ss-enabled" class="form-control">
              <option value="1" ${s.enabled ? "selected" : ""}>Aktif (Dipaparkan di Laman Utama)</option>
              <option value="0" ${!s.enabled ? "selected" : ""}>Dinyahaktifkan (Disembunyikan)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Kelajuan Animasi (Saat / Pusingan: 15–180)</label>
            <input type="number" id="ss-speed" class="form-control" min="15" max="180" value="${esc(s.speed_seconds || 45)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Susunan Paparan</label>
            <select id="ss-order" class="form-control">
              <option value="alphabetical" ${s.display_order === "alphabetical" ? "selected" : ""}>Abjad (A → Z)</option>
              <option value="featured_first" ${s.display_order === "featured_first" ? "selected" : ""}>Sekolah Pilihan Dahulu</option>
              <option value="state" ${s.display_order === "state" ? "selected" : ""}>Mengikut Negeri</option>
              <option value="newest" ${s.display_order === "newest" ? "selected" : ""}>Terbaharu Didaftarkan</option>
              <option value="custom" ${s.display_order === "custom" ? "selected" : ""}>Susunan Tersuai</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Mod Paparan Kad</label>
            <select id="ss-mode" class="form-control">
              <option value="logo_and_name" ${s.display_mode === "logo_and_name" ? "selected" : ""}>Logo &amp; Nama Sekolah</option>
              <option value="logo_only" ${s.display_mode === "logo_only" ? "selected" : ""}>Logo Sahaja</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Paparan Negeri</label>
            <select id="ss-show-state" class="form-control">
              <option value="1" ${s.show_state ? "selected" : ""}>Papar Nama Negeri</option>
              <option value="0" ${!s.show_state ? "selected" : ""}>Sembunyikan Negeri</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Skop Sekolah Dipaparkan</label>
            <select id="ss-featured-only" class="form-control">
              <option value="0" ${!s.featured_only ? "selected" : ""}>Semua Sekolah Diterbitkan</option>
              <option value="1" ${s.featured_only ? "selected" : ""}>Sekolah Pilihan (Featured) Sahaja</option>
            </select>
          </div>
        </div>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Tajuk Seksyen (BM)</label>
            <input type="text" id="ss-title-ms" class="form-control" value="${esc(s.section_title_ms || "SAM")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Section Title (EN)</label>
            <input type="text" id="ss-title-en" class="form-control" value="${esc(s.section_title_en || "SAM")}" />
          </div>
        </div>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Subtajuk Seksyen (BM)</label>
            <input type="text" id="ss-sub-ms" class="form-control" value="${esc(s.section_subtitle_ms || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Section Subtitle (EN)</label>
            <input type="text" id="ss-sub-en" class="form-control" value="${esc(s.section_subtitle_en || "")}" />
          </div>
        </div>

        <button type="submit" class="btn btn--mint">Simpan Tetapan SAM</button>
        <div id="sam-settings-fb" class="form-feedback" role="status"></div>
      </form>
    `;

    document.getElementById("sam-settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("sam-settings-fb");
      fb.classList.remove("is-visible", "form-feedback--error", "form-feedback--success");
      try {
        await api("/api/v1/admin/sam/settings", {
          method: "PATCH",
          body: JSON.stringify({
            enabled: document.getElementById("ss-enabled").value === "1",
            speed_seconds: Number(document.getElementById("ss-speed").value),
            display_order: document.getElementById("ss-order").value,
            display_mode: document.getElementById("ss-mode").value,
            show_state: document.getElementById("ss-show-state").value === "1",
            featured_only: document.getElementById("ss-featured-only").value === "1",
            section_title_ms: document.getElementById("ss-title-ms").value.trim(),
            section_title_en: document.getElementById("ss-title-en").value.trim(),
            section_subtitle_ms: document.getElementById("ss-sub-ms").value.trim(),
            section_subtitle_en: document.getElementById("ss-sub-en").value.trim()
          })
        });
        fb.textContent = "Tetapan papan iklan SAM berjaya disimpan dan diselaraskan ke halaman utama.";
        fb.classList.add("is-visible", "form-feedback--success");
      } catch (err) {
        fb.textContent = err.message;
        fb.classList.add("is-visible", "form-feedback--error");
      }
    });
  }

  window.CJRAdminSam = {
    render: renderSamModule
  };
})();
