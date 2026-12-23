/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — SAM HOMEPAGE BILLBOARD CONTROLLER
 * Smooth right-to-left seamless infinite loop, pause on hover, touch-swipe
 * with auto-resume, reduced-motion support, and live D1 synchronization.
 * ==========================================================================
 */

(function () {
  "use strict";

  const API_BASE = (window.CJR_UPDATE_API_BASE || "").replace(/\/$/, "");

  const SHIELD_SVG =
    '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="M9 12l2 2 4-4"></path></svg>';

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getLang() {
    if (window.CJR && window.CJR.i18n && typeof window.CJR.i18n.getLang === "function") {
      return window.CJR.i18n.getLang() === "en" ? "en" : "ms";
    }
    return "ms";
  }

  function initSamBillboard() {
    const section = document.getElementById("sam");
    if (!section) return;

    const titleEl = document.getElementById("sam-heading");
    const subtitleEl = document.getElementById("sam-subtitle");
    const counterEl = document.getElementById("sam-counter-text");
    const viewportEl = document.getElementById("sam-billboard-viewport");
    const trackEl = document.getElementById("sam-billboard-track");
    const emptyEl = document.getElementById("sam-billboard-empty");

    let payload = null;
    let rafId = null;
    let offset = 0;
    let singleSetWidth = 0;
    let isHovered = false;
    let isDragging = false;
    let resumeTimeout = null;
    let dragStartX = 0;
    let dragStartOffset = 0;
    let lastTs = 0;

    function stopLoop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function buildCardHtml(school, settings) {
      const logoOnly = settings.display_mode === "logo_only";
      const showState = settings.show_state !== false;
      const hasLogo = school.logo_verified && school.logo_url;
      const logoInner = hasLogo
        ? `<img src="${esc(school.logo_url)}" alt="${esc(school.full_name)}" loading="lazy" decoding="async" draggable="false" />`
        : `<span class="sam-logo-placeholder" aria-hidden="true">${SHIELD_SVG}</span>`;

      if (logoOnly) {
        return `
          <div class="sam-card sam-card--logo-only" title="${esc(school.full_name)}${school.state ? ` · ${esc(school.state)}` : ""}">
            <div class="sam-logo-frame sam-logo-frame--lg${hasLogo ? " sam-logo-frame--light" : ""}">${logoInner}</div>
          </div>
        `;
      }

      return `
        <div class="sam-card">
          <div class="sam-logo-frame${hasLogo ? " sam-logo-frame--light" : ""}">${logoInner}</div>
          <div class="sam-card__meta">
            <strong class="sam-card__name">${esc(school.full_name)}</strong>
            ${showState && school.state ? `<span class="sam-card__state">${esc(school.state)}</span>` : ""}
          </div>
        </div>
      `;
    }

    function applyTextForLang() {
      if (!payload) return;
      const lang = getLang();
      const s = payload.settings || {};
      const total = Number(payload.total_published || 0);

      if (titleEl) {
        // Never display the full name on the homepage unless explicitly customized; defaults to "SAM"
        titleEl.textContent = lang === "en" ? (s.section_title_en || "SAM") : (s.section_title_ms || "SAM");
      }
      if (subtitleEl) {
        subtitleEl.textContent =
          lang === "en"
            ? (s.section_subtitle_en || "Trusted by educators across Malaysia.")
            : (s.section_subtitle_ms || "Dipercayai warga pendidik di seluruh Malaysia.");
      }
      if (counterEl) {
        counterEl.textContent =
          lang === "en"
            ? `${total} Schools With STiM`
            : `${total} Sekolah Bersama STiM`;
      }
    }

    function startLoop() {
      stopLoop();
      if (!payload || !trackEl || !viewportEl) return;

      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      viewportEl.classList.toggle("is-reduced-motion", prefersReduced);
      if (prefersReduced) {
        trackEl.style.transform = "none";
        return;
      }

      const firstSet = trackEl.querySelector(".sam-billboard-set");
      if (!firstSet) return;
      singleSetWidth = firstSet.getBoundingClientRect().width;
      if (singleSetWidth <= 0) return;

      const speedSeconds = Math.max(15, Math.min(180, Number(payload.settings?.speed_seconds || 45)));
      // Pixels per second scaled so even hundreds of schools move at a steady comfortable pace
      const basePxPerSec = Math.max(24, Math.min(140, (2400 / speedSeconds)));

      lastTs = performance.now();

      function tick(now) {
        const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;

        if (!isHovered && !isDragging && singleSetWidth > 0) {
          offset = (offset + basePxPerSec * dt) % singleSetWidth;
          trackEl.style.transform = `translate3d(-${offset.toFixed(2)}px, 0, 0)`;
        }
        rafId = requestAnimationFrame(tick);
      }

      rafId = requestAnimationFrame(tick);
    }

    function renderBillboard() {
      if (!payload) return;
      const settings = payload.settings || {};
      const schools = Array.isArray(payload.schools) ? payload.schools : [];

      if (settings.enabled === false) {
        section.style.display = "none";
        stopLoop();
        return;
      }
      section.style.display = "";
      applyTextForLang();

      if (!schools.length) {
        if (viewportEl) viewportEl.style.display = "none";
        if (emptyEl) {
          emptyEl.style.display = "block";
          emptyEl.textContent =
            getLang() === "en"
              ? "Verified schools will appear here once published."
              : "Sekolah pengguna STiM yang disahkan akan dipaparkan di sini.";
        }
        stopLoop();
        return;
      }

      if (emptyEl) emptyEl.style.display = "none";
      if (viewportEl) viewportEl.style.display = "";

      // Ensure at least enough cards in one set to exceed wide desktop screens smoothly
      const minCardsPerSet = 12;
      let setItems = schools.slice();
      while (setItems.length < minCardsPerSet) {
        setItems = setItems.concat(schools);
      }

      const cardsHtml = setItems.map((sc) => buildCardHtml(sc, settings)).join("");
      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      trackEl.innerHTML = prefersReduced
        ? `<div class="sam-billboard-set">${schools.map((sc) => buildCardHtml(sc, settings)).join("")}</div>`
        : `<div class="sam-billboard-set">${cardsHtml}</div><div class="sam-billboard-set" aria-hidden="true">${cardsHtml}</div>`;

      offset = 0;
      requestAnimationFrame(() => startLoop());
    }

    // Hover pause & manual touch/pointer swipe interaction
    if (viewportEl) {
      viewportEl.addEventListener("mouseenter", () => { isHovered = true; });
      viewportEl.addEventListener("mouseleave", () => { isHovered = false; });

      function beginSwipe(clientX) {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        isDragging = true;
        if (resumeTimeout) clearTimeout(resumeTimeout);
        dragStartX = clientX;
        dragStartOffset = offset;
        viewportEl.classList.add("is-dragging");
      }

      function moveSwipe(clientX) {
        if (!isDragging || singleSetWidth <= 0) return;
        const delta = dragStartX - clientX;
        offset = ((dragStartOffset + delta) % singleSetWidth + singleSetWidth) % singleSetWidth;
        trackEl.style.transform = `translate3d(-${offset.toFixed(2)}px, 0, 0)`;
      }

      function endSwipe() {
        if (!isDragging) return;
        isDragging = false;
        viewportEl.classList.remove("is-dragging");
        isHovered = true;
        if (resumeTimeout) clearTimeout(resumeTimeout);
        resumeTimeout = window.setTimeout(() => {
          isHovered = false;
        }, 1200);
      }

      viewportEl.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) beginSwipe(e.touches[0].clientX);
      }, { passive: true });

      viewportEl.addEventListener("touchmove", (e) => {
        if (e.touches.length === 1) moveSwipe(e.touches[0].clientX);
      }, { passive: true });

      viewportEl.addEventListener("touchend", endSwipe, { passive: true });
      viewportEl.addEventListener("touchcancel", endSwipe, { passive: true });

      viewportEl.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button === 0) beginSwipe(e.clientX);
      });
      window.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse" && isDragging) moveSwipe(e.clientX);
      });
      window.addEventListener("pointerup", (e) => {
        if (e.pointerType === "mouse") endSwipe();
      });
    }

    window.addEventListener("resize", () => {
      if (!trackEl) return;
      const firstSet = trackEl.querySelector(".sam-billboard-set");
      if (firstSet) singleSetWidth = firstSet.getBoundingClientRect().width;
    });

    document.addEventListener("cjr:langchange", applyTextForLang);

    async function load() {
      try {
        const res = await fetch(`${API_BASE}/api/v1/sam/billboard`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        payload = await res.json();
        renderBillboard();
      } catch (_) {
        if (counterEl) {
          counterEl.textContent = getLang() === "en" ? "Schools Across Malaysia" : "Sekolah Di Seluruh Malaysia";
        }
        if (viewportEl) viewportEl.style.display = "none";
        if (emptyEl) {
          emptyEl.style.display = "block";
          emptyEl.textContent =
            getLang() === "en"
              ? "Unable to load SAM school showcase right now."
              : "Tidak dapat memuatkan paparan sekolah SAM buat masa ini.";
        }
      }
    }

    load();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSamBillboard);
  } else {
    initSamBillboard();
  }
})();
