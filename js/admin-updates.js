/**
 * CikguJayResources Software Update Centre — Multi-Product Admin Dashboard Controller
 * Supports STiM, STiM Helper, and future CikguJayResources software products.
 */
(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");
  let csrfToken = "";
  let currentAdmin = null;
  let activeTab = "overview";
  let cachedProducts = [];

  // Persistent filter states per module
  const filters = {
    overviewProduct: "",
    releaseProduct: "",
    releaseStatus: "",
    releaseChannel: "",
    releaseSearch: "",
    changelogProduct: "",
    analyticsProduct: "",
    analyticsDays: "30",
    storageProduct: ""
  };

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
    let val = Number(bytes);
    let i = 0;
    while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
    return `${val.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
  }

  function policyLabel(policy) {
    if (policy === "licensed") return "Lesen Disahkan (Licensed)";
    if (policy === "authenticated") return "Pelanggan Log Masuk (Auth)";
    return "Awam (Public)";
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

  async function refreshProductsCache() {
    const res = await api("/api/v1/admin/products");
    cachedProducts = res.products || [];
    return cachedProducts;
  }

  function productFilterOptions(selectedId) {
    return [
      `<option value="">Semua Produk</option>`,
      ...cachedProducts.map(
        (p) =>
          `<option value="${esc(p.id)}" ${selectedId === p.id ? "selected" : ""}>${esc(p.name)}${
            p.full_name && p.full_name !== p.name ? ` — ${esc(p.full_name)}` : ""
          }</option>`
      )
    ].join("");
  }

  function showConfirmModal({ title, bodyHtml, extraHtml = "", okLabel = "Sahkan", showOk = true, onConfirm }) {
    const modal = document.getElementById("admin-confirm-modal");
    const titleEl = document.getElementById("confirm-modal-title");
    const bodyEl = document.getElementById("confirm-modal-body");
    const extraEl = document.getElementById("confirm-modal-extra");
    const okBtn = document.getElementById("confirm-modal-ok");
    const cancelBtn = document.getElementById("confirm-modal-cancel");

    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    extraEl.innerHTML = extraHtml;
    okBtn.textContent = okLabel;
    okBtn.style.display = showOk ? "" : "none";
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
      if (!onConfirm) { close(); return; }
      okBtn.disabled = true;
      try {
        const keepOpen = await onConfirm(close);
        if (keepOpen !== true) close();
      } catch (err) {
        alert(err.message);
      } finally {
        okBtn.disabled = false;
      }
    };
  }

  const MULTIPART_THRESHOLD_BYTES = 8 * 1024 * 1024; // Files > 8 MB use R2 Chunked Multipart Upload
  const DEFAULT_MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB ceiling

  async function computeFileSha256(file) {
    // Use native Web Crypto SHA-256 (fast C++ path; skip client pre-hash above 180 MB and rely on R2 DigestStream)
    if (!file || !window.crypto?.subtle || file.size > 180 * 1024 * 1024) return null;
    const buf = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function uploadFileWithProgress(url, formData, onProgress, signal) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      xhr.withCredentials = true;
      xhr.setRequestHeader("X-CSRF-Token", csrfToken);
      const onAbort = () => xhr.abort();
      if (signal) {
        if (signal.aborted) return reject(new Error("Muat naik dibatalkan oleh pentadbir."));
        signal.addEventListener("abort", onAbort, { once: true });
      }
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onProgress === "function") {
          onProgress(Math.round((ev.loaded / ev.total) * 100), ev.loaded, ev.total);
        }
      };
      xhr.onload = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        const parsed = (() => { try { return JSON.parse(xhr.responseText || "{}"); } catch { return {}; } })();
        if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
        else reject(new Error(parsed.message || parsed.error || `Upload HTTP ${xhr.status}`));
      };
      xhr.onabort = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        reject(new Error("Muat naik dibatalkan oleh pentadbir."));
      };
      xhr.onerror = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        reject(new Error("Ralat rangkaian semasa muat naik."));
      };
      xhr.send(formData);
    });
  }

  function uploadBinaryChunkWithProgress(url, blob, onChunkProgress, signal) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url);
      xhr.withCredentials = true;
      xhr.setRequestHeader("X-CSRF-Token", csrfToken);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      const onAbort = () => xhr.abort();
      if (signal) {
        if (signal.aborted) return reject(new Error("Muat naik dibatalkan oleh pentadbir."));
        signal.addEventListener("abort", onAbort, { once: true });
      }
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onChunkProgress === "function") {
          onChunkProgress(ev.loaded, ev.total);
        }
      };
      xhr.onload = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        const parsed = (() => { try { return JSON.parse(xhr.responseText || "{}"); } catch { return {}; } })();
        if (xhr.status >= 200 && xhr.status < 300) resolve(parsed);
        else reject(new Error(parsed.message || parsed.error || `Part upload HTTP ${xhr.status}`));
      };
      xhr.onabort = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        reject(new Error("Muat naik dibatalkan oleh pentadbir."));
      };
      xhr.onerror = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        reject(new Error("Ralat rangkaian semasa memuat naik bahagian fail."));
      };
      xhr.send(blob);
    });
  }

  /**
   * Smart Package Uploader:
   * - Files <= 8 MB: single-shot POST with SHA-256 verification.
   * - Files > 8 MB (e.g. 56 MB STiM & 75 MB STiM Helper .exe installers):
   *   Streams 8 MB chunks via native Cloudflare R2 Multipart Upload with retry,
   *   byte-accurate progress, abort cleanup, and server-side R2 DigestStream SHA-256 verification.
   */
  async function uploadPackageSmart({
    releaseId,
    productId,
    os,
    arch,
    label,
    file,
    replace = false,
    expectedSha256 = null,
    onProgress,
    onStatus,
    signal
  }) {
    if (!file) throw new Error("Tiada fail dipilih.");
    if (file.size > DEFAULT_MAX_UPLOAD_BYTES) {
      throw new Error(`Saiz fail (${formatBytes(file.size)}) melebihi had maksimum 500 MB.`);
    }

    let sha = expectedSha256;
    if (!sha && file.size <= 180 * 1024 * 1024) {
      if (typeof onStatus === "function") onStatus(`Menghitung checksum SHA-256 bagi ${file.name}...`);
      sha = await computeFileSha256(file);
    }
    if (signal?.aborted) throw new Error("Muat naik dibatalkan oleh pentadbir.");

    // Small files: direct single-shot POST
    if (file.size <= MULTIPART_THRESHOLD_BYTES) {
      if (typeof onStatus === "function") onStatus(`Memuat naik ${file.name} (${formatBytes(file.size)})...`);
      const fd = new FormData();
      fd.append("product_id", productId);
      fd.append("os", os);
      fd.append("arch", arch);
      if (label) fd.append("package_label", label);
      if (replace) fd.append("replace", "true");
      if (sha) fd.append("expected_sha256", sha);
      fd.append("file", file);
      return uploadFileWithProgress(
        `${API_BASE}/api/v1/admin/releases/${encodeURIComponent(releaseId)}/artefacts`,
        fd,
        (pct, loaded, total) => {
          if (typeof onProgress === "function") onProgress(pct, loaded, total);
        },
        signal
      );
    }

    // Large installers (> 8 MB): Chunked Cloudflare R2 Multipart Upload
    if (typeof onStatus === "function") {
      onStatus(`Memulakan sesi muat naik R2 Multipart bagi ${file.name} (${formatBytes(file.size)})...`);
    }
    const init = await api(`/api/v1/admin/releases/${encodeURIComponent(releaseId)}/artefacts/multipart/init`, {
      method: "POST",
      body: JSON.stringify({
        product_id: productId,
        os,
        arch,
        package_label: label || "",
        filename: file.name,
        file_size: file.size,
        content_type: file.type || "application/octet-stream",
        expected_sha256: sha || null,
        replace: Boolean(replace)
      })
    });

    const uploadId = init.upload_id;
    const chunkSize = Number(init.chunk_size || MULTIPART_THRESHOLD_BYTES);
    const totalParts = Math.ceil(file.size / chunkSize);
    const uploadedParts = [];
    const startedAt = Date.now();

    try {
      for (let partNum = 1; partNum <= totalParts; partNum++) {
        if (signal?.aborted) throw new Error("Muat naik dibatalkan oleh pentadbir.");
        const start = (partNum - 1) * chunkSize;
        const end = Math.min(file.size, start + chunkSize);
        const blob = file.slice(start, end);
        const partUrl = `${API_BASE}/api/v1/admin/releases/${encodeURIComponent(releaseId)}/artefacts/multipart/${encodeURIComponent(uploadId)}/part/${partNum}`;

        let partRes = null;
        let lastErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          if (signal?.aborted) throw new Error("Muat naik dibatalkan oleh pentadbir.");
          try {
            partRes = await uploadBinaryChunkWithProgress(
              partUrl,
              blob,
              (loadedInPart) => {
                const totalLoaded = Math.min(file.size, start + loadedInPart);
                const pct = Math.min(98, Math.round((totalLoaded / file.size) * 98));
                const elapsedSec = Math.max(0.2, (Date.now() - startedAt) / 1000);
                const speedBps = totalLoaded / elapsedSec;
                if (typeof onProgress === "function") onProgress(pct, totalLoaded, file.size);
                if (typeof onStatus === "function") {
                  onStatus(
                    `Memuat naik ${file.name} — Bahagian ${partNum}/${totalParts} (${formatBytes(totalLoaded)} / ${formatBytes(file.size)} · ${pct}% · ${formatBytes(speedBps)}/s)`
                  );
                }
              },
              signal
            );
            break;
          } catch (err) {
            lastErr = err;
            if (signal?.aborted || attempt >= 3) throw err;
            if (typeof onStatus === "function") {
              onStatus(`Bahagian ${partNum}/${totalParts} terganggu — cuba semula (${attempt}/3)...`);
            }
            await new Promise((r) => setTimeout(r, 800 * attempt));
          }
        }
        if (!partRes) throw lastErr || new Error(`Bahagian ${partNum} gagal dimuat naik.`);
        uploadedParts.push({ partNumber: partRes.part_number, etag: partRes.etag });
      }

      if (typeof onProgress === "function") onProgress(99, file.size, file.size);
      if (typeof onStatus === "function") {
        onStatus(`Menggabungkan ${totalParts} bahagian di Cloudflare R2 & mengesahkan SHA-256 pelayan...`);
      }

      const completed = await api(
        `/api/v1/admin/releases/${encodeURIComponent(releaseId)}/artefacts/multipart/${encodeURIComponent(uploadId)}/complete`,
        {
          method: "POST",
          body: JSON.stringify({
            parts: uploadedParts,
            expected_sha256: sha || null
          })
        }
      );
      if (typeof onProgress === "function") onProgress(100, file.size, file.size);
      return completed;
    } catch (err) {
      // Cleanly abort R2 multipart upload so no orphan parts remain
      await api(
        `/api/v1/admin/releases/${encodeURIComponent(releaseId)}/artefacts/multipart/${encodeURIComponent(uploadId)}`,
        { method: "DELETE" }
      ).catch(() => {});
      throw err;
    }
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
        await refreshProductsCache();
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
        await refreshProductsCache();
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
      if (!cachedProducts.length) await refreshProductsCache();
      if (tab === "overview") return await renderOverview();
      if (tab === "products") return await renderProducts();
      if (tab === "create") return await renderCreateRelease();
      if (tab === "releases") return await renderReleases();
      if (tab === "sam" && window.CJRAdminSam) {
        return await window.CJRAdminSam.render({ mainEl, api, esc, showConfirmModal, uploadFileWithProgress, API_BASE });
      }
      if (tab === "changelog") return await renderChangelog();
      if (tab === "analytics") return await renderAnalytics();
      if (tab === "storage") return await renderStorage();
      if (tab === "security") return await renderSettings(true);
      if (tab === "logs") return await renderLogs();
      if (tab === "settings") return await renderSettings(false);
    } catch (err) {
      mainEl.innerHTML = `<div class="admin-panel"><p style="color:#FCA5A5;">Ralat: ${esc(err.message)}</p></div>`;
    }
  }

  // =========================================================================
  // 1. OVERVIEW (Consolidated + Per-Product Filter)
  // =========================================================================
  async function renderOverview() {
    const qs = filters.overviewProduct ? `?product_id=${encodeURIComponent(filters.overviewProduct)}` : "";
    const d = await api(`/api/v1/admin/overview${qs}`);
    const summary = d.products_summary || [];
    const stim = summary.find((p) => p.id === "stim");
    const helper = summary.find((p) => p.id === "stim-helper");

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <h2 style="font-size:1.5rem;">Overview</h2>
          <p style="font-size:0.84rem;color:var(--color-text-muted);">Ringkasan gabungan dan pecahan mengikut produk perisian CikguJayResources.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.6rem;align-items:center;">
          <select id="overview-product-filter" class="form-control" style="width:auto;min-width:190px;padding:0.45rem 0.75rem;font-size:0.85rem;">
            ${productFilterOptions(filters.overviewProduct)}
          </select>
          <button type="button" class="btn btn--mint btn--sm" id="quick-create-btn">+ Cipta Keluaran Baharu</button>
        </div>
      </div>

      <div class="admin-stats">
        <div class="admin-stat"><span>Produk Aktif</span><strong>${d.total_products}</strong><small>STiM &amp; STiM Helper</small></div>
        <div class="admin-stat"><span>Versi Semasa STiM</span><strong>${stim?.current_stable_version ? `v${esc(stim.current_stable_version)}` : "—"}</strong><small>${stim ? `${stim.total_downloads} muat turun` : "Tiada rekod"}</small></div>
        <div class="admin-stat"><span>Versi STiM Helper</span><strong>${helper?.current_stable_version ? `v${esc(helper.current_stable_version)}` : "—"}</strong><small>${helper ? `${helper.total_downloads} muat turun` : "Tiada rekod"}</small></div>
        <div class="admin-stat"><span>Keluaran Diterbitkan</span><strong>${d.published_releases}</strong><small>${d.draft_releases} draf / sedia</small></div>
        <div class="admin-stat"><span>Jumlah Muat Turun</span><strong>${d.total_downloads}</strong><small>Hari ini: ${d.downloads_today} · Bulan ini: ${d.downloads_month}</small></div>
        <div class="admin-stat"><span>Penggunaan Storan</span><strong>${formatBytes(d.storage_bytes)}</strong><small>Cloudflare R2</small></div>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.08rem;margin-bottom:0.75rem;">Ringkasan Mengikut Produk</h3>
        <table class="admin-table">
          <thead><tr><th>Produk</th><th>Versi Stabil</th><th>Diterbitkan</th><th>Draf</th><th>Muat Turun</th><th>Storan</th><th>Dasar Akses</th></tr></thead>
          <tbody>
            ${summary.map((p) => `
              <tr>
                <td><strong>${esc(p.name)}</strong><br/><span style="font-size:0.75rem;color:var(--color-text-muted);">${esc(p.full_name || p.id)}</span></td>
                <td>${p.current_stable_version ? `<strong>v${esc(p.current_stable_version)}</strong>` : "<span style='color:var(--color-text-muted);'>Belum diterbitkan</span>"}</td>
                <td>${p.published_releases}</td>
                <td>${p.draft_releases}</td>
                <td>${p.total_downloads}</td>
                <td>${formatBytes(p.storage_bytes)}</td>
                <td><span class="status-pill status-pill--${esc(p.download_policy)}">${esc(p.download_policy)}</span></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.08rem;margin-bottom:0.75rem;">Keluaran Diterbitkan Terkini</h3>
        ${
          d.recent_published && d.recent_published.length
            ? `<table class="admin-table"><thead><tr><th>Produk</th><th>Versi</th><th>Tajuk</th><th>Saluran / OS</th><th>Tarikh</th></tr></thead><tbody>
                ${d.recent_published.map((r) => `<tr>
                  <td><span class="product-tag">${esc(r.product_name || r.product_id)}</span></td>
                  <td><strong>v${esc(r.version)}</strong></td>
                  <td>${esc(r.title)}</td>
                  <td>${esc(r.channel)} · ${esc(r.os)}/${esc(r.arch)}</td>
                  <td>${esc(r.release_date)}</td>
                </tr>`).join("")}
               </tbody></table>`
            : `<p style="color:var(--color-text-muted);">Belum ada keluaran diterbitkan.</p>`
        }
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.08rem;margin-bottom:0.75rem;">Aktiviti Pentadbir Terkini</h3>
        ${
          d.recent_activities && d.recent_activities.length
            ? `<table class="admin-table"><thead><tr><th>Masa</th><th>Pentadbir</th><th>Tindakan</th><th>Butiran</th><th>Status</th></tr></thead><tbody>
                ${d.recent_activities.map((l) => `<tr><td>${esc(l.created_at)}</td><td>${esc(l.admin_username)}</td><td><code>${esc(l.action)}</code></td><td>${esc(l.details)}</td><td>${esc(l.result)}</td></tr>`).join("")}
               </tbody></table>`
            : `<p style="color:var(--color-text-muted);">Tiada aktiviti direkodkan.</p>`
        }
      </div>
    `;

    document.getElementById("overview-product-filter")?.addEventListener("change", (e) => {
      filters.overviewProduct = e.target.value;
      renderOverview();
    });
    document.getElementById("quick-create-btn")?.addEventListener("click", () => {
      document.querySelector('[data-admin-tab="create"]')?.click();
    });
  }

  // =========================================================================
  // 2. SOFTWARE PRODUCTS MANAGEMENT (Register, Edit, Logo, Access Policy, Tokens)
  // =========================================================================
  async function renderProducts() {
    const products = await refreshProductsCache();

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <h2 style="font-size:1.5rem;">Software Products</h2>
          <p style="font-size:0.84rem;color:var(--color-text-muted);">Urus produk rasmi (STiM, STiM Helper &amp; perisian masa hadapan), konfigurasi platform serta dasar akses muat turun.</p>
        </div>
        <button type="button" class="btn btn--mint btn--sm" id="btn-new-product">+ Daftar Produk Baharu</button>
      </div>

      <div class="admin-panel">
        <table class="admin-table">
          <thead><tr><th>Produk</th><th>Versi Stabil</th><th>Platform &amp; Arch</th><th>Dasar Akses</th><th>Keluaran / Muat Turun</th><th>Status</th><th>Tindakan</th></tr></thead>
          <tbody>
            ${products.map((p) => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:0.65rem;">
                    <img src="${esc(p.logo_url.startsWith('/') ? '../..' + p.logo_url : p.logo_url)}" alt="" width="34" height="34" style="border-radius:8px;border:1px solid var(--color-border);object-fit:cover;" />
                    <div>
                      <strong>${esc(p.name)}</strong> <code>(${esc(p.id)})</code><br/>
                      <span style="font-size:0.76rem;color:var(--color-text-muted);">${esc(p.full_name)}</span>
                    </div>
                  </div>
                </td>
                <td>${p.current_stable_version ? `<strong>v${esc(p.current_stable_version)}</strong>` : "—"}</td>
                <td style="font-size:0.78rem;">OS: ${esc(p.supported_os.join(", "))}<br/>Arch: ${esc(p.supported_arch.join(", "))}</td>
                <td>
                  <span class="status-pill status-pill--${esc(p.download_policy)}">${esc(p.download_policy)}</span>
                  ${p.download_policy !== "public" ? `<div style="font-size:0.72rem;color:var(--color-text-muted);margin-top:0.2rem;">${p.active_tokens_count} token aktif</div>` : ""}
                </td>
                <td>${p.published_count} terbit · ${p.download_count} muat turun</td>
                <td><span class="status-pill status-pill--${esc(p.status)}">${esc(p.status)}</span></td>
                <td>
                  <div style="display:flex;flex-wrap:wrap;gap:0.35rem;">
                    <button type="button" class="btn btn--glass btn--sm" data-prod-edit="${esc(p.id)}">Sunting</button>
                    <button type="button" class="btn btn--outline btn--sm" data-prod-tokens="${esc(p.id)}">Token Akses</button>
                    <button type="button" class="btn btn--glass btn--sm" data-prod-toggle="${esc(p.id)}" data-cur-status="${esc(p.status)}">${p.status === "active" ? "Nyahaktif" : "Aktifkan"}</button>
                  </div>
                </td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("btn-new-product")?.addEventListener("click", () => openProductModal(null));
    mainEl.querySelectorAll("[data-prod-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = products.find((x) => x.id === btn.getAttribute("data-prod-edit"));
        if (p) openProductModal(p);
      });
    });
    mainEl.querySelectorAll("[data-prod-tokens]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = products.find((x) => x.id === btn.getAttribute("data-prod-tokens"));
        if (p) openTokensModal(p);
      });
    });
    mainEl.querySelectorAll("[data-prod-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-prod-toggle");
        const cur = btn.getAttribute("data-cur-status");
        const next = cur === "active" ? "archived" : "active";
        showConfirmModal({
          title: `${next === "archived" ? "Nyahaktifkan" : "Aktifkan"} Produk '${id}'?`,
          bodyHtml: next === "archived"
            ? `Produk <strong>${esc(id)}</strong> akan diarkibkan dan tidak lagi terpapar pada halaman awam atau boleh mencipta keluaran baharu. Rekod sedia ada dikekalkan.`
            : `Produk <strong>${esc(id)}</strong> akan diaktifkan semula.`,
          onConfirm: async () => {
            await api(`/api/v1/admin/products/${encodeURIComponent(id)}`, {
              method: "PATCH",
              body: JSON.stringify({ status: next })
            });
            renderProducts();
          }
        });
      });
    });
  }

  function openProductModal(product) {
    const isEdit = Boolean(product);
    const osList = ["windows", "macos", "linux"];
    const archList = ["x64", "arm64", "universal"];
    const chList = ["stable", "beta", "internal"];

    const selOs = product ? product.supported_os : ["windows", "macos"];
    const selArch = product ? product.supported_arch : ["x64", "arm64"];
    const selCh = product ? product.channels : ["stable", "beta", "internal"];

    showConfirmModal({
      title: isEdit ? `Sunting Produk: ${product.name}` : "Daftar Produk Perisian Baharu",
      okLabel: isEdit ? "Simpan Perubahan" : "Daftar Produk",
      bodyHtml: `<p style="font-size:0.82rem;color:var(--color-text-muted);">Konfigurasi ini menentukan pilihan OS, arkitektur, jenis fail dan dasar muat turun secara automatik dalam borang Create Release.</p>`,
      extraHtml: `
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Product ID (slug unik)</label>
            <input type="text" id="pm-id" class="form-control" value="${esc(product?.id || "")}" ${isEdit ? "disabled" : ""} placeholder="cth: stim-analyzer" />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Ringkas</label>
            <input type="text" id="pm-name" class="form-control" value="${esc(product?.name || "")}" placeholder="cth: STiM" />
          </div>
          <div class="form-group">
            <label class="form-label">Nama Penuh</label>
            <input type="text" id="pm-fullname" class="form-control" value="${esc(product?.full_name || "")}" placeholder="cth: School Timetable Manager" />
          </div>
          <div class="form-group">
            <label class="form-label">Dasar Akses Muat Turun</label>
            <select id="pm-policy" class="form-control">
              <option value="public" ${product?.download_policy === "public" ? "selected" : ""}>Awam (Public Download)</option>
              <option value="authenticated" ${product?.download_policy === "authenticated" ? "selected" : ""}>Pelanggan Disahkan (Authenticated)</option>
              <option value="licensed" ${product?.download_policy === "licensed" ? "selected" : ""}>Lesen Sekolah Disahkan (Licensed)</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Penerangan (Bahasa Melayu)</label>
          <textarea id="pm-desc-ms" class="form-control" style="min-height:60px;">${esc(product?.description_ms || "")}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Description (English)</label>
          <textarea id="pm-desc-en" class="form-control" style="min-height:60px;">${esc(product?.description_en || "")}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Sistem Operasi Disokong</label>
          <div class="checkbox-group">
            ${osList.map((o) => `<label class="checkbox-pill"><input type="checkbox" name="pm-os" value="${o}" ${selOs.includes(o) ? "checked" : ""} /> ${o}</label>`).join("")}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Arkitektur CPU Disokong</label>
          <div class="checkbox-group">
            ${archList.map((a) => `<label class="checkbox-pill"><input type="checkbox" name="pm-arch" value="${a}" ${selArch.includes(a) ? "checked" : ""} /> ${a}</label>`).join("")}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Saluran Keluaran</label>
          <div class="checkbox-group">
            ${chList.map((c) => `<label class="checkbox-pill"><input type="checkbox" name="pm-ch" value="${c}" ${selCh.includes(c) ? "checked" : ""} /> ${c}</label>`).join("")}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Nota Pemasangan Produk (BM)</label>
          <textarea id="pm-notes-ms" class="form-control" style="min-height:55px;">${esc(product?.install_notes_ms || "")}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Installation Notes (EN)</label>
          <textarea id="pm-notes-en" class="form-control" style="min-height:55px;">${esc(product?.install_notes_en || "")}</textarea>
        </div>
        ${isEdit ? `
          <div class="form-group">
            <label class="form-label">Muat Naik Logo Produk Baharu (Pilihan — PNG/JPG/WEBP/SVG, maks 2MB)</label>
            <input type="file" id="pm-logo-file" class="form-control" accept=".png,.jpg,.jpeg,.webp,.svg" />
          </div>
        ` : ""}
      `,
      onConfirm: async () => {
        const checked = (name) => Array.from(document.querySelectorAll(`input[name="${name}"]:checked`)).map((el) => el.value);
        const payload = {
          id: document.getElementById("pm-id").value.trim().toLowerCase(),
          name: document.getElementById("pm-name").value.trim(),
          full_name: document.getElementById("pm-fullname").value.trim(),
          download_policy: document.getElementById("pm-policy").value,
          description_ms: document.getElementById("pm-desc-ms").value.trim(),
          description_en: document.getElementById("pm-desc-en").value.trim(),
          supported_os: checked("pm-os"),
          supported_arch: checked("pm-arch"),
          channels: checked("pm-ch"),
          install_notes_ms: document.getElementById("pm-notes-ms").value.trim(),
          install_notes_en: document.getElementById("pm-notes-en").value.trim()
        };

        if (isEdit) {
          await api(`/api/v1/admin/products/${encodeURIComponent(product.id)}`, {
            method: "PATCH",
            body: JSON.stringify(payload)
          });
          const logoFile = document.getElementById("pm-logo-file")?.files?.[0];
          if (logoFile) {
            const fd = new FormData();
            fd.append("file", logoFile);
            await uploadFileWithProgress(`${API_BASE}/api/v1/admin/products/${encodeURIComponent(product.id)}/logo`, fd);
          }
        } else {
          await api("/api/v1/admin/products", {
            method: "POST",
            body: JSON.stringify(payload)
          });
        }
        renderProducts();
      }
    });
  }

  async function openTokensModal(product) {
    const res = await api(`/api/v1/admin/products/${encodeURIComponent(product.id)}/tokens`);
    const tokens = res.tokens || [];
    showConfirmModal({
      title: `Token Akses Muat Turun — ${product.name}`,
      showOk: false,
      bodyHtml: `<p style="font-size:0.84rem;">Dasar semasa: <strong>${esc(policyLabel(product.download_policy))}</strong>. Apabila dasar ialah <em>Licensed</em> atau <em>Authenticated</em>, pelanggan memerlukan token sah ini untuk memuat turun pakej.</p>`,
      extraHtml: `
        <div class="artefact-row-card">
          <strong style="display:block;margin-bottom:0.5rem;font-size:0.86rem;">Jana Token Baharu</strong>
          <div class="admin-form-grid">
            <input type="text" id="tk-label" class="form-control" placeholder="Label (cth: SK Taman Melati · Lesen 2026)" />
            <input type="number" id="tk-max" class="form-control" placeholder="Had muat turun (kosong = tanpa had)" min="1" />
          </div>
          <button type="button" id="tk-create-btn" class="btn btn--mint btn--sm" style="margin-top:0.65rem;">Jana Token Lesen</button>
          <div id="tk-new-output" style="margin-top:0.65rem;"></div>
        </div>
        <div style="max-height:240px;overflow-y:auto;">
          ${tokens.length ? `<table class="admin-table"><thead><tr><th>Label</th><th>Prefix</th><th>Guna</th><th>Status</th><th></th></tr></thead><tbody>
            ${tokens.map((t) => `<tr>
              <td>${esc(t.label)}</td>
              <td><code>${esc(t.token_prefix)}</code></td>
              <td>${t.use_count}${t.max_uses ? ` / ${t.max_uses}` : ""}</td>
              <td>${t.is_active ? "Aktif" : "Dibatalkan"}</td>
              <td>${t.is_active ? `<button type="button" class="btn btn--glass btn--sm" data-revoke-tk="${esc(t.id)}">Batal</button>` : ""}</td>
            </tr>`).join("")}
          </tbody></table>` : `<p style="font-size:0.83rem;color:var(--color-text-muted);">Belum ada token akses dicipta.</p>`}
        </div>
      `
    });

    document.getElementById("tk-create-btn")?.addEventListener("click", async () => {
      const label = document.getElementById("tk-label").value.trim();
      const maxVal = document.getElementById("tk-max").value.trim();
      if (!label) return alert("Sila masukkan label rujukan sekolah/lesen.");
      try {
        const created = await api(`/api/v1/admin/products/${encodeURIComponent(product.id)}/tokens`, {
          method: "POST",
          body: JSON.stringify({ label, max_uses: maxVal ? Number(maxVal) : null })
        });
        document.getElementById("tk-new-output").innerHTML = `
          <div style="padding:0.7rem;border-radius:8px;background:rgba(21,185,138,0.12);border:1px solid rgba(183,240,208,0.35);font-size:0.82rem;">
            <strong>Salin token ini sekarang (hanya dipaparkan sekali):</strong><br/>
            <code style="font-size:0.9rem;color:var(--color-secondary);word-break:break-all;">${esc(created.token)}</code>
          </div>
        `;
        renderProducts();
      } catch (err) {
        alert(err.message);
      }
    });

    document.querySelectorAll("[data-revoke-tk]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await api(`/api/v1/admin/products/${encodeURIComponent(product.id)}/tokens/${encodeURIComponent(btn.getAttribute("data-revoke-tk"))}`, {
          method: "DELETE"
        });
        openTokensModal(product);
        renderProducts();
      });
    });
  }

  // =========================================================================
  // 3. CREATE RELEASE (Shared Multi-Product Dynamic Form + Multi-Platform Packages)
  // =========================================================================
  async function renderCreateRelease() {
    const products = (await refreshProductsCache()).filter((p) => p.status === "active");
    if (!products.length) {
      mainEl.innerHTML = `<div class="admin-panel"><p>Tiada produk aktif. Sila daftar atau aktifkan produk dahulu.</p></div>`;
      return;
    }

    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:0.4rem;">Create Release</h2>
      <p style="font-size:0.84rem;color:var(--color-text-muted);margin-bottom:1.1rem;">Pilih produk perisian — borang akan menyesuaikan pilihan OS, arkitektur, saluran dan dasar akses secara automatik.</p>

      <form id="create-release-form" class="admin-panel">
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label" for="rel-product">Produk Perisian</label>
            <select id="rel-product" class="form-control">
              ${products.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}${p.full_name && p.full_name !== p.name ? ` — ${esc(p.full_name)}` : ""}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-version">Versi (SemVer)</label>
            <input type="text" id="rel-version" class="form-control" placeholder="cth: 2.0.1 atau 1.3.0-beta.1" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-title">Tajuk Keluaran</label>
            <input type="text" id="rel-title" class="form-control" placeholder="cth: Kemas Kini Enjin &amp; Keserasian macOS" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-channel">Saluran</label>
            <select id="rel-channel" class="form-control"></select>
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-os">OS Utama Keluaran</label>
            <select id="rel-os" class="form-control"></select>
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-arch">Arkitektur Utama</label>
            <select id="rel-arch" class="form-control"></select>
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-class">Klasifikasi</label>
            <select id="rel-class" class="form-control">
              <option value="minor">Minor Update</option>
              <option value="major">Major Update</option>
              <option value="patch">Patch Update</option>
              <option value="hotfix">Hotfix</option>
              <option value="security">Security Update</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-min">Versi Minimum Serasi (Pilihan)</label>
            <input type="text" id="rel-min" class="form-control" placeholder="cth: 1.0.0" />
          </div>
          <div class="form-group">
            <label class="form-label" for="rel-date">Tarikh Keluaran</label>
            <input type="date" id="rel-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}" />
          </div>
        </div>

        <div id="product-config-banner" class="admin-panel admin-panel--highlight" style="margin-top:0.5rem;padding:0.9rem 1.1rem;font-size:0.83rem;"></div>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Ringkasan (Bahasa Melayu)</label>
            <textarea id="rel-summary-ms" class="form-control" style="min-height:65px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Summary (English — Optional)</label>
            <textarea id="rel-summary-en" class="form-control" style="min-height:65px;"></textarea>
          </div>
        </div>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Ciri Baharu BM (1 baris = 1 poin)</label>
            <textarea id="rel-features" class="form-control" style="min-height:75px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Penambahbaikan BM (1 baris = 1 poin)</label>
            <textarea id="rel-improvements" class="form-control" style="min-height:75px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Pembaikan Ralat BM (1 baris = 1 poin)</label>
            <textarea id="rel-fixes" class="form-control" style="min-height:75px;"></textarea>
          </div>
        </div>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">New Features EN (Optional)</label>
            <textarea id="rel-features-en" class="form-control" style="min-height:65px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Improvements EN (Optional)</label>
            <textarea id="rel-improvements-en" class="form-control" style="min-height:65px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Bug Fixes EN (Optional)</label>
            <textarea id="rel-fixes-en" class="form-control" style="min-height:65px;"></textarea>
          </div>
        </div>

        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Kemas Kini Keselamatan (1 baris = 1 poin)</label>
            <textarea id="rel-security" class="form-control" style="min-height:60px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Isu Diketahui (1 baris = 1 poin)</label>
            <textarea id="rel-known" class="form-control" style="min-height:60px;"></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Nota Pemasangan / Keserasian</label>
            <textarea id="rel-compat" class="form-control" style="min-height:60px;"></textarea>
          </div>
        </div>

        <div class="form-group" style="margin-top:0.5rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;">
            <label class="form-label" style="margin:0;">Pakej Pemasang Mengikut Platform (Sokong Berbilang OS / Arkitektur)</label>
            <button type="button" id="add-package-row-btn" class="btn btn--glass btn--sm">+ Tambah Pakej Platform Lain</button>
          </div>
          <div id="package-rows-container"></div>
          <div class="upload-progress-bar" id="upload-progress"><div class="upload-progress-bar__fill" id="upload-progress-fill"></div></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;margin-top:0.35rem;flex-wrap:wrap;">
            <div id="upload-status-text" style="font-size:0.78rem;color:var(--color-text-muted);"></div>
            <button type="button" id="cancel-upload-btn" class="btn btn--glass btn--sm" style="display:none;">Batal Muat Naik</button>
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:1rem;">
          <button type="button" id="preview-release-btn" class="btn btn--outline">Pratonton</button>
          <button type="submit" data-mode="draft" class="btn btn--glass">Simpan Draf</button>
          <button type="submit" data-mode="publish" class="btn btn--mint">Muat Naik &amp; Terbit</button>
        </div>
        <div id="create-release-feedback" class="form-feedback" role="status"></div>
      </form>
    `;

    const prodSel = document.getElementById("rel-product");
    const chSel = document.getElementById("rel-channel");
    const osSel = document.getElementById("rel-os");
    const archSel = document.getElementById("rel-arch");
    const minEl = document.getElementById("rel-min");
    const compatEl = document.getElementById("rel-compat");
    const bannerEl = document.getElementById("product-config-banner");
    const pkgContainer = document.getElementById("package-rows-container");
    const cancelUploadBtn = document.getElementById("cancel-upload-btn");

    // Tracks a draft created in this form session if upload fails mid-way so retry resumes cleanly
    let activeDraftContext = null;
    let activeAbortController = null;

    function getSelectedProduct() {
      return products.find((p) => p.id === prodSel.value) || products[0];
    }

    function addPackageRow(presetOs, presetArch) {
      const p = getSelectedProduct();
      const row = document.createElement("div");
      row.className = "artefact-row-card";
      const acceptAttr = (p.allowed_package_types || []).map((ext) => `.${ext}`).join(",");
      row.innerHTML = `
        <div class="admin-form-grid" style="gap:0.65rem;">
          <div>
            <label class="form-label" style="font-size:0.75rem;">OS Pakej</label>
            <select class="form-control pkg-os">
              ${p.supported_os.map((o) => `<option value="${esc(o)}" ${o === presetOs ? "selected" : ""}>${esc(o)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="form-label" style="font-size:0.75rem;">Arkitektur</label>
            <select class="form-control pkg-arch">
              ${p.supported_arch.map((a) => `<option value="${esc(a)}" ${a === presetArch ? "selected" : ""}>${esc(a)}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="form-label" style="font-size:0.75rem;">Label Pakej (Pilihan)</label>
            <input type="text" class="form-control pkg-label" placeholder="cth: Windows 64-bit / macOS Apple Silicon" />
          </div>
          <div>
            <label class="form-label" style="font-size:0.75rem;">Fail Pemasang (Maks 500 MB · Multipart R2)</label>
            <input type="file" class="form-control pkg-file" accept="${esc(acceptAttr)}" />
          </div>
        </div>
        <div class="pkg-file-meta" style="font-size:0.76rem;color:var(--color-text-muted);margin-top:0.45rem;display:none;"></div>
        <div style="text-align:right;margin-top:0.45rem;">
          <button type="button" class="btn btn--glass btn--sm pkg-remove-btn">Buang Baris</button>
        </div>
      `;
      const fileInp = row.querySelector(".pkg-file");
      const metaEl = row.querySelector(".pkg-file-meta");
      fileInp.addEventListener("change", async () => {
        const f = fileInp.files?.[0];
        row.dataset.sha256 = "";
        if (!f) {
          metaEl.style.display = "none";
          metaEl.innerHTML = "";
          return;
        }
        const modeLabel = f.size > MULTIPART_THRESHOLD_BYTES ? "Cloudflare R2 Multipart (8 MB/bahagian)" : "Muat Naik Terus";
        const sizeWarn = f.size > DEFAULT_MAX_UPLOAD_BYTES ? `<span style="color:#FCA5A5;"> · MELEBIHI HAD 500 MB!</span>` : "";
        metaEl.style.display = "block";
        metaEl.innerHTML = `<strong>${esc(f.name)}</strong> · ${formatBytes(f.size)} · <span>${modeLabel}</span>${sizeWarn}<br/><span class="pkg-sha-preview">Menghitung SHA-256 tempatan...</span>`;
        try {
          const sha = await computeFileSha256(f);
          if (fileInp.files?.[0] !== f) return;
          if (sha) {
            row.dataset.sha256 = sha;
            metaEl.querySelector(".pkg-sha-preview").innerHTML = `SHA-256: <code style="color:var(--color-secondary);word-break:break-all;">${esc(sha)}</code>`;
          } else {
            metaEl.querySelector(".pkg-sha-preview").textContent = "SHA-256 akan dihitung secara strim di Cloudflare R2 selepas muat naik.";
          }
        } catch (_) {
          metaEl.querySelector(".pkg-sha-preview").textContent = "SHA-256 akan disahkan di pelayan R2.";
        }
      });
      row.querySelector(".pkg-remove-btn").addEventListener("click", () => {
        if (pkgContainer.children.length > 1) row.remove();
      });
      pkgContainer.appendChild(row);
    }

    function syncProductConfig() {
      const p = getSelectedProduct();
      chSel.innerHTML = p.channels.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
      osSel.innerHTML = p.supported_os.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
      archSel.innerHTML = p.supported_arch.map((a) => `<option value="${esc(a)}">${esc(a)}</option>`).join("");
      if (!minEl.value && p.min_compatible_default) minEl.value = p.min_compatible_default;
      compatEl.value = p.install_notes_ms || "";

      bannerEl.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0.75rem;align-items:center;">
          <div>
            <strong>${esc(p.name)}</strong> (${esc(p.full_name)}) · Versi Stabil Semasa: <strong>${p.current_stable_version ? `v${esc(p.current_stable_version)}` : "Belum diterbitkan"}</strong><br/>
            <span style="color:var(--color-text-muted);">Format dibenarkan: ${esc(p.allowed_package_types.map((t) => "." + t).join(", "))}</span>
          </div>
          <span class="status-pill status-pill--${esc(p.download_policy)}">Dasar: ${esc(policyLabel(p.download_policy))}</span>
        </div>
      `;

      pkgContainer.innerHTML = "";
      addPackageRow(p.supported_os[0] || "windows", p.supported_arch[0] || "x64");
    }

    prodSel.addEventListener("change", syncProductConfig);
    document.getElementById("add-package-row-btn").addEventListener("click", () => {
      const p = getSelectedProduct();
      addPackageRow(p.supported_os[1] || p.supported_os[0], p.supported_arch[0]);
    });
    syncProductConfig();

    const lines = (id) =>
      (document.getElementById(id)?.value || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

    document.getElementById("preview-release-btn").addEventListener("click", () => {
      const p = getSelectedProduct();
      const ver = document.getElementById("rel-version").value.trim() || "0.0.0";
      const title = document.getElementById("rel-title").value.trim() || "(Tiada tajuk)";
      const rows = Array.from(pkgContainer.querySelectorAll(".artefact-row-card"));
      const pkgList = rows
        .map((r) => {
          const f = r.querySelector(".pkg-file").files[0];
          return f ? `${r.querySelector(".pkg-os").value}/${r.querySelector(".pkg-arch").value}: ${f.name} (${formatBytes(f.size)})` : null;
        })
        .filter(Boolean);

      showConfirmModal({
        title: `Pratonton Keluaran — ${p.name} v${ver}`,
        showOk: false,
        bodyHtml: `
          <p><strong>${esc(title)}</strong> (${esc(chSel.value)} · ${esc(document.getElementById("rel-date").value)})</p>
          <p style="margin-top:0.4rem;">${esc(document.getElementById("rel-summary-ms").value.trim() || "Tiada ringkasan.")}</p>
          <p style="margin-top:0.65rem;font-size:0.82rem;"><strong>Pakej dipilih (${pkgList.length}):</strong><br/>${pkgList.length ? pkgList.map(esc).join("<br/>") : "Tiada fail dipilih"}</p>
        `
      });
    });

    const form = document.getElementById("create-release-form");
    let submitMode = "draft";
    form.querySelectorAll('button[type="submit"]').forEach((b) => {
      b.addEventListener("click", () => { submitMode = b.getAttribute("data-mode"); });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("create-release-feedback");
      const statusText = document.getElementById("upload-status-text");
      fb.classList.remove("is-visible", "form-feedback--error", "form-feedback--success");

      const p = getSelectedProduct();
      const versionStr = document.getElementById("rel-version").value.trim();
      const pkgRows = Array.from(pkgContainer.querySelectorAll(".artefact-row-card"))
        .map((r) => ({
          os: r.querySelector(".pkg-os").value,
          arch: r.querySelector(".pkg-arch").value,
          label: r.querySelector(".pkg-label").value.trim(),
          sha256: r.dataset.sha256 || null,
          file: r.querySelector(".pkg-file").files[0] || null
        }))
        .filter((x) => x.file);

      if (submitMode === "publish" && pkgRows.length === 0 && !activeDraftContext) {
        fb.textContent = "Sila pilih sekurang-kurangnya satu fail pemasang sebelum menerbitkan keluaran.";
        fb.classList.add("is-visible", "form-feedback--error");
        return;
      }

      const submitButtons = Array.from(form.querySelectorAll('button[type="submit"]'));

      const executeCreate = async () => {
        activeAbortController = new AbortController();
        submitButtons.forEach((b) => { b.disabled = true; });
        if (cancelUploadBtn) {
          cancelUploadBtn.style.display = pkgRows.length ? "inline-flex" : "none";
          cancelUploadBtn.onclick = () => activeAbortController?.abort();
        }
        try {
          const draftKey = `${p.id}|${versionStr}|${osSel.value}|${archSel.value}|${chSel.value}`;
          let created = null;
          if (activeDraftContext && activeDraftContext.key === draftKey) {
            created = { id: activeDraftContext.id, version: versionStr };
          } else {
            created = await api("/api/v1/admin/releases", {
              method: "POST",
              body: JSON.stringify({
                product_id: p.id,
                version: versionStr,
                title: document.getElementById("rel-title").value.trim(),
                channel: chSel.value,
                os: osSel.value,
                arch: archSel.value,
                classification: document.getElementById("rel-class").value,
                min_compatible_version: minEl.value.trim() || null,
                release_date: document.getElementById("rel-date").value,
                summary_ms: document.getElementById("rel-summary-ms").value.trim(),
                summary_en: document.getElementById("rel-summary-en").value.trim(),
                new_features: lines("rel-features"),
                new_features_en: lines("rel-features-en"),
                improvements: lines("rel-improvements"),
                improvements_en: lines("rel-improvements-en"),
                bug_fixes: lines("rel-fixes"),
                bug_fixes_en: lines("rel-fixes-en"),
                security_updates: lines("rel-security"),
                known_issues: lines("rel-known"),
                compatibility_notes: compatEl.value.trim()
              })
            });
            activeDraftContext = { key: draftKey, id: created.id };
          }

          const uploadedArtefacts = [];
          if (pkgRows.length) {
            const progWrap = document.getElementById("upload-progress");
            const progFill = document.getElementById("upload-progress-fill");
            progWrap.style.display = "block";
            for (let i = 0; i < pkgRows.length; i++) {
              const item = pkgRows[i];
              const upRes = await uploadPackageSmart({
                releaseId: created.id,
                productId: p.id,
                os: item.os,
                arch: item.arch,
                label: item.label,
                file: item.file,
                replace: true,
                expectedSha256: item.sha256,
                signal: activeAbortController.signal,
                onStatus: (msg) => {
                  statusText.textContent = `[Pakej ${i + 1}/${pkgRows.length}] ${msg}`;
                },
                onProgress: (pct) => {
                  progFill.style.width = `${pct}%`;
                }
              });
              if (upRes?.artefact) uploadedArtefacts.push(upRes.artefact);
            }
            const shaSummary = uploadedArtefacts
              .map((a) => `${a.filename} (SHA-256: ${a.sha256.slice(0, 16)}...)`)
              .join(", ");
            statusText.textContent = `${pkgRows.length} pakej selesai dimuat naik & disahkan di R2: ${shaSummary}`;
          }

          if (submitMode === "publish") {
            await api(`/api/v1/admin/releases/${created.id}/status`, {
              method: "POST",
              body: JSON.stringify({ action: "publish", product_id: p.id })
            });
            fb.innerHTML = `<strong>Berjaya Diterbitkan!</strong> ${esc(p.name)} v${esc(created.version)} telah dimuat naik (${pkgRows.length} pakej disahkan SHA-256 di Cloudflare R2) dan tersedia di Pusat Kemas Kini &amp; Update API.`;
          } else {
            fb.innerHTML = `<strong>Draf Disimpan!</strong> ${esc(p.name)} v${esc(created.version)} sedia disemak atau diganti failnya di Release Management.`;
          }
          activeDraftContext = null;
          fb.classList.add("is-visible", "form-feedback--success");
          await refreshProductsCache();
        } catch (err) {
          fb.textContent = err.message + (activeDraftContext ? " (Draf dikekalkan — anda boleh terus cuba muat naik semula tanpa ralat duplikat.)" : "");
          fb.classList.add("is-visible", "form-feedback--error");
        } finally {
          activeAbortController = null;
          submitButtons.forEach((b) => { b.disabled = false; });
          if (cancelUploadBtn) cancelUploadBtn.style.display = "none";
        }
      };

      if (submitMode === "publish") {
        showConfirmModal({
          title: `Terbitkan ${p.name} v${document.getElementById("rel-version").value.trim()}?`,
          bodyHtml: `Keluaran ini akan diterbitkan untuk produk <strong>${esc(p.name)}</strong> (${esc(chSel.value)}) dengan ${pkgRows.length} pakej. Dasar akses produk: <strong>${esc(policyLabel(p.download_policy))}</strong>.`,
          onConfirm: executeCreate
        });
      } else {
        await executeCreate();
      }
    });
  }

  // =========================================================================
  // 4. RELEASE MANAGEMENT (Product Filter, Multi-Artefact Upload, Lifecycle & Rollback)
  // =========================================================================
  async function renderReleases() {
    const params = new URLSearchParams();
    if (filters.releaseProduct) params.set("product_id", filters.releaseProduct);
    if (filters.releaseStatus) params.set("status", filters.releaseStatus);
    if (filters.releaseChannel) params.set("channel", filters.releaseChannel);
    if (filters.releaseSearch) params.set("q", filters.releaseSearch);

    const d = await api(`/api/v1/admin/releases?${params.toString()}`);
    const releases = d.releases || [];

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <h2 style="font-size:1.5rem;">Release Management</h2>
        <button type="button" class="btn btn--mint btn--sm" id="rel-goto-create">+ Cipta Keluaran</button>
      </div>

      <div class="admin-filter-row">
        <select id="rf-product" class="form-control">${productFilterOptions(filters.releaseProduct)}</select>
        <select id="rf-status" class="form-control">
          <option value="">Semua Status</option>
          ${["published", "draft", "ready", "archived", "withdrawn"].map((s) => `<option value="${s}" ${filters.releaseStatus === s ? "selected" : ""}>${s}</option>`).join("")}
        </select>
        <select id="rf-channel" class="form-control">
          <option value="">Semua Saluran</option>
          ${["stable", "beta", "internal"].map((c) => `<option value="${c}" ${filters.releaseChannel === c ? "selected" : ""}>${c}</option>`).join("")}
        </select>
        <input type="search" id="rf-search" class="form-control" placeholder="Cari versi / tajuk..." value="${esc(filters.releaseSearch)}" />
      </div>

      <div class="admin-panel">
        ${
          releases.length === 0
            ? `<p style="color:var(--color-text-muted);">Tiada keluaran ditemui bagi penapis dipilih.</p>`
            : `<table class="admin-table">
                <thead><tr><th>Produk</th><th>Versi &amp; Tajuk</th><th>Saluran</th><th>Pakej Platform</th><th>Muat Turun</th><th>Status</th><th>Tindakan</th></tr></thead>
                <tbody>
                  ${releases.map((r) => `
                    <tr>
                      <td><span class="product-tag">${esc(r.product_name || r.product_id)}</span></td>
                      <td>
                        <strong>v${esc(r.version)}</strong> ${r.is_recommended ? `<span style="color:var(--color-secondary);font-size:0.72rem;">★ Disyorkan</span>` : ""}<br/>
                        <span style="font-size:0.78rem;color:var(--color-text-muted);">${esc(r.title)} · ${esc(r.release_date)}</span>
                      </td>
                      <td>${esc(r.channel)}<br/><span style="font-size:0.74rem;color:var(--color-text-muted);">${esc(r.os)}/${esc(r.arch)}</span></td>
                      <td style="font-size:0.78rem;">
                        ${
                          r.artefacts && r.artefacts.length
                            ? r.artefacts.map((a) => `
                                <div style="margin-bottom:0.35rem;">
                                  <strong>${esc(a.os)}/${esc(a.arch)}</strong>: ${esc(a.filename)} (${formatBytes(a.file_size)})
                                  ${a.sha256 ? `<br/><code style="font-size:0.68rem;color:var(--color-text-muted);" title="${esc(a.sha256)}">SHA-256: ${esc(a.sha256.slice(0, 16))}…</code>` : ""}
                                  ${(r.status === "draft" || r.status === "ready") ? `<button type="button" class="btn btn--glass btn--sm" style="margin-left:0.35rem;padding:0.15rem 0.45rem;font-size:0.7rem;" data-rel-action="replace-pkg" data-id="${esc(r.id)}" data-pkg-os="${esc(a.os)}" data-pkg-arch="${esc(a.arch)}">Ganti Fail</button>` : ""}
                                </div>`).join("")
                            : `<span style="color:#FCD34D;">Tiada fail</span>`
                        }
                      </td>
                      <td>${r.download_count}</td>
                      <td><span class="status-pill status-pill--${esc(r.status)}">${esc(r.status)}</span></td>
                      <td>
                        <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">
                          <button type="button" class="btn btn--glass btn--sm" data-rel-action="edit" data-id="${esc(r.id)}">Sunting</button>
                          <button type="button" class="btn btn--glass btn--sm" data-rel-action="add-pkg" data-id="${esc(r.id)}">+ Pakej</button>
                          ${r.status === "draft" || r.status === "ready" ? `<button type="button" class="btn btn--mint btn--sm" data-rel-action="publish" data-id="${esc(r.id)}">Terbit</button>` : ""}
                          ${r.status === "published" ? `<button type="button" class="btn btn--outline btn--sm" data-rel-action="rollback" data-id="${esc(r.id)}">Rollback</button>` : ""}
                          ${r.status === "published" ? `<button type="button" class="btn btn--glass btn--sm" data-rel-action="unpublish" data-id="${esc(r.id)}">Nyah-Terbit</button>` : ""}
                          ${r.status === "published" ? `<button type="button" class="btn btn--glass btn--sm" data-rel-action="archive" data-id="${esc(r.id)}">Arkib</button>` : ""}
                          ${r.status === "published" ? `<button type="button" class="btn btn--glass btn--sm" data-rel-action="withdraw" data-id="${esc(r.id)}">Tarik Balik</button>` : ""}
                          ${r.status === "withdrawn" || r.status === "archived" ? `<button type="button" class="btn btn--mint btn--sm" data-rel-action="restore" data-id="${esc(r.id)}">Pulih</button>` : ""}
                          ${r.status === "draft" || r.status === "ready" ? `<button type="button" class="btn btn--glass btn--sm" data-rel-action="delete" data-id="${esc(r.id)}">Padam</button>` : ""}
                        </div>
                      </td>
                    </tr>`).join("")}
                </tbody>
              </table>`
        }
      </div>
    `;

    document.getElementById("rel-goto-create")?.addEventListener("click", () => {
      document.querySelector('[data-admin-tab="create"]')?.click();
    });
    document.getElementById("rf-product")?.addEventListener("change", (e) => { filters.releaseProduct = e.target.value; renderReleases(); });
    document.getElementById("rf-status")?.addEventListener("change", (e) => { filters.releaseStatus = e.target.value; renderReleases(); });
    document.getElementById("rf-channel")?.addEventListener("change", (e) => { filters.releaseChannel = e.target.value; renderReleases(); });
    document.getElementById("rf-search")?.addEventListener("change", (e) => { filters.releaseSearch = e.target.value.trim(); renderReleases(); });

    mainEl.querySelectorAll("[data-rel-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.getAttribute("data-rel-action");
        const rel = releases.find((x) => x.id === btn.getAttribute("data-id"));
        if (!rel) return;

        if (action === "edit") return openEditReleaseModal(rel, renderReleases);
        if (action === "add-pkg") return openAddPackageModal(rel, renderReleases, { replace: false });
        if (action === "replace-pkg") {
          return openAddPackageModal(rel, renderReleases, {
            replace: true,
            presetOs: btn.getAttribute("data-pkg-os") || rel.os,
            presetArch: btn.getAttribute("data-pkg-arch") || rel.arch
          });
        }

        if (action === "publish" || action === "unpublish" || action === "archive" || action === "restore") {
          const labels = {
            publish: "Terbitkan",
            unpublish: "Nyah-Terbit (Kembali ke Draf)",
            archive: "Arkibkan",
            restore: "Pulihkan sebagai Disyorkan"
          };
          showConfirmModal({
            title: `${labels[action]} ${rel.product_name} v${rel.version}?`,
            bodyHtml: action === "unpublish"
              ? `Keluaran <strong>${esc(rel.product_name)} v${esc(rel.version)}</strong> akan disembunyikan daripada portal awam &amp; Update API (kembali ke status draf). Fail pemasang di R2 kekal selamat dan tidak dipadam.`
              : `Tindakan ini hanya menjejaskan produk <strong>${esc(rel.product_name)}</strong> (${esc(rel.os)}/${esc(rel.arch)}/${esc(rel.channel)}).`,
            onConfirm: async () => {
              await api(`/api/v1/admin/releases/${rel.id}/status`, {
                method: "POST",
                body: JSON.stringify({ action, product_id: rel.product_id })
              });
              renderReleases();
            }
          });
        } else if (action === "withdraw") {
          showConfirmModal({
            title: `Tarik Balik ${rel.product_name} v${rel.version}?`,
            bodyHtml: `Keluaran <strong>${esc(rel.product_name)} v${esc(rel.version)}</strong> akan dikeluarkan daripada pengedaran rasmi tanpa menjejaskan produk lain.`,
            extraHtml: `<input type="text" id="wd-reason" class="form-control" placeholder="Sebab penarikan balik" />`,
            onConfirm: async () => {
              const reason = document.getElementById("wd-reason").value.trim() || "Ditarik balik oleh pentadbir";
              await api(`/api/v1/admin/releases/${rel.id}/status`, {
                method: "POST",
                body: JSON.stringify({ action: "withdraw", product_id: rel.product_id, reason })
              });
              renderReleases();
            }
          });
        } else if (action === "rollback") {
          const candidates = releases.filter(
            (c) =>
              c.id !== rel.id &&
              c.product_id === rel.product_id &&
              c.os === rel.os &&
              c.arch === rel.arch &&
              c.channel === rel.channel &&
              (c.status === "published" || c.status === "archived")
          );
          showConfirmModal({
            title: `Rollback ${rel.product_name} v${rel.version}?`,
            bodyHtml: `
              <p><strong>Produk:</strong> ${esc(rel.product_name)} (<code>${esc(rel.product_id)}</code>)<br/>
              <strong>Platform / Saluran:</strong> ${esc(rel.os)}/${esc(rel.arch)} · ${esc(rel.channel)}</p>
              <p style="margin-top:0.5rem;font-size:0.82rem;color:var(--color-text-muted);">Nota: Rollback di laman web hanya menukar versi disyorkan di Pusat Kemas Kini dan Update API bagi produk ini sahaja. Ia tidak menukar perisian yang sudah dipasang di komputer pengguna.</p>
            `,
            extraHtml: `
              <div class="form-group">
                <label class="form-label">Versi Pemulihan (Produk Sama Sahaja)</label>
                <select id="rb-target" class="form-control">
                  <option value="">Automatik (versi terdahulu tertinggi)</option>
                  ${candidates.map((c) => `<option value="${esc(c.id)}">v${esc(c.version)} — ${esc(c.title)} (${esc(c.status)})</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Sebab Rollback</label>
                <input type="text" id="rollback-reason" class="form-control" placeholder="cth: Isu kestabilan atau pepijat kritikal" />
              </div>
            `,
            onConfirm: async () => {
              const reason = document.getElementById("rollback-reason").value.trim() || "Ditarik balik oleh pentadbir";
              const restoreId = document.getElementById("rb-target").value || undefined;
              await api(`/api/v1/admin/releases/${rel.id}/rollback`, {
                method: "POST",
                body: JSON.stringify({ product_id: rel.product_id, reason, restore_release_id: restoreId })
              });
              renderReleases();
            }
          });
        } else if (action === "delete") {
          showConfirmModal({
            title: `Padam Draf ${rel.product_name} v${rel.version}?`,
            bodyHtml: `Draf ini dan semua fail pakejnya akan dipadam secara kekal.`,
            onConfirm: async () => {
              await api(`/api/v1/admin/releases/${rel.id}?product_id=${encodeURIComponent(rel.product_id)}`, { method: "DELETE" });
              renderReleases();
            }
          });
        }
      });
    });
  }

  function openAddPackageModal(rel, onDone, opts = {}) {
    const isReplace = Boolean(opts.replace);
    const prod = cachedProducts.find((p) => p.id === rel.product_id) || { supported_os: ["windows", "macos"], supported_arch: ["x64", "arm64", "universal"], allowed_package_types: ["exe", "msi", "dmg", "pkg", "zip"] };
    const selOs = opts.presetOs || rel.os || prod.supported_os[0];
    const selArch = opts.presetArch || rel.arch || prod.supported_arch[0];
    showConfirmModal({
      title: isReplace
        ? `Ganti Fail Draf — ${rel.product_name} v${rel.version} (${selOs}/${selArch})`
        : `Tambah Pakej Platform — ${rel.product_name} v${rel.version}`,
      okLabel: isReplace ? "Muat Naik & Ganti Fail" : "Muat Naik Pakej",
      bodyHtml: isReplace
        ? `<p style="font-size:0.84rem;">Fail lama bagi draf <strong>v${esc(rel.version)}</strong> (${esc(selOs)}/${esc(selArch)}) akan digantikan dengan fail baharu melalui muat naik R2 Multipart berserta pengesahan SHA-256.</p>`
        : `<p style="font-size:0.84rem;">Muat naik pemasang khusus platform (cth: Windows x64 atau macOS Apple Silicon) di bawah versi <strong>v${esc(rel.version)}</strong>. Fail &gt; 8 MB akan distrim secara automatik melalui Cloudflare R2 Multipart.</p>`,
      extraHtml: `
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">OS</label>
            <select id="ap-os" class="form-control" ${isReplace ? "disabled" : ""}>${prod.supported_os.map((o) => `<option value="${esc(o)}" ${o === selOs ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>
          </div>
          <div class="form-group">
            <label class="form-label">Arkitektur CPU</label>
            <select id="ap-arch" class="form-control" ${isReplace ? "disabled" : ""}>${prod.supported_arch.map((a) => `<option value="${esc(a)}" ${a === selArch ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Label Pakej (cth: Windows 64-bit / macOS Apple Silicon)</label>
          <input type="text" id="ap-label" class="form-control" />
        </div>
        <div class="form-group">
          <label class="form-label">Fail Pemasang (Maks 500 MB)</label>
          <input type="file" id="ap-file" class="form-control" accept="${esc(prod.allowed_package_types.map((t) => "." + t).join(","))}" />
        </div>
        <div class="upload-progress-bar" id="ap-progress"><div class="upload-progress-bar__fill" id="ap-progress-fill"></div></div>
        <div id="ap-status-text" style="font-size:0.78rem;color:var(--color-text-muted);margin-top:0.35rem;"></div>
      `,
      onConfirm: async () => {
        const file = document.getElementById("ap-file").files[0];
        if (!file) throw new Error("Sila pilih fail pemasang dahulu.");
        const progWrap = document.getElementById("ap-progress");
        const progFill = document.getElementById("ap-progress-fill");
        const statusEl = document.getElementById("ap-status-text");
        if (progWrap) progWrap.style.display = "block";
        await uploadPackageSmart({
          releaseId: rel.id,
          productId: rel.product_id,
          os: document.getElementById("ap-os").value,
          arch: document.getElementById("ap-arch").value,
          label: document.getElementById("ap-label").value.trim(),
          file,
          replace: isReplace,
          onStatus: (msg) => { if (statusEl) statusEl.textContent = msg; },
          onProgress: (pct) => { if (progFill) progFill.style.width = `${pct}%`; }
        });
        onDone();
      }
    });
  }

  function openEditReleaseModal(rel, onDone) {
    const joinLines = (arr) => (Array.isArray(arr) ? arr.join("\n") : "");
    const splitLines = (id) => document.getElementById(id).value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    showConfirmModal({
      title: `Sunting Metadata & Changelog — ${rel.product_name} v${rel.version}`,
      okLabel: "Simpan Kemas Kini",
      bodyHtml: `<p style="font-size:0.82rem;color:var(--color-text-muted);">Suntingan metadata/changelog tidak akan menggantikan fail pemasang yang telah diterbitkan.</p>`,
      extraHtml: `
        <div class="form-group"><label class="form-label">Tajuk Keluaran</label><input type="text" id="er-title" class="form-control" value="${esc(rel.title)}" /></div>
        <div class="admin-form-grid">
          <div class="form-group"><label class="form-label">Ringkasan (BM)</label><textarea id="er-sum-ms" class="form-control" style="min-height:60px;">${esc(rel.summary_ms || "")}</textarea></div>
          <div class="form-group"><label class="form-label">Summary (EN)</label><textarea id="er-sum-en" class="form-control" style="min-height:60px;">${esc(rel.summary_en || "")}</textarea></div>
        </div>
        <div class="admin-form-grid">
          <div class="form-group"><label class="form-label">Ciri Baharu (BM)</label><textarea id="er-feat" class="form-control" style="min-height:65px;">${esc(joinLines(rel.new_features))}</textarea></div>
          <div class="form-group"><label class="form-label">New Features (EN)</label><textarea id="er-feat-en" class="form-control" style="min-height:65px;">${esc(joinLines(rel.new_features_en))}</textarea></div>
        </div>
        <div class="admin-form-grid">
          <div class="form-group"><label class="form-label">Penambahbaikan (BM)</label><textarea id="er-imp" class="form-control" style="min-height:65px;">${esc(joinLines(rel.improvements))}</textarea></div>
          <div class="form-group"><label class="form-label">Improvements (EN)</label><textarea id="er-imp-en" class="form-control" style="min-height:65px;">${esc(joinLines(rel.improvements_en))}</textarea></div>
        </div>
        <div class="admin-form-grid">
          <div class="form-group"><label class="form-label">Pembaikan Ralat (BM)</label><textarea id="er-fix" class="form-control" style="min-height:65px;">${esc(joinLines(rel.bug_fixes))}</textarea></div>
          <div class="form-group"><label class="form-label">Bug Fixes (EN)</label><textarea id="er-fix-en" class="form-control" style="min-height:65px;">${esc(joinLines(rel.bug_fixes_en))}</textarea></div>
        </div>
      `,
      onConfirm: async () => {
        await api(`/api/v1/admin/releases/${rel.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            product_id: rel.product_id,
            title: document.getElementById("er-title").value.trim(),
            summary_ms: document.getElementById("er-sum-ms").value.trim(),
            summary_en: document.getElementById("er-sum-en").value.trim(),
            new_features: splitLines("er-feat"),
            new_features_en: splitLines("er-feat-en"),
            improvements: splitLines("er-imp"),
            improvements_en: splitLines("er-imp-en"),
            bug_fixes: splitLines("er-fix"),
            bug_fixes_en: splitLines("er-fix-en")
          })
        });
        onDone();
      }
    });
  }

  // =========================================================================
  // 5. INDEPENDENT CHANGELOG MANAGEMENT
  // =========================================================================
  async function renderChangelog() {
    const qs = filters.changelogProduct ? `?product_id=${encodeURIComponent(filters.changelogProduct)}` : "";
    const d = await api(`/api/v1/admin/releases${qs}`);
    const releases = d.releases || [];

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <h2 style="font-size:1.5rem;">Changelog Management</h2>
        <select id="ch-product-filter" class="form-control" style="width:auto;min-width:190px;">${productFilterOptions(filters.changelogProduct)}</select>
      </div>
      ${
        releases.length === 0
          ? `<div class="admin-panel"><p style="color:var(--color-text-muted);">Belum ada nota keluaran bagi produk ini.</p></div>`
          : releases.map((r) => `
              <div class="admin-panel">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.6rem;margin-bottom:0.65rem;">
                  <div>
                    <span class="product-tag">${esc(r.product_name || r.product_id)}</span>
                    <strong style="margin-left:0.5rem;font-size:1.05rem;">v${esc(r.version)} — ${esc(r.title)}</strong>
                  </div>
                  <div style="display:flex;gap:0.45rem;align-items:center;">
                    <span class="status-pill status-pill--${esc(r.status)}">${esc(r.status)}</span>
                    <button type="button" class="btn btn--glass btn--sm" data-ch-edit="${esc(r.id)}">Sunting Changelog</button>
                  </div>
                </div>
                <p style="font-size:0.86rem;color:var(--color-text-secondary);"><strong>BM:</strong> ${esc(r.summary_ms || "—")}</p>
                <p style="font-size:0.84rem;color:var(--color-text-muted);margin-top:0.25rem;"><strong>EN:</strong> ${esc(r.summary_en || "(Fallback ke BM)")}</p>
              </div>
            `).join("")
      }
    `;

    document.getElementById("ch-product-filter")?.addEventListener("change", (e) => {
      filters.changelogProduct = e.target.value;
      renderChangelog();
    });
    mainEl.querySelectorAll("[data-ch-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rel = releases.find((x) => x.id === btn.getAttribute("data-ch-edit"));
        if (rel) openEditReleaseModal(rel, renderChangelog);
      });
    });
  }

  // =========================================================================
  // 6. PRODUCT-SPECIFIC & COMBINED DOWNLOAD ANALYTICS
  // =========================================================================
  async function renderAnalytics() {
    const qs = new URLSearchParams({ days: filters.analyticsDays });
    if (filters.analyticsProduct) qs.set("product_id", filters.analyticsProduct);
    const d = await api(`/api/v1/admin/analytics?${qs.toString()}`);

    const maxProd = Math.max(1, ...(d.by_product || []).map((p) => Number(p.total_requests || 0)));

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <h2 style="font-size:1.5rem;">Download Analytics</h2>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center;">
          <select id="an-product" class="form-control" style="width:auto;min-width:170px;">${productFilterOptions(filters.analyticsProduct)}</select>
          <select id="an-days" class="form-control" style="width:auto;">
            ${["7", "30", "90", "365"].map((day) => `<option value="${day}" ${filters.analyticsDays === day ? "selected" : ""}>${day} Hari</option>`).join("")}
          </select>
          <a href="${API_BASE}/api/v1/admin/analytics/export.csv${filters.analyticsProduct ? `?product_id=${encodeURIComponent(filters.analyticsProduct)}` : ""}" class="btn btn--glass btn--sm">Eksport CSV</a>
        </div>
      </div>

      <div class="admin-stats">
        <div class="admin-stat"><span>Permintaan Muat Turun</span><strong>${d.initiated_downloads}</strong><small>Initiated requests</small></div>
        <div class="admin-stat"><span>Muat Turun Selesai</span><strong>${d.completed_downloads}</strong><small>Stream completed</small></div>
        <div class="admin-stat"><span>Muat Turun Gagal</span><strong>${d.failed_downloads}</strong><small>Missing / interrupted</small></div>
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.05rem;margin-bottom:0.75rem;">Perbandingan Produk (${esc(d.days)} Hari)</h3>
        ${
          d.by_product && d.by_product.length
            ? d.by_product.map((p) => {
                const pct = Math.round((Number(p.total_requests || 0) / maxProd) * 100);
                return `
                  <div style="margin-bottom:0.85rem;">
                    <div style="display:flex;justify-content:space-between;font-size:0.86rem;">
                      <strong>${esc(p.product_name || p.product_id)}</strong>
                      <span>${p.total_requests} permintaan · ${p.completed_count} selesai</span>
                    </div>
                    <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
                  </div>`;
              }).join("")
            : `<p style="color:var(--color-text-muted);">Belum ada data muat turun.</p>`
        }
      </div>

      <div class="admin-panel">
        <h3 style="font-size:1.05rem;margin-bottom:0.75rem;">Pecahan Mengikut Versi &amp; Platform</h3>
        ${
          d.by_version && d.by_version.length
            ? `<table class="admin-table"><thead><tr><th>Produk</th><th>Versi</th><th>Saluran</th><th>OS / Arch</th><th>Jumlah</th></tr></thead><tbody>
                ${d.by_version.map((v) => `<tr><td><span class="product-tag">${esc(v.product_id)}</span></td><td>v${esc(v.version)}</td><td>${esc(v.channel)}</td><td>${esc(v.os)}/${esc(v.arch)}</td><td>${v.count}</td></tr>`).join("")}
               </tbody></table>`
            : `<p style="color:var(--color-text-muted);">Belum ada data muat turun bagi tempoh dipilih.</p>`
        }
      </div>
    `;

    document.getElementById("an-product")?.addEventListener("change", (e) => { filters.analyticsProduct = e.target.value; renderAnalytics(); });
    document.getElementById("an-days")?.addEventListener("change", (e) => { filters.analyticsDays = e.target.value; renderAnalytics(); });
  }

  // =========================================================================
  // 7. STORAGE MANAGEMENT (Per-Product Breakdown + Live Cloudflare R2 Health)
  // =========================================================================
  async function renderStorage() {
    const qs = filters.storageProduct ? `?product_id=${encodeURIComponent(filters.storageProduct)}` : "";
    const d = await api(`/api/v1/admin/storage${qs}`);
    const r2 = d.r2_health || {};
    const orphans = d.orphans || [];

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <h2 style="font-size:1.5rem;">Storage Management</h2>
          <p style="font-size:0.84rem;color:var(--color-text-muted);">Pengesahan sambungan langsung Cloudflare R2, had muat naik Multipart dan integriti fail keluaran.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center;">
          <select id="st-product" class="form-control" style="width:auto;min-width:180px;">${productFilterOptions(filters.storageProduct)}</select>
          <button type="button" id="st-test-r2-btn" class="btn btn--mint btn--sm">Uji Sambungan R2</button>
          <button type="button" id="st-refresh-btn" class="btn btn--glass btn--sm">Muat Semula</button>
        </div>
      </div>

      <div class="admin-panel admin-panel--highlight">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;">
          <div>
            <strong style="font-size:1rem;">${esc(r2.provider || "Cloudflare R2")} — Bucket <code>${esc(r2.bucket || "cjr-software-releases")}</code></strong>
            <div style="font-size:0.82rem;color:var(--color-text-muted);margin-top:0.25rem;">
              Mod Muat Naik: <strong>R2 Multipart (${formatBytes(r2.chunk_size_bytes || MULTIPART_THRESHOLD_BYTES)}/bahagian)</strong> ·
              Had Maksimum: <strong>${formatBytes(r2.max_upload_bytes || DEFAULT_MAX_UPLOAD_BYTES)}</strong> ·
              Objek Sebenar di R2: <strong>${r2.total_r2_objects ?? 0}</strong> (${formatBytes(r2.total_r2_bytes || 0)})
            </div>
          </div>
          <span class="status-pill ${r2.connected ? "status-pill--published" : "status-pill--withdrawn"}">
            ${r2.connected ? "R2 Disahkan Aktif" : "R2 Tidak Tersambung"}
          </span>
        </div>
        ${r2.error ? `<p style="color:#FCA5A5;font-size:0.82rem;margin-top:0.5rem;">Ralat R2: ${esc(r2.error)}</p>` : ""}
        ${r2.missing_in_r2_count > 0 ? `<p style="color:#FCD34D;font-size:0.82rem;margin-top:0.5rem;">Amaran: ${r2.missing_in_r2_count} rekod D1 tidak ditemui di bucket R2!</p>` : ""}
        <div id="st-test-r2-result" style="font-size:0.82rem;margin-top:0.5rem;"></div>
      </div>

      <div class="admin-stats">
        <div class="admin-stat"><span>Jumlah Pakej (D1)</span><strong>${d.total_packages}</strong><small>${r2.missing_in_r2_count ? `${r2.missing_in_r2_count} hilang di R2` : "Semua disahkan di R2"}</small></div>
        <div class="admin-stat"><span>Jumlah Storan</span><strong>${formatBytes(d.total_bytes)}</strong><small>Had percuma R2: 10 GB</small></div>
        <div class="admin-stat"><span>Fail Yatim R2</span><strong>${orphans.length}</strong><small>Objek tanpa rekod keluaran</small></div>
        ${(d.by_product || []).map((bp) => `<div class="admin-stat"><span>${esc(bp.product_name)}</span><strong>${formatBytes(bp.bytes)}</strong><small>${bp.packages} pakej</small></div>`).join("")}
      </div>

      <div class="admin-panel">
        <table class="admin-table">
          <thead><tr><th>Produk</th><th>Fail &amp; Laluan</th><th>Versi / Platform</th><th>Saiz</th><th>Pengesahan R2</th><th>Status</th><th>Tindakan</th></tr></thead>
          <tbody>
            ${
              d.packages && d.packages.length
                ? d.packages.map((p) => `
                  <tr>
                    <td><span class="product-tag">${esc(p.product_name || p.product_id)}</span></td>
                    <td>
                      <strong>${esc(p.filename)}</strong><br/>
                      <code style="font-size:0.7rem;color:var(--color-text-muted);">${esc(p.storage_key)}</code>
                      ${p.sha256 ? `<br/><code style="font-size:0.68rem;color:var(--color-text-muted);" title="${esc(p.sha256)}">SHA-256: ${esc(p.sha256.slice(0, 16))}…</code>` : ""}
                    </td>
                    <td>v${esc(p.version)} (${esc(p.os)}/${esc(p.arch)})</td>
                    <td>${formatBytes(p.file_size)}</td>
                    <td>
                      ${
                        p.r2_verified === true
                          ? `<span class="status-pill status-pill--published">Disahkan R2</span>`
                          : p.r2_verified === false
                          ? `<span class="status-pill status-pill--withdrawn">Hilang di R2</span>`
                          : `<span class="status-pill status-pill--archived">Tidak Disemak</span>`
                      }
                    </td>
                    <td><span class="status-pill status-pill--${esc(p.release_status)}">${esc(p.release_status)}</span></td>
                    <td>${p.release_status !== "published" ? `<button type="button" class="btn btn--glass btn--sm" data-del-file="${esc(p.id)}" data-del-prod="${esc(p.product_id)}" data-del-name="${esc(p.filename)}">Padam</button>` : `<span style="color:var(--color-text-muted);font-size:0.78rem;">Dilindungi</span>`}</td>
                  </tr>`).join("")
                : `<tr><td colspan="7" style="color:var(--color-text-muted);">Tiada pakej di storan.</td></tr>`
            }
          </tbody>
        </table>
      </div>

      ${
        orphans.length > 0
          ? `<div class="admin-panel">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.6rem;margin-bottom:0.75rem;">
                <div>
                  <h3 style="font-size:1.05rem;">Fail Yatim Dikesan di Cloudflare R2 (${orphans.length})</h3>
                  <p style="font-size:0.8rem;color:var(--color-text-muted);">Objek ini wujud di bucket R2 di bawah laluan <code>/releases/</code> tetapi tidak dipautkan kepada mana-mana keluaran dalam D1.</p>
                </div>
                <button type="button" id="st-cleanup-orphans-btn" class="btn btn--outline btn--sm">Bersihkan Fail Yatim</button>
              </div>
              <table class="admin-table">
                <thead><tr><th>Kunci Objek R2</th><th>Saiz</th><th>Dimuat Naik</th></tr></thead>
                <tbody>
                  ${orphans.map((o) => `<tr><td><code style="font-size:0.74rem;">${esc(o.key)}</code></td><td>${formatBytes(o.size)}</td><td>${esc(o.uploaded)}</td></tr>`).join("")}
                </tbody>
              </table>
            </div>`
          : ""
      }
    `;

    document.getElementById("st-product")?.addEventListener("change", (e) => { filters.storageProduct = e.target.value; renderStorage(); });
    document.getElementById("st-refresh-btn")?.addEventListener("click", renderStorage);
    document.getElementById("st-test-r2-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("st-test-r2-btn");
      const out = document.getElementById("st-test-r2-result");
      btn.disabled = true;
      out.style.color = "var(--color-text-muted)";
      out.textContent = "Menjalankan ujian tulis, baca semula & padam ke Cloudflare R2...";
      try {
        const res = await api("/api/v1/admin/storage/test", { method: "POST" });
        out.style.color = "var(--color-secondary)";
        out.textContent = `✓ ${res.message}`;
      } catch (err) {
        out.style.color = "#FCA5A5";
        out.textContent = `✗ ${err.message}`;
      } finally {
        btn.disabled = false;
      }
    });
    document.getElementById("st-cleanup-orphans-btn")?.addEventListener("click", () => {
      showConfirmModal({
        title: `Bersihkan ${orphans.length} Fail Yatim R2?`,
        bodyHtml: `Tindakan ini hanya memadam objek yatim di bawah <code>/releases/</code> yang tidak dirujuk oleh mana-mana keluaran D1. Keluaran diterbitkan, logo produk dan fail SAM tidak akan disentuh.`,
        onConfirm: async () => {
          await api("/api/v1/admin/storage/cleanup-orphans", { method: "POST" });
          renderStorage();
        }
      });
    });
    mainEl.querySelectorAll("[data-del-file]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.getAttribute("data-del-file");
        const prod = b.getAttribute("data-del-prod");
        const name = b.getAttribute("data-del-name");
        showConfirmModal({
          title: `Padam Fail ${name}?`,
          bodyHtml: `Fail draf ini akan dipadam secara kekal daripada Cloudflare R2.`,
          onConfirm: async () => {
            await api(`/api/v1/admin/storage/${encodeURIComponent(id)}?product_id=${encodeURIComponent(prod)}`, { method: "DELETE" });
            renderStorage();
          }
        });
      });
    });
  }

  // =========================================================================
  // 8. ACTIVITY LOGS
  // =========================================================================
  async function renderLogs() {
    const d = await api("/api/v1/admin/logs");
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">Activity Logs</h2>
      <div class="admin-panel">
        <table class="admin-table">
          <thead><tr><th>Masa</th><th>Pentadbir</th><th>Tindakan</th><th>Butiran</th><th>Keputusan</th></tr></thead>
          <tbody>
            ${(d.logs || []).map((l) => `<tr><td>${esc(l.created_at)}</td><td>${esc(l.admin_username)}</td><td><code>${esc(l.action)}</code></td><td>${esc(l.details)}</td><td>${esc(l.result)}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  // =========================================================================
  // 9. SECURITY & SETTINGS
  // =========================================================================
  async function renderSettings(isSecurity) {
    const d = await api("/api/v1/admin/settings");
    const s = d.settings || {};
    mainEl.innerHTML = `
      <h2 style="font-size:1.5rem;margin-bottom:1rem;">${isSecurity ? "Security &amp; Access Policies" : "Settings"}</h2>
      ${isSecurity ? `
        <div class="admin-panel">
          <h3 style="font-size:1.05rem;margin-bottom:0.65rem;">Dasar Akses Produk Semasa</h3>
          <table class="admin-table">
            <thead><tr><th>Produk</th><th>Dasar Muat Turun</th><th>Token Aktif</th></tr></thead>
            <tbody>
              ${cachedProducts.map((p) => `<tr><td><strong>${esc(p.name)}</strong></td><td><span class="status-pill status-pill--${esc(p.download_policy)}">${esc(policyLabel(p.download_policy))}</span></td><td>${p.active_tokens_count}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      ` : ""}
      <form id="settings-form" class="admin-panel">
        <div class="admin-form-grid">
          <div class="form-group">
            <label class="form-label">Had Kadar API (/api/v1/updates/*/check per minit)</label>
            <input type="number" id="set-rl" class="form-control" value="${esc(s.api_rate_limit_per_minute || "120")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Had Cubaan Log Masuk (per 15 minit)</label>
            <input type="number" id="set-login-rl" class="form-control" value="${esc(s.login_rate_limit_per_15m || "10")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Public Cache TTL (saat)</label>
            <input type="number" id="set-cache" class="form-control" value="${esc(s.public_cache_ttl_seconds || "60")}" />
          </div>
        </div>
        <button type="submit" class="btn btn--mint">Simpan Tetapan</button>
        <div id="settings-fb" class="form-feedback" role="status"></div>
      </form>
    `;
    document.getElementById("settings-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("settings-fb");
      await api("/api/v1/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({
          api_rate_limit_per_minute: document.getElementById("set-rl").value,
          login_rate_limit_per_15m: document.getElementById("set-login-rl").value,
          public_cache_ttl_seconds: document.getElementById("set-cache").value
        })
      });
      fb.textContent = "Tetapan berjaya disimpan.";
      fb.classList.add("is-visible", "form-feedback--success");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkSession);
  } else {
    checkSession();
  }
})();
