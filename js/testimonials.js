/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — CUSTOMER EXPERIENCES & TESTIMONIALS
 * Scalable, manifest-driven dual-category carousel & lightbox (PC + YB).
 * ==========================================================================
 */

(function () {
  "use strict";

  const MANIFEST_URL = "assets/feedback/manifest.json";

  // Fallback manifest (auto-synced with assets/feedback/manifest.json)
  const FALLBACK_MANIFEST = {
    pc: [
      { id: "pc1", src: "assets/feedback/pc/PC1.webp", width: 960, height: 1607 },
      { id: "pc2", src: "assets/feedback/pc/PC2.webp", width: 960, height: 1415 },
      { id: "pc3", src: "assets/feedback/pc/PC3.webp", width: 960, height: 1679 },
      { id: "pc4", src: "assets/feedback/pc/PC4.webp", width: 960, height: 1622 },
      { id: "pc5", src: "assets/feedback/pc/PC5.webp", width: 960, height: 1441 },
      { id: "pc6", src: "assets/feedback/pc/PC6.webp", width: 960, height: 1605 },
      { id: "pc7", src: "assets/feedback/pc/PC7.webp", width: 960, height: 1600 }
    ],
    yb: [
      { id: "yb1", src: "assets/feedback/yb/YB1.webp", width: 960, height: 1627 },
      { id: "yb2", src: "assets/feedback/yb/YB2.webp", width: 960, height: 1627 }
    ]
  };

  function naturalSortItems(a, b) {
    return (a.id || a.src).localeCompare(b.id || b.src, undefined, {
      numeric: true,
      sensitivity: "base"
    });
  }

  function classifyManifest(raw) {
    const out = { pc: [], yb: [] };
    if (!raw || typeof raw !== "object") return out;

    const all = [
      ...(Array.isArray(raw.pc) ? raw.pc : []),
      ...(Array.isArray(raw.yb) ? raw.yb : [])
    ];

    all.forEach((item) => {
      if (!item || !item.src) return;
      const filename = item.src.split("/").pop().toUpperCase();
      if (/^PC\d*\./.test(filename)) {
        out.pc.push(item);
      } else if (/^YB\d*\./.test(filename)) {
        out.yb.push(item);
      }
    });

    out.pc.sort(naturalSortItems);
    out.yb.sort(naturalSortItems);
    return out;
  }

  function initTestimonials() {
    const root = document.getElementById("testimonials-root");
    if (!root) return;

    const tabButtons = root.querySelectorAll("[data-testimonial-tab]");
    const descEl = document.getElementById("testimonial-category-desc");
    const trackEl = document.getElementById("testimonial-track");
    const dotsEl = document.getElementById("testimonial-dots");
    const counterEl = document.getElementById("testimonial-counter");
    const prevBtn = document.getElementById("testimonial-prev");
    const nextBtn = document.getElementById("testimonial-next");
    const stageEl = document.getElementById("testimonial-stage");

    let data = classifyManifest(FALLBACK_MANIFEST);
    let activeCategory = "pc";
    let activeIndex = 0;

    // Lightbox elements
    let lbEl = null;
    let lbImg = null;
    let lbCounter = null;
    let lbBadge = null;
    let lbLastFocus = null;

    function tr(key, fallback) {
      if (window.CJR && window.CJR.i18n && typeof window.CJR.i18n.t === "function") {
        const val = window.CJR.i18n.t(key);
        if (val !== null && val !== undefined) return val;
      }
      return fallback;
    }

    function getItems() {
      return data[activeCategory] || [];
    }

    function getPerView() {
      if (window.innerWidth >= 1024) return 3;
      if (window.innerWidth >= 640) return 2;
      return 1;
    }

    function getMaxIndex() {
      const items = getItems();
      return Math.max(0, items.length - getPerView());
    }

    function updateDescription() {
      if (!descEl) return;
      if (activeCategory === "pc") {
        descEl.textContent = tr(
          "testimonials.pc.desc",
          "Bimbingan dan sokongan bersama pengguna STiM, daripada pertanyaan awal sehingga penyelesaian masalah."
        );
      } else {
        descEl.textContent = tr(
          "testimonials.yb.desc",
          "Pengalaman sebenar warga pendidik yang berjaya menghasilkan jadual waktu sekolah menggunakan STiM."
        );
      }
    }

    function renderSlides() {
      if (!trackEl) return;
      const items = getItems();
      const altPrefix =
        activeCategory === "pc"
          ? tr("testimonials.pc.alt", "Perbualan sokongan & konsultasi pelanggan STiM")
          : tr("testimonials.yb.alt", "Maklum balas kejayaan pengguna STiM");

      trackEl.innerHTML = items
        .map(
          (item, idx) => `
          <div class="testimonial-slide">
            <button
              type="button"
              class="testimonial-card"
              data-testimonial-zoom="${idx}"
              aria-label="${altPrefix} #${idx + 1}"
            >
              <div class="testimonial-card__frame">
                <img
                  src="${item.src}"
                  alt="${altPrefix} #${idx + 1}"
                  width="${item.width || 960}"
                  height="${item.height || 1600}"
                  loading="lazy"
                  decoding="async"
                  class="testimonial-card__img"
                />
              </div>
              <span class="testimonial-card__zoom-hint" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
              </span>
            </button>
          </div>
        `
        )
        .join("");

      activeIndex = 0;
      renderDots();
      updatePosition();
    }

    function renderDots() {
      if (!dotsEl) return;
      const maxIdx = getMaxIndex();
      const totalPages = maxIdx + 1;
      if (totalPages <= 1) {
        dotsEl.innerHTML = "";
        return;
      }
      dotsEl.innerHTML = Array.from({ length: totalPages }, (_, i) => {
        const active = i === activeIndex;
        return `<button type="button" class="testimonial-dot ${active ? "is-active" : ""}" data-testimonial-dot="${i}" aria-label="Slide ${i + 1}" aria-selected="${active ? "true" : "false"}"></button>`;
      }).join("");
    }

    function updatePosition() {
      const items = getItems();
      const maxIdx = getMaxIndex();
      activeIndex = Math.max(0, Math.min(activeIndex, maxIdx));

      if (trackEl) {
        const perView = getPerView();
        const stepPct = 100 / perView;
        trackEl.style.transform = `translate3d(-${activeIndex * stepPct}%, 0, 0)`;
      }

      if (counterEl) {
        counterEl.textContent = `${activeIndex + 1} / ${maxIdx + 1}`;
      }

      if (prevBtn) prevBtn.disabled = activeIndex <= 0;
      if (nextBtn) nextBtn.disabled = activeIndex >= maxIdx;

      if (dotsEl) {
        dotsEl.querySelectorAll(".testimonial-dot").forEach((dot, i) => {
          const active = i === activeIndex;
          dot.classList.toggle("is-active", active);
          dot.setAttribute("aria-selected", active ? "true" : "false");
        });
      }
    }

    function setCategory(cat) {
      if (cat !== "pc" && cat !== "yb") return;
      activeCategory = cat;
      tabButtons.forEach((btn) => {
        const isActive = btn.getAttribute("data-testimonial-tab") === cat;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-selected", isActive ? "true" : "false");
      });
      updateDescription();
      renderSlides();
    }

    // Enlarged Lightbox
    let lbIndex = 0;

    function ensureLightbox() {
      if (lbEl) return lbEl;
      lbEl = document.createElement("div");
      lbEl.className = "cjr-lightbox";
      lbEl.setAttribute("role", "dialog");
      lbEl.setAttribute("aria-modal", "true");
      lbEl.setAttribute("aria-hidden", "true");
      lbEl.innerHTML = `
        <div class="cjr-lightbox__backdrop" data-tlb-close></div>
        <div class="cjr-lightbox__dialog cjr-lightbox__dialog--testimonial">
          <div class="cjr-lightbox__topbar">
            <div class="cjr-lightbox__meta">
              <span class="cjr-lightbox__product" data-tlb-badge>STiM</span>
            </div>
            <div class="cjr-lightbox__actions">
              <span class="cjr-lightbox__counter" data-tlb-counter></span>
              <button type="button" class="cjr-lightbox__close" data-tlb-close aria-label="Tutup">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
          <div class="cjr-lightbox__stage">
            <button type="button" class="cjr-carousel__btn cjr-carousel__btn--prev cjr-lightbox__nav" data-tlb-prev aria-label="Sebelumnya">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
            <img class="cjr-lightbox__img" data-tlb-img alt="" />
            <button type="button" class="cjr-carousel__btn cjr-carousel__btn--next cjr-lightbox__nav" data-tlb-next aria-label="Seterusnya">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(lbEl);
      lbImg = lbEl.querySelector("[data-tlb-img]");
      lbCounter = lbEl.querySelector("[data-tlb-counter]");
      lbBadge = lbEl.querySelector("[data-tlb-badge]");

      lbEl.addEventListener("click", function (e) {
        if (e.target.closest("[data-tlb-close]")) {
          closeLightbox();
        } else if (e.target.closest("[data-tlb-prev]")) {
          lbIndex -= 1;
          updateLightbox();
        } else if (e.target.closest("[data-tlb-next]")) {
          lbIndex += 1;
          updateLightbox();
        }
      });

      return lbEl;
    }

    function updateLightbox() {
      const items = getItems();
      if (!items.length || !lbEl) return;
      lbIndex = ((lbIndex % items.length) + items.length) % items.length;
      const item = items[lbIndex];
      if (lbImg) {
        lbImg.src = item.src;
        lbImg.alt =
          activeCategory === "pc"
            ? tr("testimonials.pc.alt", "Perbualan sokongan & konsultasi pelanggan STiM")
            : tr("testimonials.yb.alt", "Maklum balas kejayaan pengguna STiM");
      }
      if (lbCounter) lbCounter.textContent = `${lbIndex + 1} / ${items.length}`;
      if (lbBadge) {
        lbBadge.textContent =
          activeCategory === "pc"
            ? tr("testimonials.tab.pc", "Sokongan & Konsultasi")
            : tr("testimonials.tab.yb", "Kisah Kejayaan");
      }
    }

    function openLightbox(idx) {
      ensureLightbox();
      lbLastFocus = document.activeElement;
      lbIndex = idx;
      updateLightbox();
      lbEl.classList.add("is-open");
      lbEl.setAttribute("aria-hidden", "false");
      document.body.classList.add("nav-open");
      const closeBtn = lbEl.querySelector(".cjr-lightbox__close");
      if (closeBtn) closeBtn.focus();
    }

    function closeLightbox() {
      if (!lbEl || !lbEl.classList.contains("is-open")) return;
      lbEl.classList.remove("is-open");
      lbEl.setAttribute("aria-hidden", "true");
      document.body.classList.remove("nav-open");
      if (lbLastFocus && typeof lbLastFocus.focus === "function") {
        lbLastFocus.focus();
      }
    }

    // Event bindings
    tabButtons.forEach((btn) => {
      btn.addEventListener("click", function () {
        setCategory(btn.getAttribute("data-testimonial-tab"));
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        activeIndex -= 1;
        updatePosition();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        activeIndex += 1;
        updatePosition();
      });
    }

    if (dotsEl) {
      dotsEl.addEventListener("click", function (e) {
        const dot = e.target.closest("[data-testimonial-dot]");
        if (!dot) return;
        activeIndex = parseInt(dot.getAttribute("data-testimonial-dot") || "0", 10);
        updatePosition();
      });
    }

    if (trackEl) {
      trackEl.addEventListener("click", function (e) {
        const card = e.target.closest("[data-testimonial-zoom]");
        if (!card) return;
        const idx = parseInt(card.getAttribute("data-testimonial-zoom") || "0", 10);
        openLightbox(idx);
      });
    }

    // Touch Swipe Support on Mobile
    if (stageEl) {
      let touchStartX = 0;
      let touchStartY = 0;
      stageEl.addEventListener(
        "touchstart",
        function (e) {
          if (e.touches.length !== 1) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        },
        { passive: true }
      );
      stageEl.addEventListener(
        "touchend",
        function (e) {
          if (!e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            activeIndex += dx < 0 ? 1 : -1;
            updatePosition();
          }
        },
        { passive: true }
      );
    }

    document.addEventListener("keydown", function (e) {
      if (!lbEl || !lbEl.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        lbIndex -= 1;
        updateLightbox();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        lbIndex += 1;
        updateLightbox();
      }
    });

    window.addEventListener("resize", function () {
      renderDots();
      updatePosition();
    });

    document.addEventListener("cjr:langchange", function () {
      updateDescription();
    });

    // Initial render + async manifest refresh for scalability
    updateDescription();
    renderSlides();

    fetch(MANIFEST_URL, { cache: "no-cache" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json) return;
        const parsed = classifyManifest(json);
        if (parsed.pc.length || parsed.yb.length) {
          data = parsed;
          renderSlides();
        }
      })
      .catch(() => {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTestimonials);
  } else {
    initTestimonials();
  }
})();
