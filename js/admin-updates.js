/**
 * CikguJayResources Software Update Centre — Admin Dashboard Controller (/admin/updates)
 */
(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");
  let csrfToken = "";
  let currentAdmin = null;
  let activeTab = "overview";

  const loginView = document.getElementById("admin-login-view");
  const appView = document.getElementById("admin-app-view");
  const mainEl = document.getElementById("admin-main-content");
  const userBadge = document.getElementById("admin-user-badge");

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    let val = bytes;
    let i = 0;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return `${val.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (csrfToken && opts.method && opts.method !== "GET") {
      headers["X-CSRF-Token"] = csrfToken;
    }
    if (opts.body && !(opts.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(`${API_BASE}${path}`, {
      ...opts,
      headers,
      credentials: "include"
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function showConfirmModal({ title, bodyHtml, extraHtml = "", onConfirm }) {
    const modal = document.getElementById("admin-confirm-modal");
    const titleEl = document.getElementById("confirm-modal-title");
    const bodyEl = document.getElementById("confirm-modal-body");
    const extraEl = document.getElementById("confirm-modal-extra");
    const okBtn = document.getElementById("confirm-modal-ok");
    const cancelBtn = document.getElementById("confirm-modal-cancel");

    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    extraEl.innerHTML = extraHtml;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");

    function close() {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
    }

    cancelBtn.onclick = close;
    okBtn.onclick = async () => {
      okBtn.disabled = true;
      try {
        await onConfirm();
        close();
      } catch (err) {
        alert(err.message);
      } finally {
        okBtn.disabled = false;
      }
    };
  }

  async function checkSession() {
    try {
      const res = await api("/api/v1/admin/auth/me");
      if (res.authenticated) {
        csrfToken = res.csrf_token;
        currentAdmin = res.admin;
        loginView.style.display = "none";
        appView.style.display = "flex";
        userBadge.textContent = `${res.admin.username} (${res.admin.role})`;
        renderTab(activeTab);
        return;
      }
    } catch (_) {}
    loginView.style.display = "flex";
    appView.style.display = "none";
  }

  // Login Form
  const loginForm = document.getElementById("admin-login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("login-feedback");
      const btn = document.getElementById("login-submit-btn");
      fb.classList.remove("is-visible", "form-feedback--error");
      btn.disabled = true;
      try {
        const res = await api("/api/v1/admin/auth/login", {
          method: "POST",
          body: JSON.stringify({
            username: document.getElementById("login-username").value.trim(),
            password: document.getElementById("login-password").value
          })
        });
        csrfToken = res.csrf_token;
        currentAdmin = res.admin;
        loginView.style.display = "none";
        appView.style.display = "flex";
        userBadge.textContent = `${res.admin.username} (${res.admin.role})`;
        renderTab("overview");
      } catch (err) {
        fb.textContent = err.message;
        fb.classList.add("is-visible", "form-feedback--error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  document.getElementById("admin-logout-btn")?.addEventListener("click", async () => {
    try { await api("/api/v1/admin/auth/logout", { method: "POST" }); } catch (_) {}
    csrfToken = "";
    currentAdmin = null;
    loginView.style.display = "flex";
    appView.style.display = "none";
  });

  // Tab Navigation
  document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-admin-tab");
      activeTab = tab;
      document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderTab(tab);
    });
  });

  async function renderTab(tab) {
    mainEl.innerHTML = `<div class="admin-panel"><p style="color:var(--color-text-muted);">Memuatkan...</p></div>`;
    try {
      if (tab === "overview") return await renderOverview();
      if (tab === "products") return await renderProducts();
      if (tab === "create") return await renderCreateRelease();
      if (tab === "releases") return await renderReleases();
      if (tab === "changelog") return await renderReleases(true);
      if (tab === "analytics") return await renderAnalytics();
      if (tab === "storage") return await renderStorage();
      if (tab === "security") return await renderSettings(true);
      if (tab === "logs") return await renderLogs();
      if (tab === "settings") return await renderSettings(false);
    } catch (err) {
      mainEl.innerHTML = `<div class="admin-panel"><p style="color:#FCA5A5;">Ralat: ${esc(err.message)}</p></div>`;
    }
  }

  async function renderOverview() {
    const d = await api("/api/v1/admin/overview");
    mainEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:1.25rem;">
        <h2 style="font-size:1.5rem;">Overview</h2>
        <button type="button" class="btn btn--mint btn--sm" id="quick-create-btn">+ Cipta Keluaran Baharu</button>
      </div>
      <div class="admin-stats">
        <div class="admin-stat"><span>Produk Berdaftar</span><strong>${d.total_products}</strong></div>
        <div class="admin-stat"><span>Keluaran Diterbitkan</span><strong>${d.published_releases}</strong></div>
        <div class="admin-stat"><span>Draf / Sedia</span><strong>${d.draft_releases}</strong></div>
        <div class="admin-stat"><span>Jumlah Muat Turun</span><strong>${d.total_downloads}</strong></div>
        <div class="admin-stat"><span>Hari Ini / Bulan Ini</span><strong>${d.downloads_today} / ${d.downloads_month}</strong></div>
        <div class="admin-stat"><span>Penggunaan Storan</span><strong>${formatBytes(d.storage_bytes)}</strong></div>
      </div>
      <div class="admin-panel">
        <h3 style="font-size:1.1rem;margin-bottom:0.75rem;">Keluaran Diterbitkan Terkini</h3>
        ${
          d.latest_release
            ? `<p><strong>${esc(d.latest_release.product_id)}</strong> v${esc(d.latest_release.version)} — ${esc(d.latest_release.title)} (${esc(d.latest_release.channel)} · ${esc(d.latest_release.os)}/${esc(d.latest_release.arch)})</p>`
            : `<p style="color:var(--color-text-muted);">Belum ada keluaran diterbitkan.</p>`
        }
      </div>
      <div class="admin-panel">
        <h3 style="font-size:1.1rem;margin-bottom:0.75rem;">Aktiviti Pentadbir Terkini</h3>
        ${
          d.recent_activities.length
            ? `<table class="admin-table"><thead><tr><th>Masa</th><th>Pentadbir</th><th>Tindakan</th><th>Butiran</th><th>Status</th></tr></thead><tbody>
                ${d.recent_activities.map((l) => `<tr><td>${esc(l.created_at)}</td><td>${esc(l.admin_username)}</td><td><code>${esc(l.action)}</code></td><td>${esc(l.details)}</td><td>${esc(l.result)}</td></tr>`).join("")}
               </tbody></table>`
            : `<p style="color:var(--color-text-muted);">Tiada aktiviti direkodkan.</p>`
        }
      </div>
    `;
    document.getElementById("quick-create-btn")?.addEventListener("click", () => {
      document.querySelector('[data-admin-tab="create"]')?.click();
    });
  }

  async function renderProducts() {
    const d = await api("/api/v1/admin/products");
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">Software Products</h2>
      <div class="admin-panel">
        <table class="admin-table">
          <thead><tr><th>ID</th><th>Nama</th><th>Versi Stabil</th><th>OS</th><th>Diterbitkan</th><th>Muat Turun</th></tr></thead>
          <tbody>
            ${d.products.map((p) => `
              <tr>
                <td><code>${esc(p.id)}</code></td>
                <td><strong>${esc(p.name)}</strong></td>
                <td>${p.current_stable_version ? `v${esc(p.current_stable_version)}` : "—"}</td>
                <td>${esc(p.supported_os.join(", "))}</td>
                <td>${p.published_count}</td>
                <td>${p.download_count}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderCreateRelease() {
    const prods = await api("/api/v1/admin/products");
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">Create Release</h2>
      <form id="create-release-form" class="admin-panel">
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Produk</label>
            <select id="rel-product" class="form-control">
              ${prods.products.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Versi (SemVer)</label>
            <input type="text" id="rel-version" class="form-control" placeholder="cth: 1.0.0 atau 1.1.0-beta.1" required />
          </div>
          <div class="form-group">
            <label class="form-label">Tajuk Keluaran</label>
            <input type="text" id="rel-title" class="form-control" placeholder="cth: Kemas Kini Enjin Diagnostik" required />
          </div>
          <div class="form-group">
            <label class="form-label">Saluran</label>
            <select id="rel-channel" class="form-control"><option value="stable">stable</option><option value="beta">beta</option><option value="internal">internal</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Sistem Operasi</label>
            <select id="rel-os" class="form-control"><option value="windows">windows</option><option value="macos">macos</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Arkitektur CPU</label>
            <select id="rel-arch" class="form-control"><option value="x64">x64</option><option value="arm64">arm64</option><option value="universal">universal</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Klasifikasi</label>
            <select id="rel-class" class="form-control"><option value="minor">Minor Update</option><option value="major">Major Update</option><option value="patch">Patch Update</option><option value="hotfix">Hotfix</option><option value="security">Security Update</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Versi Minimum Serasi (Pilihan)</label>
            <input type="text" id="rel-min" class="form-control" placeholder="cth: 1.0.0" />
          </div>
          <div class="form-group">
            <label class="form-label">Tarikh Keluaran</label>
            <input type="date" id="rel-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Ringkasan (Bahasa Melayu)</label>
          <textarea id="rel-summary-ms" class="form-control" style="min-height:70px;"></textarea>
        </div>
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Ciri Baharu (1 baris = 1 poin)</label>
            <textarea id="rel-features" class="form-control" style="min-height:80px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Penambahbaikan (1 baris = 1 poin)</label>
            <textarea id="rel-improvements" class="form-control" style="min-height:80px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Pembaikan Ralat (1 baris = 1 poin)</label>
            <textarea id="rel-fixes" class="form-control" style="min-height:80px;"></textarea>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Muat Naik Pakej Perisian (.exe, .msi, .zip, .dmg, .pkg, .sig)</label>
          <input type="file" id="rel-file" class="form-control" />
          <div class="upload-progress-bar" id="upload-progress"><div class="upload-progress-bar__fill" id="upload-progress-fill"></div></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
          <button type="submit" data-mode="draft" class="btn btn--glass">Simpan Draf</button>
          <button type="submit" data-mode="publish" class="btn btn--mint">Muat Naik &amp; Terbit</button>
        </div>
        <div id="create-release-feedback" class="form-feedback" role="status"></div>
      </form>
    `;

    const form = document.getElementById("create-release-form");
    let submitMode = "draft";
    form.querySelectorAll('button[type="submit"]').forEach((b) => {
      b.addEventListener("click", () => { submitMode = b.getAttribute("data-mode"); });
    });

    const lines = (id) =>
      document.getElementById(id).value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("create-release-feedback");
      fb.classList.remove("is-visible", "form-feedback--error", "form-feedback--success");
      try {
        const created = await api("/api/v1/admin/releases", {
          method: "POST",
          body: JSON.stringify({
            product_id: document.getElementById("rel-product").value,
            version: document.getElementById("rel-version").value.trim(),
            title: document.getElementById("rel-title").value.trim(),
            channel: document.getElementById("rel-channel").value,
            os: document.getElementById("rel-os").value,
            arch: document.getElementById("rel-arch").value,
            classification: document.getElementById("rel-class").value,
            min_compatible_version: document.getElementById("rel-min").value.trim() || null,
            release_date: document.getElementById("rel-date").value,
            summary_ms: document.getElementById("rel-summary-ms").value.trim(),
            new_features: lines("rel-features"),
            improvements: lines("rel-improvements"),
            bug_fixes: lines("rel-fixes")
          })
        });

        const fileInput = document.getElementById("rel-file");
        if (fileInput.files && fileInput.files[0]) {
          const progWrap = document.getElementById("upload-progress");
          const progFill = document.getElementById("upload-progress-fill");
          progWrap.style.display = "block";
          const fd = new FormData();
          fd.append("file", fileInput.files[0]);

          await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open("POST", `${API_BASE}/api/v1/admin/releases/${created.id}/artefacts`);
            xhr.withCredentials = true;
            xhr.setRequestHeader("X-CSRF-Token", csrfToken);
            xhr.upload.onprogress = (ev) => {
              if (ev.lengthComputable) progFill.style.width = `${Math.round((ev.loaded / ev.total) * 100)}%`;
            };
            xhr.onload = () => {
              if (xhr.status >= 200 && xhr.status < 300) resolve(JSON.parse(xhr.responseText));
              else reject(new Error(JSON.parse(xhr.responseText || "{}").message || `Upload HTTP ${xhr.status}`));
            };
            xhr.onerror = () => reject(new Error("Ralat rangkaian semasa muat naik."));
            xhr.send(fd);
          });
        }

        if (submitMode === "publish") {
          await api(`/api/v1/admin/releases/${created.id}/status`, {
            method: "POST",
            body: JSON.stringify({ action: "publish" })
          });
          fb.innerHTML = `<strong>Berjaya!</strong> Keluaran v${esc(created.version)} telah dimuat naik dan diterbitkan.`;
        } else {
          fb.innerHTML = `<strong>Draf disimpan!</strong> Keluaran v${esc(created.version)} sedia disemak.`;
        }
        fb.classList.add("is-visible", "form-feedback--success");
      } catch (err) {
        fb.textContent = err.message;
        fb.classList.add("is-visible", "form-feedback--error");
      }
    });
  }

  async function renderReleases() {
    const d = await api("/api/v1/admin/releases");
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">Release Management</h2>
      <div class="admin-panel">
        ${
          d.releases.length === 0
            ? `<p style="color:var(--color-text-muted);">Belum ada keluaran dicipta.</p>`
            : `<table class="admin-table">
                <thead><tr><th>Versi</th><th>Saluran / OS</th><th>Fail &amp; Saiz</th><th>Muat Turun</th><th>Status</th><th>Tindakan</th></tr></thead>
                <tbody>
                  ${d.releases.map((r) => `
                    <tr>
                      <td><strong>v${esc(r.version)}</strong><br/><span style="font-size:0.78rem;color:var(--color-text-muted);">${esc(r.title)}</span></td>
                      <td>${esc(r.channel)} · ${esc(r.os)}/${esc(r.arch)}</td>
                      <td>${r.filename ? `${esc(r.filename)} (${formatBytes(r.file_size)})` : "Tiada fail"}</td>
                      <td>${r.download_count}</td>
                      <td><span class="status-pill status-pill--${esc(r.status)}">${esc(r.status)}</span></td>
                      <td style="display:flex;flex-wrap:wrap;gap:0.35rem;">
                        ${r.status !== "published" ? `<button type="button" class="btn btn--mint btn--sm" data-rel-action="publish" data-id="${esc(r.id)}" data-ver="${esc(r.version)}">Terbit</button>` : ""}
                        ${r.status === "published" ? `<button type="button" class="btn btn--outline btn--sm" data-rel-action="rollback" data-id="${esc(r.id)}" data-ver="${esc(r.version)}" data-prod="${esc(r.product_id)}">Rollback</button>` : ""}
                        ${r.status === "draft" || r.status === "ready" ? `<button type="button" class="btn btn--glass btn--sm" data-rel-action="delete" data-id="${esc(r.id)}" data-ver="${esc(r.version)}">Padam</button>` : ""}
                      </td>
                    </tr>`).join("")}
                </tbody>
              </table>`
        }
      </div>
    `;

    mainEl.querySelectorAll("[data-rel-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.getAttribute("data-rel-action");
        const id = btn.getAttribute("data-id");
        const ver = btn.getAttribute("data-ver");

        if (action === "publish") {
          showConfirmModal({
            title: `Terbitkan v${ver}?`,
            bodyHtml: `Keluaran <strong>v${esc(ver)}</strong> akan tersedia kepada pengguna awam dan API kemas kini.`,
            onConfirm: async () => {
              await api(`/api/v1/admin/releases/${id}/status`, { method: "POST", body: JSON.stringify({ action: "publish" }) });
              renderReleases();
            }
          });
        } else if (action === "rollback") {
          showConfirmModal({
            title: `Rollback v${ver}?`,
            bodyHtml: `Tindakan ini akan menarik balik <strong>v${esc(ver)}</strong> daripada pengedaran dan memulihkan versi stabil terdahulu sebagai versi disyorkan di laman web.`,
            extraHtml: `<input type="text" id="rollback-reason" class="form-control" placeholder="Sebab rollback (cth: Isu kestabilan)" />`,
            onConfirm: async () => {
              const reason = document.getElementById("rollback-reason")?.value.trim() || "Ditarik balik oleh pentadbir";
              await api(`/api/v1/admin/releases/${id}/rollback`, { method: "POST", body: JSON.stringify({ reason }) });
              renderReleases();
            }
          });
        } else if (action === "delete") {
          showConfirmModal({
            title: `Padam Draf v${ver}?`,
            bodyHtml: `Draf <strong>v${esc(ver)}</strong> dan failnya akan dipadam secara kekal.`,
            onConfirm: async () => {
              await api(`/api/v1/admin/releases/${id}`, { method: "DELETE" });
              renderReleases();
            }
          });
        }
      });
    });
  }

  async function renderAnalytics() {
    const d = await api("/api/v1/admin/analytics?days=30");
    mainEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <h2 style="font-size:1.5rem;">Download Analytics (30 Hari)</h2>
        <a href="${API_BASE}/api/v1/admin/analytics/export.csv" class="btn btn--glass btn--sm">Eksport CSV</a>
      </div>
      <div class="admin-panel">
        <h3 style="font-size:1.05rem;margin-bottom:0.75rem;">Pecahan Mengikut Versi</h3>
        ${
          d.by_version.length
            ? `<table class="admin-table"><thead><tr><th>Versi</th><th>Saluran</th><th>OS</th><th>Jumlah Muat Turun</th></tr></thead><tbody>
                ${d.by_version.map((v) => `<tr><td>v${esc(v.version)}</td><td>${esc(v.channel)}</td><td>${esc(v.os)}</td><td>${v.count}</td></tr>`).join("")}
               </tbody></table>`
            : `<p style="color:var(--color-text-muted);">Belum ada data muat turun.</p>`
        }
      </div>
    `;
  }

  async function renderStorage() {
    const d = await api("/api/v1/admin/storage");
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">Storage Management</h2>
      <div class="admin-stats">
        <div class="admin-stat"><span>Jumlah Pakej</span><strong>${d.total_packages}</strong></div>
        <div class="admin-stat"><span>Jumlah Storan</span><strong>${formatBytes(d.total_bytes)}</strong></div>
      </div>
      <div class="admin-panel">
        <table class="admin-table">
          <thead><tr><th>Fail</th><th>Versi</th><th>Saiz</th><th>Status Keluaran</th><th>Tindakan</th></tr></thead>
          <tbody>
            ${d.packages.map((p) => `
              <tr>
                <td>${esc(p.filename)}</td>
                <td>v${esc(p.version)} (${esc(p.os)})</td>
                <td>${formatBytes(p.file_size)}</td>
                <td>${esc(p.release_status)}</td>
                <td>${p.release_status !== "published" ? `<button type="button" class="btn btn--glass btn--sm" data-del-file="${esc(p.id)}">Padam</button>` : `<span style="color:var(--color-text-muted);font-size:0.78rem;">Dilindungi</span>`}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
    mainEl.querySelectorAll("[data-del-file]").forEach((b) => {
      b.addEventListener("click", async () => {
        await api(`/api/v1/admin/storage/${b.getAttribute("data-del-file")}`, { method: "DELETE" });
        renderStorage();
      });
    });
  }

  async function renderLogs() {
    const d = await api("/api/v1/admin/logs");
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">Activity Logs</h2>
      <div class="admin-panel">
        <table class="admin-table">
          <thead><tr><th>Masa</th><th>Pentadbir</th><th>Tindakan</th><th>Butiran</th><th>Keputusan</th></tr></thead>
          <tbody>
            ${d.logs.map((l) => `<tr><td>${esc(l.created_at)}</td><td>${esc(l.admin_username)}</td><td><code>${esc(l.action)}</code></td><td>${esc(l.details)}</td><td>${esc(l.result)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  async function renderSettings(isSecurity) {
    const d = await api("/api/v1/admin/settings");
    const s = d.settings || {};
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">${isSecurity ? "Security" : "Settings"}</h2>
      <form id="settings-form" class="admin-panel">
        <div class="form-group">
          <label class="form-label">Had Kadar API (/api/v1/updates/*/check per minit)</label>
          <input type="number" id="set-rl" class="form-control" value="${esc(s.api_rate_limit_per_minute || "120")}" />
        </div>
        <div class="form-group">
          <label class="form-label">Had Cubaan Log Masuk (per 15 minit)</label>
          <input type="number" id="set-login-rl" class="form-control" value="${esc(s.login_rate_limit_per_15m || "10")}" />
        </div>
        <button type="submit" class="btn btn--mint">Simpan Tetapan</button>
        <div id="settings-fb" class="form-feedback" role="status"></div>
      </form>
    `;
    document.getElementById("settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await api("/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          api_rate_limit_per_minute: document.getElementById("set-rl").value,
          login_rate_limit_per_15m: document.getElementById("set-login-rl").value
        })
      });
      const fb = document.getElementById("settings-fb");
      fb.textContent = "Tetapan berjaya disimpan.";
      fb.classList.add("is-visible", "form-feedback--success");
    });
  }

  checkSession();
})();
