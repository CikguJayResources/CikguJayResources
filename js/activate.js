/**
 * ==========================================================================
 * CikguJayResources — Customer Licence Activation Portal (/activate)
 * Handles:
 * - Activation key + email verification with 6-digit OTP
 * - Entitled software downloads (server-verified time-limited URLs)
 * - Second email registration (max 2 emails, OTP verified)
 * - Email change request submission (OTP verified -> admin approval)
 * ==========================================================================
 */

(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");
  let portalToken = "";
  let pendingEmail = "";
  let pendingKey = "";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "—";
    const units = ["B", "KB", "MB", "GB"];
    let v = Number(bytes);
    let i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (portalToken) headers["Authorization"] = `Bearer ${portalToken}`;
    const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
    return data;
  }

  function showFb(el, msg, isError) {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("form-feedback--error", "form-feedback--success");
    el.classList.add("is-visible", isError ? "form-feedback--error" : "form-feedback--success");
  }

  function renderPortal(data) {
    const authCard = document.getElementById("activate-auth-card");
    const portalEl = document.getElementById("activate-portal-view");
    if (authCard) authCard.style.display = "none";
    if (!portalEl) return;
    portalEl.style.display = "block";

    const lic = data.licence;
    const downloads = data.downloads || [];
    const changes = data.email_change_requests || [];

    portalEl.innerHTML = `
      <div class="admin-panel" style="margin-bottom: var(--space-6);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:0.75rem;margin-bottom:1rem;">
          <div>
            <span class="uc-badge uc-badge--stable">LESEN AKTIF · SEUMUR HIDUP</span>
            <h2 style="font-size:1.45rem;margin-top:0.45rem;">${esc(lic.customer_name || "Pemegang Lesen Rasmi STiM")}</h2>
            <p style="font-size:0.84rem;color:var(--color-text-muted);">
              Pakej: <strong style="color:var(--color-secondary);">${esc(lic.package_name)}</strong> ·
              Kunci: <code>${esc(lic.key_prefix)}</code>
            </p>
          </div>
          <button type="button" id="portal-logout-btn" class="btn btn--glass btn--sm">Tamat Sesi</button>
        </div>

        <div style="padding:0.85rem 1rem;border-radius:var(--radius-md);background:var(--bg-inset);border:1px solid var(--color-border-white);">
          <div style="font-size:0.78rem;color:var(--color-text-muted);margin-bottom:0.35rem;">
            Alamat Emel Dibenarkan (${lic.emails.length} / ${lic.max_emails})
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
            ${lic.emails
              .map(
                (e) =>
                  `<span class="sam-loc-pill sam-loc-pill--verified">Slot ${e.slot}: ${esc(e.email)}</span>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <div class="admin-panel" style="margin-bottom: var(--space-6);">
        <h3 style="font-size:1.2rem;margin-bottom:0.35rem;">Muat Turun Perisian Rasmi</h3>
        <p style="font-size:0.84rem;color:var(--color-text-muted);margin-bottom:1rem;">
          Pautan muat turun dijana secara dinamik dan sah selama 15 minit mengikut kelayakan pakej lesen anda.
        </p>

        <div style="display:flex;flex-direction:column;gap:1rem;">
          ${downloads
            .map((d) => {
              const rel = d.latest_release;
              return `
                <div style="padding:1rem;border-radius:var(--radius-md);background:var(--bg-inset);border:1px solid var(--color-border);">
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
                    <div>
                      <strong style="font-size:1.05rem;">${esc(d.product_name)}</strong>
                      <span style="font-size:0.8rem;color:var(--color-text-muted);margin-left:0.4rem;">${rel ? `v${esc(rel.version)}` : "Belum diterbitkan"}</span>
                    </div>
                  </div>
                  ${
                    rel && rel.artefacts && rel.artefacts.length
                      ? `<div style="display:flex;flex-wrap:wrap;gap:0.55rem;">
                          ${rel.artefacts
                            .map(
                              (a) =>
                                `<button type="button" class="btn btn--mint btn--sm" data-dl-prod="${esc(d.product_id)}" data-dl-rel="${esc(rel.id)}" data-dl-art="${esc(a.id)}">
                                  Muat Turun ${esc(a.os.toUpperCase())} (${esc(a.arch)}) · ${esc(formatBytes(a.file_size))}
                                </button>`
                            )
                            .join("")}
                        </div>`
                      : `<p style="font-size:0.82rem;color:var(--color-text-muted);">Tiada pakej stabil diterbitkan lagi buat masa ini.</p>`
                  }
                </div>
              `;
            })
            .join("")}
        </div>
        <div id="portal-dl-fb" class="form-feedback" role="status"></div>
      </div>

      ${
        lic.can_add_second_email
          ? `<div class="admin-panel" style="margin-bottom: var(--space-6);">
              <h3 style="font-size:1.15rem;margin-bottom:0.35rem;">Daftar Alamat Emel Kedua (Slot 2 / 2)</h3>
              <p style="font-size:0.83rem;color:var(--color-text-muted);margin-bottom:0.9rem;">
                Lesen anda menyokong sehingga 2 alamat emel dibenarkan. Sahkan pemilikan emel kedua dengan kod OTP 6 digit.
              </p>
              <form id="add-email2-req-form" style="display:flex;gap:0.6rem;flex-wrap:wrap;">
                <input type="email" id="e2-input" class="form-control" style="flex:1;min-width:220px;" placeholder="emel-kedua@moe-dl.edu.my" required />
                <button type="submit" class="btn btn--glass btn--sm">Hantar Kod Pengesahan</button>
              </form>
              <form id="add-email2-ver-form" style="display:none;margin-top:0.75rem;gap:0.6rem;flex-wrap:wrap;">
                <input type="text" id="e2-otp" class="form-control" maxlength="6" style="width:150px;font-family:var(--font-mono);" placeholder="Kod 6 digit" required />
                <button type="submit" class="btn btn--mint btn--sm">Sahkan &amp; Daftar Emel Kedua</button>
              </form>
              <div id="e2-fb" class="form-feedback" role="status"></div>
            </div>`
          : ""
      }

      <div class="admin-panel">
        <h3 style="font-size:1.15rem;margin-bottom:0.35rem;">Permintaan Pertukaran Emel</h3>
        <p style="font-size:0.83rem;color:var(--color-text-muted);margin-bottom:0.9rem;">
          Pertukaran alamat emel memerlukan pengesahan pemilikan emel baharu dan kelulusan pentadbir. Emel lama kekal aktif sehingga diluluskan.
        </p>
        <form id="ec-req-form">
          <div class="admin-form-grid">
            <div class="form-group">
              <label class="form-label">Emel Semasa Untuk Ditukar</label>
              <select id="ec-current" class="form-control">
                ${lic.emails.map((e) => `<option value="${esc(e.email)}">${esc(e.email)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Emel Gantian Baharu *</label>
              <input type="email" id="ec-new" class="form-control" placeholder="emel-baharu@moe-dl.edu.my" required />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Sebab Pertukaran *</label>
            <input type="text" id="ec-reason" class="form-control" placeholder="cth: Bertukar sekolah / emel lama tidak lagi aktif" required />
          </div>
          <button type="submit" class="btn btn--glass btn--sm">Hantar Kod ke Emel Baharu</button>
        </form>

        <form id="ec-ver-form" style="display:none;margin-top:0.85rem;gap:0.6rem;flex-wrap:wrap;">
          <input type="text" id="ec-otp" class="form-control" maxlength="6" style="width:150px;font-family:var(--font-mono);" placeholder="Kod 6 digit" required />
          <button type="submit" class="btn btn--mint btn--sm">Sahkan &amp; Hantar Permintaan kepada Pentadbir</button>
        </form>
        <div id="ec-fb" class="form-feedback" role="status"></div>

        ${
          changes.length
            ? `<div style="margin-top:1rem;padding-top:0.85rem;border-top:1px solid var(--color-border-white);font-size:0.8rem;">
                <strong>Status Permintaan Terkini:</strong>
                ${changes
                  .map(
                    (c) =>
                      `<div style="margin-top:0.35rem;color:var(--color-text-secondary);"><code>${esc(c.current_email)}</code> → <code>${esc(c.replacement_email)}</code> · <strong>${esc(c.status.toUpperCase())}</strong></div>`
                  )
                  .join("")}
              </div>`
            : ""
        }
      </div>
    `;

    // Logout
    document.getElementById("portal-logout-btn")?.addEventListener("click", () => {
      portalToken = "";
      portalEl.style.display = "none";
      if (authCard) authCard.style.display = "block";
    });

    // Protected downloads
    portalEl.querySelectorAll("[data-dl-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const fb = document.getElementById("portal-dl-fb");
        btn.disabled = true;
        try {
          const res = await api("/api/v1/activate/download-link", {
            method: "POST",
            body: JSON.stringify({
              product_id: btn.getAttribute("data-dl-prod"),
              release_id: btn.getAttribute("data-dl-rel"),
              artefact_id: btn.getAttribute("data-dl-art")
            })
          });
          showFb(fb, "Pautan muat turun rasmi berjaya dijana. Muat turun sedang dimulakan...", false);
          window.location.href = res.download_url;
        } catch (err) {
          showFb(fb, err.message, true);
        } finally {
          btn.disabled = false;
        }
      });
    });

    // Register 2nd Email
    let proposedE2 = "";
    document.getElementById("add-email2-req-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("e2-fb");
      proposedE2 = document.getElementById("e2-input").value.trim();
      try {
        const res = await api("/api/v1/activate/second-email/request", {
          method: "POST",
          body: JSON.stringify({ second_email: proposedE2 })
        });
        document.getElementById("add-email2-ver-form").style.display = "flex";
        showFb(fb, res.message + (res._dev_code ? ` [DEV OTP: ${res._dev_code}]` : ""), false);
      } catch (err) {
        showFb(fb, err.message, true);
      }
    });

    document.getElementById("add-email2-ver-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("e2-fb");
      try {
        await api("/api/v1/activate/second-email/verify", {
          method: "POST",
          body: JSON.stringify({ second_email: proposedE2, code: document.getElementById("e2-otp").value.trim() })
        });
        const refreshed = await api("/api/v1/activate/session");
        renderPortal(refreshed);
      } catch (err) {
        showFb(fb, err.message, true);
      }
    });

    // Email Change Request
    let proposedReplacement = "";
    document.getElementById("ec-req-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("ec-fb");
      proposedReplacement = document.getElementById("ec-new").value.trim();
      try {
        const res = await api("/api/v1/activate/email-change/request", {
          method: "POST",
          body: JSON.stringify({
            current_email: document.getElementById("ec-current").value,
            replacement_email: proposedReplacement,
            reason: document.getElementById("ec-reason").value.trim()
          })
        });
        document.getElementById("ec-ver-form").style.display = "flex";
        showFb(fb, res.message + (res._dev_code ? ` [DEV OTP: ${res._dev_code}]` : ""), false);
      } catch (err) {
        showFb(fb, err.message, true);
      }
    });

    document.getElementById("ec-ver-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fb = document.getElementById("ec-fb");
      try {
        const res = await api("/api/v1/activate/email-change/verify", {
          method: "POST",
          body: JSON.stringify({
            replacement_email: proposedReplacement,
            code: document.getElementById("ec-otp").value.trim()
          })
        });
        showFb(fb, res.message, false);
        const refreshed = await api("/api/v1/activate/session");
        renderPortal(refreshed);
      } catch (err) {
        showFb(fb, err.message, true);
      }
    });
  }

  function init() {
    const reqForm = document.getElementById("activate-request-form");
    if (!reqForm) return;

    reqForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("act-req-btn");
      const fb = document.getElementById("act-req-fb");
      pendingEmail = document.getElementById("act-email").value.trim();
      pendingKey = document.getElementById("act-key").value.trim();
      btn.disabled = true;
      btn.textContent = "Mengesahkan...";
      try {
        const res = await api("/api/v1/activate/direct", {
          method: "POST",
          body: JSON.stringify({ email: pendingEmail, activation_key: pendingKey })
        });
        portalToken = res.portal_token;
        renderPortal(res);
      } catch (err) {
        showFb(fb, err.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = "VERIFY AND ACTIVATE";
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
