/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — MAIN INTERACTIONS, KPI COUNTERS, ACCORDION & FORMS
 * ==========================================================================
 */

(function () {
  "use strict";

  const SUPPORT_EMAILS = "jaypah2@gmail.com,ahmedbaihaki01@gmail.com";

  /* --------------------------------------------------------------------------
     1. Accessible FAQ Accordion
     -------------------------------------------------------------------------- */
  function initFaqAccordion() {
    const triggers = document.querySelectorAll(".faq-trigger");
    if (!triggers.length) return;

    triggers.forEach((trigger) => {
      trigger.addEventListener("click", function () {
        const isExpanded = trigger.getAttribute("aria-expanded") === "true";
        const panelId = trigger.getAttribute("aria-controls");
        const panel = panelId ? document.getElementById(panelId) : null;

        const parentAccordion = trigger.closest(".faq-accordion");
        if (parentAccordion && !isExpanded) {
          parentAccordion.querySelectorAll(".faq-trigger").forEach((other) => {
            if (other !== trigger) {
              other.setAttribute("aria-expanded", "false");
              const otherPanelId = other.getAttribute("aria-controls");
              const otherPanel = otherPanelId ? document.getElementById(otherPanelId) : null;
              if (otherPanel) otherPanel.classList.remove("is-open");
            }
          });
        }

        trigger.setAttribute("aria-expanded", !isExpanded ? "true" : "false");
        if (panel) {
          panel.classList.toggle("is-open", !isExpanded);
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
     2. Subtle Scroll Reveal (Respects prefers-reduced-motion)
     -------------------------------------------------------------------------- */
  function initScrollReveal() {
    const elements = document.querySelectorAll(".reveal");
    if (!elements.length) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: "0px 0px -30px 0px",
        threshold: 0.06
      }
    );

    elements.forEach((el) => observer.observe(el));
  }

  /* --------------------------------------------------------------------------
     3. Smooth KPI Metric Count-Up (Lucif AI Metric Strip Motion)
     -------------------------------------------------------------------------- */
  function initKpiCounters() {
    const counters = document.querySelectorAll("[data-kpi-target]");
    if (!counters.length) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion || !("IntersectionObserver" in window)) {
      return;
    }

    function animateCounter(el) {
      const target = parseInt(el.getAttribute("data-kpi-target"), 10);
      if (Number.isNaN(target) || target <= 0) return;

      const duration = 900;
      const startTime = performance.now();

      function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = String(Math.round(target * eased));
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          el.textContent = String(target);
        }
      }

      requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.35 }
    );

    counters.forEach((el) => observer.observe(el));
  }

  /* --------------------------------------------------------------------------
     4. Bento Screenshot Preview Delegation -> Fullscreen STiM Lightbox
     -------------------------------------------------------------------------- */
  function initBentoSlidePreviews() {
    document.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-open-slide]");
      if (!btn) return;
      const slideIndex = parseInt(btn.getAttribute("data-open-slide") || "0", 10);
      if (window.CJR && typeof window.CJR.openLightbox === "function") {
        window.CJR.openLightbox("stim", Number.isNaN(slideIndex) ? 0 : slideIndex);
      }
    });
  }

  /* --------------------------------------------------------------------------
     5. Bilingual Dual-Email Contact & Licensing Form Handler
     -------------------------------------------------------------------------- */
  function initContactForm() {
    const form = document.getElementById("cjr-contact-form");
    if (!form) return;

    const subjectSelect = document.getElementById("inquiry-topic");
    const messageInput = document.getElementById("inquiry-message");
    const feedbackEl = document.getElementById("contact-form-feedback");

    const params = new URLSearchParams(window.location.search);
    const productParam = params.get("product");
    const topicParam = params.get("topic");
    let userEditedMessage = false;

    if (messageInput) {
      messageInput.addEventListener("input", function () {
        userEditedMessage = true;
      });
    }

    function applyProductPrefill() {
      if (!productParam || !window.CJR || typeof window.CJR.getProductById !== "function") {
        return;
      }
      const rawProd = window.CJR.getProductById(productParam);
      if (!rawProd) return;
      if (subjectSelect) subjectSelect.value = "licensing";

      if (messageInput && !userEditedMessage) {
        const locProd = window.CJR.getLocalizedProduct
          ? window.CJR.getLocalizedProduct(rawProd)
          : rawProd;
        const prefix =
          window.CJR.i18n && window.CJR.i18n.t
            ? window.CJR.i18n.t("contactPage.form.prefill")
            : "";
        messageInput.value = `${prefix}${locProd.name} (${locProd.fullName}).`;
      }
    }

    if (productParam) {
      applyProductPrefill();
      document.addEventListener("cjr:langchange", applyProductPrefill);
    } else if (topicParam && subjectSelect) {
      if (topicParam === "notify") subjectSelect.value = "upcoming";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const name = (document.getElementById("inquiry-name")?.value || "").trim();
      const email = (document.getElementById("inquiry-email")?.value || "").trim();
      const topic = subjectSelect
        ? subjectSelect.options[subjectSelect.selectedIndex].text
        : "Inquiry";
      const message = (messageInput?.value || "").trim();

      if (!name || !email || !message) return;

      const mailSubject = encodeURIComponent(`[Cikgu Jay Resources] ${topic} — ${name}`);
      const mailBody = encodeURIComponent(
        `Nama / Name: ${name}\nE-mel / Email: ${email}\nTopik / Topic: ${topic}\n\nMesej / Message:\n${message}`
      );
      const mailtoUrl = `mailto:${SUPPORT_EMAILS}?subject=${mailSubject}&body=${mailBody}`;

      if (feedbackEl) {
        const i18n = window.CJR && window.CJR.i18n;
        const readyStrong = i18n ? i18n.t("contactPage.form.readyStrong") : "Draft ready.";
        const readyBody = i18n ? i18n.t("contactPage.form.readyBody") : "";
        const readyLink = i18n ? i18n.t("contactPage.form.readyLink") : "Open email";
        feedbackEl.innerHTML = `
          <strong>${readyStrong}</strong> ${readyBody}
          <a href="${mailtoUrl}" style="text-decoration: underline; font-weight: 700;">${readyLink}</a>.
        `;
        feedbackEl.classList.add("is-visible");
      }

      window.location.href = mailtoUrl;
    });
  }

  /* --------------------------------------------------------------------------
     6. Bootstrap Page Modules
     -------------------------------------------------------------------------- */
  function initApp() {
    if (window.CJR) {
      const homeGrid = document.getElementById("featured-product-grid");
      if (homeGrid) {
        window.CJR.initProductCatalog({
          gridSelector: "#featured-product-grid",
          featuredOnly: true,
          editorialShowcase: true
        });
      }

      const fullCatalogGrid = document.getElementById("full-product-grid");
      if (fullCatalogGrid) {
        window.CJR.initProductCatalog({
          gridSelector: "#full-product-grid",
          featuredOnly: false,
          editorialShowcase: true
        });
      }

      if (typeof window.CJR.initProductDetailsPage === "function") {
        window.CJR.initProductDetailsPage();
      }
    }

    initFaqAccordion();
    initScrollReveal();
    initKpiCounters();
    initBentoSlidePreviews();
    initContactForm();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})();
