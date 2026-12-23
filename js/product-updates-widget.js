/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — SHARED PUBLIC PRODUCT RELEASE & UPDATE WIDGET
 * Powers both STiM (pages/products.html#kemas-kini-stim) and
 * STiM Helper (stim-helper/index.html) with:
 * - Strict product isolation via /api/v1/updates/{productId}/releases
 * - Bilingual BM/EN UI + bilingual release notes (graceful BM fallback)
 * - Platform-specific package selector (Windows / macOS Intel / Apple Silicon)
 * - Per-product Download Access Policy enforcement (Public / Licensed / Auth)
 * ==========================================================================
 */

(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");
  const TELEGRAM_URL = "https://t.me/+88J_rELDVDQ2MTQ1";

  const COPY = {
    ms: {
      notPublishedBadge: "Belum Diterbitkan",
      noReleaseTitle: "Keluaran Rasmi Belum Diterbitkan",
      noReleaseDesc: (name) =>
        `Keluaran rasmi terkini <strong>${name}</strong> melalui Pusat Kemas Kini sedang disediakan oleh pasukan Cikgu Jay Resources. Sila semak semula sebentar lagi atau sertai Telegram Rasmi STiM untuk makluman.`,
      stableLatest: "Keluaran Stabil Terkini",
      betaLatest: "Keluaran Beta",
      releaseDate: "Tarikh Keluaran",
      platform: "Platform",
      fileSize: "Saiz Fail",
      sha256: "SHA-256",
      signature: "Tandatangan",
      download: "Muat Turun",
      downloadBeta: "Muat Turun Beta",
      unavailable: "Fail Pakej Belum Tersedia",
      packagesTitle: "Pilih Pakej Mengikut Sistem Operasi",
      licenseGateTitle: "Akses Muat Turun Pemegang Lesen Rasmi",
      licenseGateDesc:
        "Pakej penuh perisian komersial ini dilindungi di bawah dasar lesen sekolah. Masukkan token muat turun lesen anda untuk membuka pautan pemasangan rasmi.",
      licensePlaceholder: "Masukkan token lesen sekolah anda (cth: CJR-STIM-...)",
      licenseVerifyBtn: "Sahkan Token",
      licenseVerifying: "Mengesahkan...",
      licenseVerified: (label) => `Lesen disahkan (${label}). Pautan muat turun rasmi telah dibuka.`,
      getLicenseCta: "Dapatkan Lesen Sekolah",
      whatsNew: "Apa Yang Baharu",
      releaseNotes: "Nota Keluaran",
      newFeatures: "Ciri Baharu",
      improvements: "Penambahbaikan",
      bugFixes: "Pembaikan Ralat",
      securityUpdates: "Kemas Kini Keselamatan",
      knownIssues: "Isu Diketahui",
      compatNotes: "Keserasian & Pemasangan",
      noChangelog: "Tiada nota keluaran diterbitkan buat masa ini.",
      noHistory: "Belum ada sejarah versi diterbitkan.",
      apiErrorTitle: "Tidak Dapat Menghubungi Pusat Kemas Kini",
      apiErrorDesc: "Sila muat semula halaman sebentar lagi atau hubungi meja sokongan kami.",
      policyLicensed: "Lesen Disahkan",
      policyAuth: "Pelanggan Disahkan",
      policyPublic: "Muat Turun Awam",
      archivedBadge: "Arkib"
    },
    en: {
      notPublishedBadge: "Not Published Yet",
      noReleaseTitle: "Official Release Not Yet Available",
      noReleaseDesc: (name) =>
        `The latest official <strong>${name}</strong> package in the Software Update Centre is currently being prepared by Cikgu Jay Resources. Please check back soon or join the Official STiM Telegram channel for updates.`,
      stableLatest: "Latest Stable Release",
      betaLatest: "Beta Release",
      releaseDate: "Release Date",
      platform: "Platform",
      fileSize: "File Size",
      sha256: "SHA-256",
      signature: "Signature",
      download: "Download",
      downloadBeta: "Download Beta",
      unavailable: "Package Not Available Yet",
      packagesTitle: "Select Package for Your Operating System",
      licenseGateTitle: "Verified License Holder Download Access",
      licenseGateDesc:
        "Full commercial release packages are protected under our school licensing policy. Enter your official license download token to unlock installer downloads.",
      licensePlaceholder: "Enter your school license token (e.g. CJR-STIM-...)",
      licenseVerifyBtn: "Verify Token",
      licenseVerifying: "Verifying...",
      licenseVerified: (label) => `License verified (${label}). Official download links unlocked.`,
      getLicenseCta: "Get School License",
      whatsNew: "What's New",
      releaseNotes: "Release Notes",
      newFeatures: "New Features",
      improvements: "Improvements",
      bugFixes: "Bug Fixes",
      securityUpdates: "Security Updates",
      knownIssues: "Known Issues",
      compatNotes: "Compatibility & Installation",
      noChangelog: "No release notes have been published yet.",
      noHistory: "No published version history yet.",
      apiErrorTitle: "Unable to Reach Software Update Centre",
      apiErrorDesc: "Please refresh the page shortly or reach out to our support team.",
      policyLicensed: "Licensed Access",
      policyAuth: "Authenticated Access",
      policyPublic: "Public Download",
      archivedBadge: "Archived"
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

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "—";
    const units = ["B", "KB", "MB", "GB"];
    let val = Number(bytes);
    let idx = 0;
    while (val >= 1024 && idx < units.length - 1) {
      val /= 1024;
      idx++;
    }
    return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
  }

  function formatPlatformLabel(os, arch, pkgLabel) {
    if (pkgLabel) return pkgLabel;
    const osName = os === "macos" ? "macOS" : os === "windows" ? "Windows" : os;
    const archName =
      arch === "arm64" ? "Apple Silicon (ARM64)" : arch === "universal" ? "Universal" : "64-bit (x64)";
    return `${osName} · ${archName}`;
  }

  function pickBilingualText(msVal, enVal, lang) {
    if (lang === "en" && enVal && String(enVal).trim()) return enVal;
    return msVal || enVal || "";
  }

  function pickBilingualList(msList, enList, lang) {
    if (lang === "en" && Array.isArray(enList) && enList.length > 0) return enList;
    return Array.isArray(msList) ? msList : [];
  }

  function renderChangelogGroup(title, items) {
    if (!Array.isArray(items) || items.length === 0) return "";
    return `
      <div class="uc-changelog-group">
        <h4>${esc(title)}</h4>
        <ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
      </div>
    `;
  }

  function mountProductUpdates(config) {
    const productId = config.productId;
    const displayName = config.displayName || productId;
    const dlRoot = document.getElementById(config.downloadRootId);
    const chRoot = document.getElementById(config.changelogRootId);
    const histRoot = document.getElementById(config.historyRootId);
    const contactHref = config.contactHref || "../pages/contact.html";
    if (!dlRoot) return;

    let cachedData = null;
    let verifiedToken = "";
    let verifiedLabel = "";

    function buildDownloadHref(artefact) {
      const baseEndpoint = artefact.download_url || artefact.protected_download_endpoint;
      if (!baseEndpoint) return null;
      if (verifiedToken) {
        const sep = baseEndpoint.includes("?") ? "&" : "?";
        return `${baseEndpoint}${sep}token=${encodeURIComponent(verifiedToken)}`;
      }
      return artefact.download_url || null;
    }

    function render() {
      const lang = getLang();
      const L = COPY[lang] || COPY.ms;

      if (!cachedData) return;

      const releases = Array.isArray(cachedData.releases) ? cachedData.releases : [];
      const policy = cachedData.download_policy || "public";
      const isAuthorized = policy === "public" || Boolean(cachedData.download_authorized) || Boolean(verifiedToken);
      const licensingUrl =
        cachedData.licensing_url ||
        "https://cikgujayresources.bcl.my/form/stim-school-time-manager-bycikgujayresources";

      const stableLatest =
        releases.find((r) => r.release_channel === "stable" && r.status === "published" && !r.withdrawn) || null;
      const betaLatest =
        releases.find((r) => r.release_channel === "beta" && r.status === "published" && !r.withdrawn) || null;

      if (!stableLatest && !betaLatest) {
        dlRoot.innerHTML = `
          <div class="uc-empty">
            <span class="uc-badge uc-badge--archived" style="margin-bottom:0.75rem;">${esc(L.notPublishedBadge)}</span>
            <h3 style="font-size:1.3rem;margin-bottom:0.5rem;">${esc(L.noReleaseTitle)}</h3>
            <p style="color:var(--color-text-muted);max-width:56ch;margin-inline:auto;">
              ${L.noReleaseDesc(esc(displayName))}
            </p>
            <div class="uc-hero-actions" style="margin-top:1.25rem;">
              <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer" class="btn btn--telegram btn--sm">Telegram Rasmi STiM</a>
              <a href="${esc(contactHref)}" class="btn btn--glass btn--sm">${esc(L.getLicenseCta)}</a>
            </div>
          </div>
        `;

        if (chRoot) {
          chRoot.innerHTML = `
            <div class="section-index"><span class="section-index__dot"></span><span>${esc(L.whatsNew)}</span></div>
            <h3 class="section-title" style="font-size:1.45rem;">${esc(L.releaseNotes)}</h3>
            <p style="color:var(--color-text-muted);">${esc(L.noChangelog)}</p>
          `;
        }
        if (histRoot) {
          histRoot.innerHTML = `<div class="uc-empty"><p style="color:var(--color-text-muted);">${esc(L.noHistory)}</p></div>`;
        }
        return;
      }

      const primary = stableLatest || betaLatest;
      const artefacts = Array.isArray(primary.artefacts) && primary.artefacts.length
        ? primary.artefacts
        : primary.filename
        ? [
            {
              id: primary.id,
              os: primary.platform,
              arch: primary.architecture,
              package_label: formatPlatformLabel(primary.platform, primary.architecture, ""),
              filename: primary.filename,
              file_size: primary.file_size,
              sha256: primary.sha256,
              signature_status: primary.signature_status,
              download_url: primary.download_url,
              protected_download_endpoint: primary.download_url
            }
          ]
        : [];

      const primarySummary = pickBilingualText(primary.changelog?.summary_ms, primary.changelog?.summary_en, lang);
      const policyBadge =
        policy === "licensed"
          ? `<span class="uc-badge uc-badge--licensed">${esc(L.policyLicensed)}</span>`
          : policy === "authenticated"
          ? `<span class="uc-badge uc-badge--beta">${esc(L.policyAuth)}</span>`
          : `<span class="uc-badge uc-badge--stable">${esc(L.policyPublic)}</span>`;

      const platformCardsHtml = artefacts
        .map((a) => {
          const dlHref = isAuthorized ? buildDownloadHref(a) : null;
          return `
            <div class="uc-platform-card">
              <div>
                <strong style="display:block;font-size:0.95rem;">${esc(formatPlatformLabel(a.os, a.arch, a.package_label))}</strong>
                <span style="display:block;font-size:0.8rem;color:var(--color-text-muted);margin-top:0.2rem;">
                  ${esc(a.filename)} · ${formatBytes(a.file_size)}
                </span>
                <code style="display:block;font-size:0.7rem;color:var(--color-text-muted);margin-top:0.35rem;word-break:break-all;">
                  SHA-256: ${esc(a.sha256 || "—")}
                </code>
              </div>
              <div>
                ${
                  dlHref
                    ? `<a href="${esc(dlHref)}" class="btn btn--mint btn--sm btn--full">${esc(L.download)} (${esc(a.os.toUpperCase())})</a>`
                    : `<span class="btn btn--glass btn--sm btn--full" style="opacity:0.65;cursor:not-allowed;">${esc(L.policyLicensed)}</span>`
                }
              </div>
            </div>
          `;
        })
        .join("");

      const licenseGateHtml =
        policy !== "public"
          ? `
            <div class="uc-license-gate">
              <strong style="display:block;font-size:0.95rem;color:#7DD3FC;">${esc(L.licenseGateTitle)}</strong>
              <p style="font-size:0.84rem;color:var(--color-text-secondary);margin-top:0.3rem;">${esc(L.licenseGateDesc)}</p>
              ${
                verifiedToken
                  ? `<p style="font-size:0.84rem;color:var(--color-secondary);margin-top:0.55rem;"><strong>✓ ${esc(L.licenseVerified(verifiedLabel || "Verified"))}</strong></p>`
                  : `
                    <form class="uc-license-gate__row" data-uc-token-form>
                      <input type="text" class="form-control" data-uc-token-input placeholder="${esc(L.licensePlaceholder)}" required />
                      <button type="submit" class="btn btn--mint btn--sm">${esc(L.licenseVerifyBtn)}</button>
                      <a href="${esc(licensingUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn--glass btn--sm">${esc(L.getLicenseCta)}</a>
                    </form>
                    <div class="form-feedback" data-uc-token-feedback role="alert"></div>
                  `
              }
            </div>
          `
          : "";

      dlRoot.innerHTML = `
        <div class="uc-card uc-card--featured">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.65rem;margin-bottom:0.85rem;">
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">
              <span class="uc-badge ${primary.release_channel === "beta" ? "uc-badge--beta" : "uc-badge--stable"}">
                ${esc(primary.release_channel === "beta" ? L.betaLatest : L.stableLatest)}
              </span>
              ${policyBadge}
            </div>
            <span style="font-family:var(--font-mono);font-size:0.78rem;color:var(--color-text-muted);">
              ${esc(L.releaseDate)}: ${esc(primary.release_date)}
            </span>
          </div>

          <h3 style="font-size:1.65rem;margin-bottom:0.4rem;">${esc(displayName)} v${esc(primary.version)} — ${esc(primary.release_title)}</h3>
          ${primarySummary ? `<p style="color:var(--color-text-secondary);margin-bottom:1rem;">${esc(primarySummary)}</p>` : ""}

          ${primary.advisory_message ? `<div class="uc-advisory">${esc(primary.advisory_message)}</div>` : ""}

          <div class="uc-meta-grid">
            <div class="uc-meta-item"><span>${esc(L.platform)}</span><strong>${esc(Array.from(new Set(artefacts.map((a) => a.os.toUpperCase()))).join(" · ") || primary.platform)}</strong></div>
            <div class="uc-meta-item"><span>${esc(L.fileSize)}</span><strong>${formatBytes(primary.file_size)}</strong></div>
            <div class="uc-meta-item"><span>${esc(L.signature)}</span><strong>${esc(primary.signature_status)}</strong></div>
          </div>

          ${
            artefacts.length > 0
              ? `<div style="margin-top:0.5rem;">
                   <span style="display:block;font-family:var(--font-mono);font-size:0.72rem;color:var(--color-secondary);text-transform:uppercase;letter-spacing:0.06em;">${esc(L.packagesTitle)}</span>
                   <div class="uc-platform-list">${platformCardsHtml}</div>
                 </div>`
              : `<span class="btn btn--glass" style="opacity:0.6;">${esc(L.unavailable)}</span>`
          }

          ${licenseGateHtml}

          ${
            betaLatest && stableLatest
              ? `<div style="margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--color-border-white);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
                  <div>
                    <span class="uc-badge uc-badge--beta">Beta</span>
                    <strong style="margin-left:0.5rem;">v${esc(betaLatest.version)}</strong>
                    <span style="color:var(--color-text-muted);font-size:0.84rem;margin-left:0.4rem;">(${esc(betaLatest.release_date)})</span>
                  </div>
                  ${isAuthorized && betaLatest.download_url ? `<a href="${esc(buildDownloadHref(betaLatest.artefacts?.[0] || betaLatest))}" class="btn btn--glass btn--sm">${esc(L.downloadBeta)}</a>` : ""}
                </div>`
              : ""
          }
        </div>
      `;

      // Bind license token verification form
      const tokenForm = dlRoot.querySelector("[data-uc-token-form]");
      if (tokenForm) {
        tokenForm.addEventListener("submit", async (ev) => {
          ev.preventDefault();
          const input = tokenForm.querySelector("[data-uc-token-input]");
          const btn = tokenForm.querySelector('button[type="submit"]');
          const fb = dlRoot.querySelector("[data-uc-token-feedback]");
          const raw = (input?.value || "").trim();
          if (!raw) return;
          btn.disabled = true;
          btn.textContent = L.licenseVerifying;
          fb.classList.remove("is-visible", "form-feedback--error");
          try {
            const verifyRes = await fetch(`${API_BASE}/api/v1/updates/${encodeURIComponent(productId)}/verify-access`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ token: raw })
            });
            const vData = await verifyRes.json().catch(() => ({}));
            if (!verifyRes.ok || !vData.authorized) {
              throw new Error(vData.message || vData.error || "Token tidak sah.");
            }
            verifiedToken = raw;
            verifiedLabel = vData.label || "Verified";
            render();
          } catch (err) {
            fb.textContent = err.message;
            fb.classList.add("is-visible", "form-feedback--error");
            btn.disabled = false;
            btn.textContent = L.licenseVerifyBtn;
          }
        });
      }

      // Render Changelog Panel
      if (chRoot) {
        const ch = primary.changelog || {};
        const compat = pickBilingualText(ch.compatibility_notes, ch.compatibility_notes_en, lang) ||
          pickBilingualText(cachedData.install_notes_ms, cachedData.install_notes_en, lang);

        chRoot.innerHTML = `
          <div class="section-index"><span class="section-index__dot"></span><span>${esc(L.whatsNew)} · v${esc(primary.version)}</span></div>
          <h3 class="section-title" style="font-size:1.45rem;">${esc(L.releaseNotes)}</h3>
          ${primarySummary ? `<p style="color:var(--color-text-secondary);margin-bottom:0.85rem;">${esc(primarySummary)}</p>` : ""}
          ${renderChangelogGroup(L.newFeatures, pickBilingualList(ch.new_features, ch.new_features_en, lang))}
          ${renderChangelogGroup(L.improvements, pickBilingualList(ch.improvements, ch.improvements_en, lang))}
          ${renderChangelogGroup(L.bugFixes, pickBilingualList(ch.bug_fixes, ch.bug_fixes_en, lang))}
          ${renderChangelogGroup(L.securityUpdates, pickBilingualList(ch.security_updates, ch.security_updates_en, lang))}
          ${renderChangelogGroup(L.knownIssues, pickBilingualList(ch.known_issues, ch.known_issues_en, lang))}
          ${compat ? `<div class="uc-changelog-group"><h4>${esc(L.compatNotes)}</h4><p style="font-size:0.9rem;color:var(--color-text-secondary);">${esc(compat)}</p></div>` : ""}
        `;
      }

      // Render Version History
      if (histRoot) {
        if (releases.length === 0) {
          histRoot.innerHTML = `<div class="uc-empty"><p style="color:var(--color-text-muted);">${esc(L.noHistory)}</p></div>`;
        } else {
          histRoot.innerHTML = releases
            .map((r) => {
              const rArts = Array.isArray(r.artefacts) && r.artefacts.length ? r.artefacts : [];
              const sum = pickBilingualText(r.changelog?.summary_ms, r.changelog?.summary_en, lang);
              return `
                <article class="uc-history-item">
                  <div class="uc-history-top">
                    <div>
                      <strong style="font-size:1.05rem;">v${esc(r.version)}</strong>
                      <span style="color:var(--color-text-muted);margin-left:0.5rem;">${esc(r.release_title)}</span>
                    </div>
                    <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
                      <span class="uc-badge ${r.release_channel === "beta" ? "uc-badge--beta" : "uc-badge--stable"}">${esc(r.release_channel)}</span>
                      ${r.status === "archived" ? `<span class="uc-badge uc-badge--archived">${esc(L.archivedBadge)}</span>` : ""}
                      <span style="font-family:var(--font-mono);font-size:0.75rem;color:var(--color-text-muted);">${esc(r.release_date)}</span>
                    </div>
                  </div>
                  ${sum ? `<p style="font-size:0.88rem;color:var(--color-text-secondary);margin-bottom:0.5rem;">${esc(sum)}</p>` : ""}
                  <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">
                    ${
                      rArts.length
                        ? rArts
                            .map((a) => {
                              const href = isAuthorized ? buildDownloadHref(a) : null;
                              const label = `${a.os.toUpperCase()} (${a.arch}) · ${formatBytes(a.file_size)}`;
                              return href
                                ? `<a href="${esc(href)}" class="btn btn--glass btn--sm">${esc(L.download)} ${esc(label)}</a>`
                                : `<span style="font-size:0.78rem;color:var(--color-text-muted);padding:0.25rem 0.6rem;border-radius:8px;background:rgba(255,255,255,0.03);border:1px solid var(--color-border-white);">${esc(label)}</span>`;
                            })
                            .join("")
                        : ""
                    }
                  </div>
                </article>
              `;
            })
            .join("");
        }
      }
    }

    async function load() {
      try {
        const res = await fetch(`${API_BASE}/api/v1/updates/${encodeURIComponent(productId)}/releases`, {
          credentials: "include"
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        cachedData = await res.json();
        render();
      } catch (_) {
        const L = COPY[getLang()] || COPY.ms;
        dlRoot.innerHTML = `
          <div class="uc-empty">
            <h3 style="font-size:1.2rem;margin-bottom:0.45rem;">${esc(L.apiErrorTitle)}</h3>
            <p style="color:var(--color-text-muted);">${esc(L.apiErrorDesc)}</p>
          </div>
        `;
      }
    }

    document.addEventListener("cjr:langchange", render);
    load();
  }

  window.CJR = window.CJR || {};
  window.CJR.mountProductUpdates = mountProductUpdates;
})();
