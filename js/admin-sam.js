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
    selectedIds: new Set()
  };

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
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
          <button type="button" id="sam-add-btn" class="btn btn--mint btn--sm">+ Tambah Sekolah</button>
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
                        <strong>${esc(s.full_name)}</strong>
                        ${s.is_featured ? `<span style="color:var(--color-secondary);font-size:0.72rem;margin-left:0.35rem;">★ Pilihan</span>` : ""}
                        <div style="font-size:0.75rem;color:var(--color-text-muted);margin-top:0.15rem;">
                          ${s.school_code ? `<code>${esc(s.school_code)}</code> · ` : ""}
                          ${!s.logo_verified ? `<span style="color:#FCD34D;">⚠ Perlu semakan logo</span>` : `<span style="color:var(--color-secondary);">✓ Logo disahkan</span>`}
                        </div>
                      </td>
                      <td><span class="product-tag">${esc(s.category)}</span></td>
                      <td><strong>${esc(s.state || "—")}</strong><br/><span style="font-size:0.76rem;color:var(--color-text-muted);">${esc(s.district || "—")}</span></td>
                      <td><span class="status-pill status-pill--${s.status === "published" ? "published" : "archived"}">${s.status === "published" ? "Diterbitkan" : "Disembunyikan"}</span></td>
                      <td>
                        <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">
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

    bodyEl.querySelectorAll("[data-sam-action]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.getAttribute("data-sam-action");
        const school = schools.find((x) => x.id === btn.getAttribute("data-id"));
        if (!school) return;

        if (action === "edit") {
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
            <label class="form-label">Nama Penuh Sekolah *</label>
            <input type="text" id="sm-name" class="form-control" value="${esc(school?.full_name || "")}" placeholder="cth: SK Taman Melati" required />
          </div>
          <div class="form-group">
            <label class="form-label">Kod Sekolah (Pilihan)</label>
            <input type="text" id="sm-code" class="form-control" value="${esc(school?.school_code || "")}" placeholder="cth: WBA0012" />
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
            <label class="form-label">Daerah / PPD</label>
            <input type="text" id="sm-district" class="form-control" value="${esc(school?.district || "")}" placeholder="cth: Kota Belud" />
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
      `,
      onConfirm: async () => {
        const payload = {
          full_name: document.getElementById("sm-name").value.trim(),
          school_code: document.getElementById("sm-code").value.trim(),
          category: document.getElementById("sm-cat").value,
          state: document.getElementById("sm-state").value,
          district: document.getElementById("sm-district").value.trim(),
          registration_date: document.getElementById("sm-regdate").value || null,
          website_url: document.getElementById("sm-web").value.trim(),
          status: document.getElementById("sm-status").value,
          is_featured: document.getElementById("sm-featured").checked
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

  function openImportModal(ctx) {
    const { api, esc, showConfirmModal } = ctx;
    let parsedRows = [];

    showConfirmModal({
      title: "Import Pukal Sekolah (CSV / Excel)",
      okLabel: "Mula Import",
      bodyHtml: `<p style="font-size:0.83rem;color:var(--color-text-muted);">Muat naik fail <code>.csv</code> atau <code>.xlsx</code> dengan lajur: <code>full_name</code> (atau <code>nama_sekolah</code>), <code>state</code> (atau <code>negeri</code>), <code>district</code>, <code>category</code>, <code>school_code</code>. Pendua dikesan dan dilangkau automatik.</p>`,
      extraHtml: `
        <div class="form-group">
          <label class="form-label">Pilih Fail CSV atau Excel (.csv, .xlsx, .xls)</label>
          <input type="file" id="sam-import-file" class="form-control" accept=".csv,.xlsx,.xls" />
        </div>
        <div id="sam-import-preview" style="font-size:0.82rem;color:var(--color-text-secondary);"></div>
      `,
      onConfirm: async () => {
        if (!parsedRows.length) throw new Error("Sila pilih fail CSV atau Excel yang mengandungi sekurang-kurangnya 1 rekod sekolah.");
        const res = await api("/api/v1/admin/sam/schools/import", {
          method: "POST",
          body: JSON.stringify({ rows: parsedRows })
        });
        alert(`Import selesai: ${res.inserted} ditambah, ${res.skipped_duplicates} pendua dilangkau, ${res.invalid_rows} baris tidak sah.`);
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
        if (lower.endsWith(".csv")) {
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
          throw new Error("Format fail tidak disokong. Sila gunakan .csv atau .xlsx.");
        }
        const sample = parsedRows.slice(0, 3).map((r) => `${r.full_name} (${r.state})`).join(", ");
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
