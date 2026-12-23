/**
 * Public STiM Helper Download & Release History Page Controller
 */
(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");
  const PRODUCT_ID = "stim-helper";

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
    let val = bytes;
    let idx = 0;
    while (val >= 1024 && idx < units.length - 1) {
      val /= 1024;
      idx++;
    }
    return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
  }

  function renderChangelogList(title, items) {
    if (!Array.isArray(items) || items.length === 0) return "";
    return `
      <div class="uc-changelog-group">
        <h4>${esc(title)}</h4>
        <ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
      </div>
    `;
  }

  async function loadPublicReleases() {
    const dlRoot = document.getElementById("stim-helper-download-root");
    const chRoot = document.getElementById("stim-helper-changelog-root");
    const histRoot = document.getElementById("stim-helper-history-root");
    if (!dlRoot) return;

    try {
      const res = await fetch(`${API_BASE}/api/v1/updates/${PRODUCT_ID}/releases`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const releases = Array.isArray(data.releases) ? data.releases : [];

      const stableLatest = releases.find((r) => r.release_channel === "stable" && !r.withdrawn) || null;
      const betaLatest = releases.find((r) => r.release_channel === "beta" && !r.withdrawn) || null;

      if (!stableLatest && !betaLatest) {
        dlRoot.innerHTML = `
          <div class="uc-empty">
            <span class="uc-badge uc-badge--archived" style="margin-bottom:0.75rem;">Belum Diterbitkan</span>
            <h2 style="font-size:1.35rem;margin-bottom:0.5rem;">Muat Turun Belum Tersedia</h2>
            <p style="color:var(--color-text-muted);max-width:52ch;margin-inline:auto;">
              Keluaran rasmi pertama <strong>STiM Helper</strong> sedang disediakan oleh pasukan Cikgu Jay Resources. Sila semak semula sebentar lagi atau sertai saluran Telegram rasmi STiM untuk makluman terkini.
            </p>
          </div>
        `;
      } else {
        const primary = stableLatest || betaLatest;
        dlRoot.innerHTML = `
          <div class="uc-card uc-card--featured">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;margin-bottom:0.75rem;">
              <span class="uc-badge ${primary.release_channel === "beta" ? "uc-badge--beta" : "uc-badge--stable"}">
                ${primary.release_channel === "beta" ? "Keluaran Beta" : "Keluaran Stabil Terkini"}
              </span>
              <span style="font-family:var(--font-mono);font-size:0.8rem;color:var(--color-text-muted);">
                Tarikh Keluaran: ${esc(primary.release_date)}
              </span>
            </div>
            <h2 style="font-size:1.75rem;margin-bottom:0.35rem;">STiM Helper v${esc(primary.version)} — ${esc(primary.release_title)}</h2>
            <p style="color:var(--color-text-secondary);margin-bottom:1rem;">${esc(primary.changelog?.summary_ms || "")}</p>
            <div class="uc-meta-grid">
              <div class="uc-meta-item"><span>Platform</span><strong>${esc(primary.platform)} (${esc(primary.architecture)})</strong></div>
              <div class="uc-meta-item"><span>Saiz Fail</span><strong>${formatBytes(primary.file_size)}</strong></div>
              <div class="uc-meta-item"><span>SHA-256</span><strong style="font-size:0.75rem;">${esc(primary.sha256 || "—")}</strong></div>
              <div class="uc-meta-item"><span>Tandatangan</span><strong>${esc(primary.signature_status)}</strong></div>
            </div>
            ${
              primary.download_url
                ? `<a href="${esc(primary.download_url)}" class="btn btn--mint">Muat Turun ${esc(primary.filename || "STiM Helper")}</a>`
                : `<span class="btn btn--disabled">Fail Pakej Belum Tersedia</span>`
            }
            ${
              betaLatest && stableLatest
                ? `<div style="margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--color-border-white);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
                    <div>
                      <span class="uc-badge uc-badge--beta">Beta</span>
                      <strong style="margin-left:0.5rem;">v${esc(betaLatest.version)}</strong>
                      <span style="color:var(--color-text-muted);font-size:0.85rem;margin-left:0.4rem;">(${esc(betaLatest.release_date)})</span>
                    </div>
                    ${betaLatest.download_url ? `<a href="${esc(betaLatest.download_url)}" class="btn btn--glass btn--sm">Muat Turun Beta</a>` : ""}
                  </div>`
                : ""
            }
          </div>
        `;

        if (chRoot) {
          const ch = primary.changelog || {};
          chRoot.innerHTML = `
            <div class="section-index"><span class="section-index__dot"></span><span>Apa Yang Baharu · v${esc(primary.version)}</span></div>
            <h2 class="section-title" style="font-size:1.5rem;">Nota Keluaran</h2>
            ${ch.summary_ms ? `<p style="color:var(--color-text-secondary);margin-bottom:1rem;">${esc(ch.summary_ms)}</p>` : ""}
            ${renderChangelogList("Ciri Baharu", ch.new_features)}
            ${renderChangelogList("Penambahbaikan", ch.improvements)}
            ${renderChangelogList("Pembaikan Ralat", ch.bug_fixes)}
            ${renderChangelogList("Kemas Kini Keselamatan", ch.security_updates)}
            ${renderChangelogList("Isu Diketahui", ch.known_issues)}
          `;
        }
      }

      if (histRoot) {
        if (releases.length === 0) {
          histRoot.innerHTML = `<div class="uc-empty"><p style="color:var(--color-text-muted);">Belum ada sejarah versi diterbitkan.</p></div>`;
        } else {
          histRoot.innerHTML = releases
            .map(
              (r) => `
              <article class="uc-history-item">
                <div class="uc-history-top">
                  <div>
                    <strong style="font-size:1.05rem;">v${esc(r.version)}</strong>
                    <span style="color:var(--color-text-muted);margin-left:0.5rem;">${esc(r.release_title)}</span>
                  </div>
                  <div style="display:flex;gap:0.45rem;align-items:center;">
                    <span class="uc-badge ${r.release_channel === "beta" ? "uc-badge--beta" : "uc-badge--stable"}">${esc(r.release_channel)}</span>
                    <span style="font-family:var(--font-mono);font-size:0.76rem;color:var(--color-text-muted);">${esc(r.release_date)}</span>
                  </div>
                </div>
                <p style="font-size:0.86rem;color:var(--color-text-muted);margin-bottom:0.5rem;">
                  ${esc(r.platform)} (${esc(r.architecture)}) · ${formatBytes(r.file_size)} · SHA-256: <code>${esc((r.sha256 || "").slice(0, 16))}...</code>
                </p>
                ${r.download_url ? `<a href="${esc(r.download_url)}" class="btn btn--glass btn--sm">Muat Turun v${esc(r.version)}</a>` : ""}
              </article>
            `
            )
            .join("");
        }
      }
    } catch (err) {
      dlRoot.innerHTML = `
        <div class="uc-empty">
          <h2 style="font-size:1.25rem;margin-bottom:0.5rem;">Tidak Dapat Menghubungi Pusat Kemas Kini</h2>
          <p style="color:var(--color-text-muted);">Sila cuba muat semula halaman atau hubungi sokongan di <a href="../pages/contact.html" style="color:var(--color-secondary);text-decoration:underline;">Halaman Hubungi</a>.</p>
        </div>
      `;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadPublicReleases);
  } else {
    loadPublicReleases();
  }
})();
