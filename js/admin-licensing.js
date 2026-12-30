/**
 * ==========================================================================
 * CikguJayResources Admin Dashboard — LICENCE MANAGEMENT Module
 * Integrated directly into the existing Software Update Centre sidebar.
 * Features:
 * - Overview statistics (total, active, pending, suspended, revoked,
 *   pending email changes, suspicious activation attempts)
 * - STiM Licence Generator (one-time raw key display + Copy Key, manual send)
 * - Searchable Licence Database (view, suspend, reactivate, permanent revoke,
 *   upgrade STiM-only -> bundle, admin notes, audit history)
 * - Email Change Requests review (Approve / Reject)
 * - Suspicious Activity review (Ignore / Suspend / Revoke — never auto-revoked)
 * ==========================================================================
 */

(function () {
  "use strict";

  const state = {
    subtab: "list", // "list" | "generator" | "email_changes" | "suspicious"
    q: "",
    filterPackage: "",
    filterStatus: "",
    filterSuspicious: "",
    lastGeneratedKey: null // Kept in memory only until cleared or navigating away
  };

  function statusBadge(status) {
    const map = {
      active: { cls: "published", label: "Active" },
      pending: { cls: "draft", label: "Pending" },
      suspended: { cls: "archived", label: "Suspended" },
      revoked: { cls: "withdrawn", label: "Revoked" }
    };
    const m = map[status] || { cls: "archived", label: status };
    return `<span class="status-pill status-pill--${m.cls}">${m.label}</span>`;
  }

  function newIdempotencyKey() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  async function renderLicensingModule(ctx) {
    const { mainEl, api, esc } = ctx;
    const ovData = await api("/api/v1/admin/licences/overview");
    const ov = ovData.overview || {};
    const packages = ovData.packages || [];

    mainEl.innerHTML = `
      <div class="admin-header-bar">
        <div>
          <h2 style="font-size:1.5rem;">Licence Management</h2>
          <p style="font-size:0.84rem;color:var(--color-text-muted);">Pengurusan lesen seumur hidup STiM &amp; STiM Helper, penjana kunci pengaktifan dan pemantauan keselamatan.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
          <button type="button" class="btn ${state.subtab === "generator" ? "btn--mint" : "btn--glass"} btn--sm" data-lic-subtab="generator">+ STiM Licence Generator</button>
          <button type="button" class="btn ${state.subtab === "list" ? "btn--mint" : "btn--glass"} btn--sm" data-lic-subtab="list">Licence Database</button>
          <button type="button" class="btn ${state.subtab === "email_changes" ? "btn--mint" : "btn--glass"} btn--sm" data-lic-subtab="email_changes">
            Email Changes${ov.pending_email_changes ? ` (${ov.pending_email_changes})` : ""}
          </button>
          <button type="button" class="btn ${state.subtab === "suspicious" ? "btn--mint" : "btn--glass"} btn--sm" data-lic-subtab="suspicious">
            Suspicious Activity${ov.suspicious_attempts ? ` (${ov.suspicious_attempts})` : ""}
          </button>
        </div>
      </div>

      <div class="admin-stats">
        <div class="admin-stat"><span>Total Licences</span><strong>${ov.total_licences ?? 0}</strong><small>Lifetime licences</small></div>
        <div class="admin-stat"><span>Active</span><strong style="color:var(--color-secondary);">${ov.active_licences ?? 0}</strong><small>Valid &amp; enabled</small></div>
        <div class="admin-stat"><span>Pending</span><strong>${ov.pending_licences ?? 0}</strong><small>Awaiting activation</small></div>
        <div class="admin-stat"><span>Suspended</span><strong style="color:#FCD34D;">${ov.suspended_licences ?? 0}</strong><small>Reversible hold</small></div>
        <div class="admin-stat"><span>Revoked</span><strong style="color:#FCA5A5;">${ov.revoked_licences ?? 0}</strong><small>Permanently invalid</small></div>
        <div class="admin-stat" id="lic-stat-ec" style="cursor:pointer;" title="Review pending email-change requests">
          <span>Pending Email Changes</span>
          <strong style="color:${(ov.pending_email_changes ?? 0) > 0 ? "#FCD34D" : "var(--color-secondary)"};">${ov.pending_email_changes ?? 0}</strong>
          <small>Requires admin approval</small>
        </div>
        <div class="admin-stat" id="lic-stat-susp" style="cursor:pointer;" title="Review suspicious activation attempts">
          <span>Suspicious Attempts</span>
          <strong style="color:${(ov.suspicious_attempts ?? 0) > 0 ? "#FCA5A5" : "var(--color-secondary)"};">${ov.suspicious_attempts ?? 0}</strong>
          <small>Flagged (not auto-revoked)</small>
        </div>
      </div>

      <div id="lic-subtab-body"></div>
    `;

    mainEl.querySelectorAll("[data-lic-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.subtab = btn.getAttribute("data-lic-subtab");
        if (state.subtab !== "generator") state.lastGeneratedKey = null;
        renderLicensingModule(ctx);
      });
    });

    document.getElementById("lic-stat-ec")?.addEventListener("click", () => {
      state.subtab = "email_changes";
      renderLicensingModule(ctx);
    });
    document.getElementById("lic-stat-susp")?.addEventListener("click", () => {
      state.subtab = "suspicious";
      renderLicensingModule(ctx);
    });

    const bodyEl = document.getElementById("lic-subtab-body");
    if (state.subtab === "generator") {
      renderGenerator(bodyEl, packages, ctx);
    } else if (state.subtab === "email_changes") {
      await renderEmailChanges(bodyEl, ctx);
    } else if (state.subtab === "suspicious") {
      await renderSuspicious(bodyEl, ctx);
    } else {
      await renderLicenceList(bodyEl, packages, ctx);
    }
  }

  // =========================================================================
  // 1. STiM LICENCE GENERATOR (One-time raw key display, manual delivery)
  // =========================================================================
  function renderGenerator(bodyEl, packages, ctx) {
    const { api, esc } = ctx;
    let currentIdemKey = newIdempotencyKey();

    bodyEl.innerHTML = `
      <div class="admin-panel" style="max-width:740px;">
        <h3 style="font-size:1.25rem;margin-bottom:0.35rem;">STiM Licence Generator</h3>
        <p style="font-size:0.84rem;color:var(--color-text-muted);margin-bottom:1.15rem;">
          Jana satu kunci pengaktifan unik bagi setiap pembelian seumur hidup. Kunci asal hanya dipaparkan sekali untuk disalin dan dihantar secara manual kepada pelanggan (tidak dihantar melalui emel secara automatik).
        </p>

        <form id="lic-gen-form">
          <div class="admin-form-grid">
            <div class="form-group">
              <label class="form-label" for="lg-email1">Email 1 *</label>
              <input type="email" id="lg-email1" class="form-control" placeholder="cikgu1@moe-dl.edu.my" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="lg-email2">Email 2 (Optional)</label>
              <input type="email" id="lg-email2" class="form-control" placeholder="cikgu2@gmail.com (pilihan)" />
            </div>
          </div>

          <div class="admin-form-grid">
            <div class="form-group">
              <label class="form-label" for="lg-package">Purchase Package *</label>
              <select id="lg-package" class="form-control" required>
                ${packages
                  .map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="lg-customer">Customer Name (Optional)</label>
              <input type="text" id="lg-customer" class="form-control" placeholder="cth: SK Taman Melati / Cikgu Ahmad" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="lg-ref">Purchase Reference (Optional)</label>
            <input type="text" id="lg-ref" class="form-control" placeholder="cth: BCL-2026-00412 / Resit #1234" />
          </div>

          <button type="submit" id="lg-submit-btn" class="btn btn--mint">GENERATE ACTIVATION KEY</button>
          <div id="lg-fb" class="form-feedback" role="status"></div>
        </form>

        <div id="lg-result-box" style="display:none;margin-top:1.25rem;padding:1.15rem;border-radius:var(--radius-lg);background:rgba(21,185,138,0.12);border:1px solid rgba(183,240,208,0.4);"></div>
      </div>
    `;

    document.getElementById("lic-gen-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("lg-submit-btn");
      const fb = document.getElementById("lg-fb");
      const resBox = document.getElementById("lg-result-box");
      fb.classList.remove("is-visible", "form-feedback--error", "form-feedback--success");
      btn.disabled = true;
      btn.textContent = "Generating...";

      try {
        const res = await api("/api/v1/admin/licences", {
          method: "POST",
          body: JSON.stringify({
            email_1: document.getElementById("lg-email1").value.trim(),
            email_2: document.getElementById("lg-email2").value.trim(),
            package_id: document.getElementById("lg-package").value,
            customer_name: document.getElementById("lg-customer").value.trim(),
            purchase_ref: document.getElementById("lg-ref").value.trim(),
            idempotency_key: currentIdemKey
          })
        });

        // Rotate idempotency key for the next intentional submission
        currentIdemKey = newIdempotencyKey();

        resBox.style.display = "block";
        resBox.innerHTML = `
          <div style="font-size:0.78rem;font-family:var(--font-mono);color:var(--color-secondary);margin-bottom:0.35rem;">
            ACTIVATION KEY GENERATED (ONE-TIME DISPLAY)
          </div>
          <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.65rem;">
            <code id="lg-raw-key" style="font-size:1.35rem;font-weight:800;letter-spacing:0.08em;color:#FFFFFF;background:var(--bg-inset);padding:0.55rem 0.9rem;border-radius:var(--radius-sm);border:1px solid var(--color-border-strong);">${esc(res.activation_key)}</code>
            <button type="button" id="lg-copy-btn" class="btn btn--mint btn--sm">Copy Key</button>
          </div>
          <p style="font-size:0.82rem;color:#FCD34D;margin-bottom:0.55rem;">
            ⚠ ${esc(res.one_time_notice)}
          </p>
          <div style="font-size:0.8rem;color:var(--color-text-secondary);">
            <strong>ID:</strong> <code>${esc(res.licence.id)}</code> ·
            <strong>Pakej:</strong> ${esc(res.licence.package_name)} ·
            <strong>Emel:</strong> ${esc(res.licence.emails.join(", "))}
          </div>
        `;

        document.getElementById("lg-copy-btn")?.addEventListener("click", async (ev) => {
          await navigator.clipboard.writeText(res.activation_key).catch(() => null);
          ev.target.textContent = "Copied ✓";
          setTimeout(() => { ev.target.textContent = "Copy Key"; }, 2200);
        });

        document.getElementById("lic-gen-form").reset();
      } catch (err) {
        fb.textContent = err.message;
        fb.classList.add("is-visible", "form-feedback--error");
      } finally {
        btn.disabled = false;
        btn.textContent = "GENERATE ACTIVATION KEY";
      }
    });
  }

  // =========================================================================
  // 2. LICENCE DATABASE (Search, Filter & Management Actions)
  // =========================================================================
  async function renderLicenceList(bodyEl, packages, ctx) {
    const { api, esc } = ctx;
    const params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.filterPackage) params.set("package_id", state.filterPackage);
    if (state.filterStatus) params.set("status", state.filterStatus);
    if (state.filterSuspicious) params.set("suspicious", state.filterSuspicious);

    const data = await api(`/api/v1/admin/licences?${params.toString()}`);
    const licences = data.licences || [];

    bodyEl.innerHTML = `
      <div class="admin-filter-row" style="margin-bottom:0.9rem;">
        <input type="search" id="lic-q" class="form-control" placeholder="Cari nama, emel, kunci (STIM-...), rujukan..." value="${esc(state.q)}" />
        <select id="lic-f-pkg" class="form-control">
          <option value="">Semua Pakej</option>
          ${packages.map((p) => `<option value="${esc(p.id)}" ${state.filterPackage === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
        </select>
        <select id="lic-f-status" class="form-control">
          <option value="">Semua Status</option>
          <option value="active" ${state.filterStatus === "active" ? "selected" : ""}>Active</option>
          <option value="pending" ${state.filterStatus === "pending" ? "selected" : ""}>Pending</option>
          <option value="suspended" ${state.filterStatus === "suspended" ? "selected" : ""}>Suspended</option>
          <option value="revoked" ${state.filterStatus === "revoked" ? "selected" : ""}>Revoked</option>
        </select>
        <select id="lic-f-susp" class="form-control">
          <option value="">Semua Keselamatan</option>
          <option value="1" ${state.filterSuspicious === "1" ? "selected" : ""}>Suspicious Flagged</option>
        </select>
      </div>

      <div class="admin-panel">
        ${
          licences.length === 0
            ? `<p style="color:var(--color-text-muted);">Tiada rekod lesen ditemui. Klik <strong>+ STiM Licence Generator</strong> untuk menjana lesen pertama.</p>`
            : `<table class="admin-table">
                <thead>
                  <tr>
                    <th>Kunci &amp; Pelanggan</th>
                    <th>Pakej</th>
                    <th>Emel Dibenarkan (Maks 2)</th>
                    <th>Status</th>
                    <th>Aktiviti Terakhir</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  ${licences
                    .map(
                      (l) => `
                    <tr>
                      <td>
                        <code>${esc(l.key_prefix)}</code>
                        ${l.suspicious_flag ? `<span class="sam-loc-pill sam-loc-pill--failed" style="margin-left:0.3rem;">⚠ Suspicious</span>` : ""}
                        <div style="font-size:0.8rem;margin-top:0.2rem;"><strong>${esc(l.customer_name || "—")}</strong></div>
                        ${l.purchase_ref ? `<div style="font-size:0.72rem;color:var(--color-text-muted);">Ruj: ${esc(l.purchase_ref)}</div>` : ""}
                      </td>
                      <td><span class="product-tag">${esc(l.package_name)}</span></td>
                      <td style="font-size:0.8rem;">
                        ${l.emails.map((e) => `<div>${e.slot}. ${esc(e.email)}</div>`).join("")}
                      </td>
                      <td>${statusBadge(l.status)}</td>
                      <td style="font-size:0.78rem;color:var(--color-text-muted);">${esc(l.last_activity_at || l.created_at || "—")}</td>
                      <td>
                        <button type="button" class="btn btn--glass btn--sm" data-lic-view="${esc(l.id)}">Urus / Lihat</button>
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>`
        }
      </div>
    `;

    document.getElementById("lic-q")?.addEventListener("change", (e) => { state.q = e.target.value.trim(); renderLicensingModule(ctx); });
    document.getElementById("lic-f-pkg")?.addEventListener("change", (e) => { state.filterPackage = e.target.value; renderLicensingModule(ctx); });
    document.getElementById("lic-f-status")?.addEventListener("change", (e) => { state.filterStatus = e.target.value; renderLicensingModule(ctx); });
    document.getElementById("lic-f-susp")?.addEventListener("change", (e) => { state.filterSuspicious = e.target.value; renderLicensingModule(ctx); });

    bodyEl.querySelectorAll("[data-lic-view]").forEach((btn) => {
      btn.addEventListener("click", () => openLicenceDetailModal(btn.getAttribute("data-lic-view"), ctx));
    });
  }

  async function openLicenceDetailModal(licenceId, ctx) {
    const { api, esc, showConfirmModal } = ctx;
    const d = await api(`/api/v1/admin/licences/${encodeURIComponent(licenceId)}`);
    const l = d.licence;
    const events = d.activation_events || [];
    const logs = d.audit_logs || [];

    showConfirmModal({
      title: `Lesen ${l.key_prefix} — ${l.customer_name || l.id}`,
      showOk: false,
      bodyHtml: `
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;margin-bottom:0.75rem;">
          ${statusBadge(l.status)}
          <span class="product-tag">${esc(l.package_name)}</span>
          ${l.suspicious_flag ? `<span class="sam-loc-pill sam-loc-pill--failed">⚠ Suspicious Activity Flagged</span>` : ""}
        </div>
        <div style="font-size:0.82rem;color:var(--color-text-secondary);line-height:1.6;">
          <strong>ID:</strong> <code>${esc(l.id)}</code> · <strong>Rujukan:</strong> ${esc(l.purchase_ref || "—")}<br/>
          <strong>Kelayakan Produk:</strong> ${esc((l.entitled_products || []).join(", "))}<br/>
          <strong>Emel Dibenarkan (${l.emails.length}/2):</strong>
          ${l.emails.map((e) => `<span style="margin-right:0.6rem;">[${e.slot}] <code>${esc(e.email_display)}</code></span>`).join("")}
        </div>
      `,
      extraHtml: `
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.9rem;padding-bottom:0.85rem;border-bottom:1px solid var(--color-border-white);">
          ${
            l.status === "active"
              ? `<button type="button" class="btn btn--glass btn--sm" id="ld-suspend">Suspend Licence</button>`
              : l.status === "suspended"
              ? `<button type="button" class="btn btn--mint btn--sm" id="ld-reactivate">Reactivate Licence</button>`
              : ""
          }
          ${
            l.status !== "revoked" && l.package_id === "stim_only"
              ? `<button type="button" class="btn btn--mint btn--sm" id="ld-upgrade">Upgrade ke STiM + STiM Helper</button>`
              : ""
          }
          ${
            l.status !== "revoked"
              ? `<button type="button" class="btn btn--outline btn--sm" id="ld-revoke" style="border-color:#FCA5A5;color:#FCA5A5;">Revoke Permanently</button>`
              : `<span style="font-size:0.78rem;color:#FCA5A5;">Lesen ini telah dibatalkan secara kekal pada ${esc(l.revoked_at || "")}.</span>`
          }
        </div>

        <div class="form-group">
          <label class="form-label">Nota Pentadbir</label>
          <div style="display:flex;gap:0.5rem;">
            <input type="text" id="ld-notes" class="form-control" value="${esc(l.admin_notes || "")}" placeholder="Tambah nota dalaman..." />
            <button type="button" id="ld-save-notes" class="btn btn--glass btn--sm">Simpan</button>
          </div>
        </div>

        <div style="max-height:170px;overflow-y:auto;font-size:0.76rem;background:var(--bg-inset);padding:0.65rem;border-radius:var(--radius-sm);border:1px solid var(--color-border-white);">
          <strong style="color:var(--color-secondary);">Sejarah Aktivasi (${events.length}) &amp; Audit (${logs.length})</strong>
          ${events.slice(0, 6).map((e) => `<div style="margin-top:0.25rem;color:${e.is_suspicious ? "#FCA5A5" : "var(--color-text-secondary)"};">[${esc(e.created_at)}] <code>${esc(e.event_type)}</code> — ${esc(e.email_normalized)} (${esc(e.details)})</div>`).join("")}
          ${logs.slice(0, 6).map((a) => `<div style="margin-top:0.25rem;color:var(--color-text-muted);">[${esc(a.created_at)}] ${esc(a.actor_name)}: ${esc(a.details)}</div>`).join("")}
        </div>
      `
    });

    document.getElementById("ld-save-notes")?.addEventListener("click", async () => {
      await api(`/api/v1/admin/licences/${encodeURIComponent(l.id)}/notes`, {
        method: "PATCH",
        body: JSON.stringify({ admin_notes: document.getElementById("ld-notes").value })
      });
      alert("Nota disimpan.");
    });

    document.getElementById("ld-suspend")?.addEventListener("click", async () => {
      const reason = prompt("Sebab penggantungan sementara (boleh diaktifkan semula):");
      if (reason === null) return;
      await api(`/api/v1/admin/licences/${encodeURIComponent(l.id)}/status`, {
        method: "POST",
        body: JSON.stringify({ action: "suspend", reason })
      });
      document.getElementById("confirm-modal-cancel")?.click();
      renderLicensingModule(ctx);
    });

    document.getElementById("ld-reactivate")?.addEventListener("click", async () => {
      await api(`/api/v1/admin/licences/${encodeURIComponent(l.id)}/status`, {
        method: "POST",
        body: JSON.stringify({ action: "reactivate", reason: "Diaktifkan semula oleh pentadbir" })
      });
      document.getElementById("confirm-modal-cancel")?.click();
      renderLicensingModule(ctx);
    });

    document.getElementById("ld-upgrade")?.addEventListener("click", async () => {
      const ref = prompt("Rujukan pembayaran naik taraf ke STiM + STiM Helper (pilihan):", "");
      if (ref === null) return;
      await api(`/api/v1/admin/licences/${encodeURIComponent(l.id)}/upgrade`, {
        method: "POST",
        body: JSON.stringify({ package_id: "stim_bundle", purchase_ref: ref })
      });
      document.getElementById("confirm-modal-cancel")?.click();
      renderLicensingModule(ctx);
    });

    document.getElementById("ld-revoke")?.addEventListener("click", async () => {
      const typed = prompt("AMARAN: Pembatalan (REVOKE) adalah KEKAL dan tidak boleh diaktifkan semula.\nTaip REVOKE untuk mengesahkan:");
      if (typed !== "REVOKE") return;
      const reason = prompt("Sebab pembatalan kekal:", "") || "";
      await api(`/api/v1/admin/licences/${encodeURIComponent(l.id)}/status`, {
        method: "POST",
        body: JSON.stringify({ action: "revoke", confirm_permanent: true, reason })
      });
      document.getElementById("confirm-modal-cancel")?.click();
      renderLicensingModule(ctx);
    });
  }

  // =========================================================================
  // 3. EMAIL CHANGE REQUESTS (Admin Approval Queue)
  // =========================================================================
  async function renderEmailChanges(bodyEl, ctx) {
    const { api, esc } = ctx;
    const data = await api("/api/v1/admin/licences/email-changes");
    const reqs = data.requests || [];

    bodyEl.innerHTML = `
      <div class="admin-panel">
        <h3 style="font-size:1.1rem;margin-bottom:0.65rem;">Permintaan Pertukaran Emel Pelanggan</h3>
        ${
          reqs.length === 0
            ? `<p style="color:var(--color-text-muted);">Tiada permintaan pertukaran emel buat masa ini.</p>`
            : `<table class="admin-table">
                <thead>
                  <tr><th>Lesen</th><th>Emel Semasa</th><th>Emel Gantian</th><th>Sebab</th><th>Status</th><th>Tindakan</th></tr>
                </thead>
                <tbody>
                  ${reqs
                    .map(
                      (r) => `
                    <tr>
                      <td><code>${esc(r.key_prefix)}</code><br/><small>${esc(r.customer_name || "")}</small></td>
                      <td><code>${esc(r.current_email)}</code></td>
                      <td><code>${esc(r.replacement_email)}</code><br/><small style="color:var(--color-secondary);">${r.replacement_verified ? "✓ Pemilikan disahkan" : "Belum disahkan"}</small></td>
                      <td style="font-size:0.8rem;">${esc(r.reason)}</td>
                      <td>${statusBadge(r.status === "approved" ? "active" : r.status === "rejected" ? "revoked" : "pending")}</td>
                      <td>
                        ${
                          r.status === "pending"
                            ? `<div style="display:flex;gap:0.35rem;">
                                <button type="button" class="btn btn--mint btn--sm" data-ec-act="approved" data-id="${esc(r.id)}">Lulus</button>
                                <button type="button" class="btn btn--outline btn--sm" data-ec-act="rejected" data-id="${esc(r.id)}">Tolak</button>
                              </div>`
                            : `<small style="color:var(--color-text-muted);">${esc(r.reviewed_by || "—")}</small>`
                        }
                      </td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>`
        }
      </div>
    `;

    bodyEl.querySelectorAll("[data-ec-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const decision = btn.getAttribute("data-ec-act");
        const id = btn.getAttribute("data-id");
        const note = prompt(`Nota semakan (${decision === "approved" ? "Lulus" : "Tolak"}):`, "") ?? "";
        await api(`/api/v1/admin/licences/email-changes/${encodeURIComponent(id)}/review`, {
          method: "POST",
          body: JSON.stringify({ decision, review_note: note })
        });
        renderLicensingModule(ctx);
      });
    });
  }

  // =========================================================================
  // 4. SUSPICIOUS ACTIVITY REVIEW (Never Auto-Revoked)
  // =========================================================================
  async function renderSuspicious(bodyEl, ctx) {
    const { api, esc } = ctx;
    const data = await api("/api/v1/admin/licences/suspicious?unresolved=1");
    const events = data.events || [];

    bodyEl.innerHTML = `
      <div class="admin-panel">
        <h3 style="font-size:1.1rem;margin-bottom:0.35rem;">Aktiviti Pengaktifan Mencurigakan</h3>
        <p style="font-size:0.82rem;color:var(--color-text-muted);margin-bottom:0.85rem;">
          Cubaan emel ke-3 atau emel tidak dibenarkan ditolak &amp; direkodkan secara automatik tanpa membatalkan lesen pelanggan. Pilih tindakan pentadbir di bawah.
        </p>
        ${
          events.length === 0
            ? `<p style="color:var(--color-text-muted);">Tiada insiden mencurigakan yang belum diselesaikan.</p>`
            : `<table class="admin-table">
                <thead>
                  <tr><th>Tarikh</th><th>Lesen</th><th>Emel Tidak Sah</th><th>Butiran</th><th>Tindakan Pentadbir</th></tr>
                </thead>
                <tbody>
                  ${events
                    .map(
                      (ev) => `
                    <tr>
                      <td style="font-size:0.78rem;">${esc(ev.created_at)}</td>
                      <td><code>${esc(ev.key_prefix || "—")}</code><br/><small>${esc(ev.customer_name || "")}</small></td>
                      <td><code style="color:#FCA5A5;">${esc(ev.email_normalized)}</code></td>
                      <td style="font-size:0.78rem;">${esc(ev.details)}</td>
                      <td>
                        <div style="display:flex;flex-wrap:wrap;gap:0.3rem;">
                          <button type="button" class="btn btn--glass btn--sm" data-susp-act="ignore" data-id="${esc(ev.id)}">Abaikan</button>
                          <button type="button" class="btn btn--outline btn--sm" data-susp-act="suspend" data-id="${esc(ev.id)}">Suspend</button>
                          <button type="button" class="btn btn--outline btn--sm" style="border-color:#FCA5A5;color:#FCA5A5;" data-susp-act="revoke" data-id="${esc(ev.id)}">Revoke</button>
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

    bodyEl.querySelectorAll("[data-susp-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.getAttribute("data-susp-act");
        const id = btn.getAttribute("data-id");
        let confirmPermanent = false;
        if (action === "revoke") {
          const typed = prompt("Taip REVOKE untuk membatalkan lesen ini secara KEKAL:");
          if (typed !== "REVOKE") return;
          confirmPermanent = true;
        }
        await api(`/api/v1/admin/licences/suspicious/${encodeURIComponent(id)}/resolve`, {
          method: "POST",
          body: JSON.stringify({ action, confirm_permanent: confirmPermanent })
        });
        renderLicensingModule(ctx);
      });
    });
  }

  window.CJRAdminLicensing = {
    render: renderLicensingModule
  };
})();
