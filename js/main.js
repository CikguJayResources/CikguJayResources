/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — MAIN INTERACTIONS, KPI COUNTERS, ACCORDION & EMAIL
 * ==========================================================================
 */

(function () {
  "use strict";

  const PRIMARY_EMAIL = "jaypah2@gmail.com";
  const CC_EMAIL = "ahmedbaihaki01@gmail.com";
  const TELEGRAM_URL = "https://t.me/+88J_rELDVDQ2MTQ1";
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function tr(key, fallback) {
    if (window.CJR && window.CJR.i18n && typeof window.CJR.i18n.t === "function") {
      const val = window.CJR.i18n.t(key);
      if (val !== null && val !== undefined) return val;
    }
    return fallback;
  }

  /* --------------------------------------------------------------------------
     1. Accessible FAQ Accordion (with cross-browser .is-open on .faq-item)
     -------------------------------------------------------------------------- */
  function initFaqAccordion() {
    const triggers = document.querySelectorAll(".faq-trigger");
    if (!triggers.length) return;

    // Sync initial .faq-item.is-open state for browsers without :has()
    triggers.forEach((trigger) => {
      const item = trigger.closest(".faq-item");
      if (item && trigger.getAttribute("aria-expanded") === "true") {
        item.classList.add("is-open");
      }
    });

    triggers.forEach((trigger) => {
      trigger.addEventListener("click", function () {
        const isExpanded = trigger.getAttribute("aria-expanded") === "true";
        const panelId = trigger.getAttribute("aria-controls");
        const panel = panelId ? document.getElementById(panelId) : null;
        const item = trigger.closest(".faq-item");

        const parentAccordion = trigger.closest(".faq-accordion");
        if (parentAccordion && !isExpanded) {
          parentAccordion.querySelectorAll(".faq-trigger").forEach((other) => {
            if (other !== trigger) {
              other.setAttribute("aria-expanded", "false");
              const otherPanelId = other.getAttribute("aria-controls");
              const otherPanel = otherPanelId ? document.getElementById(otherPanelId) : null;
              if (otherPanel) otherPanel.classList.remove("is-open");
              const otherItem = other.closest(".faq-item");
              if (otherItem) otherItem.classList.remove("is-open");
            }
          });
        }

        const nextState = !isExpanded;
        trigger.setAttribute("aria-expanded", nextState ? "true" : "false");
        if (panel) panel.classList.toggle("is-open", nextState);
        if (item) item.classList.toggle("is-open", nextState);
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
        threshold: 0.05
      }
    );

    elements.forEach((el) => observer.observe(el));
  }

  /* --------------------------------------------------------------------------
     3. Smooth KPI Metric Count-Up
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
     5. One-Tap Copy Email Buttons on Contact Page
     -------------------------------------------------------------------------- */
  function initCopyEmailButtons() {
    const buttons = document.querySelectorAll("[data-copy-email]");
    if (!buttons.length) return;

    buttons.forEach((btn) => {
      btn.addEventListener("click", async function () {
        const email = btn.getAttribute("data-copy-email");
        if (!email) return;

        let copied = false;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          try {
            await navigator.clipboard.writeText(email);
            copied = true;
          } catch (_) {
            copied = false;
          }
        }

        if (!copied) {
          const temp = document.createElement("textarea");
          temp.value = email;
          temp.setAttribute("readonly", "");
          temp.style.position = "fixed";
          temp.style.opacity = "0";
          document.body.appendChild(temp);
          temp.select();
          try {
            copied = document.execCommand("copy");
          } catch (_) {
            copied = false;
          }
          document.body.removeChild(temp);
        }

        const labelEl = btn.querySelector("span") || btn;
        const originalText = tr("contactPage.copy", "Salin");
        labelEl.textContent = copied
          ? tr("contactPage.copied", "Disalin!")
          : email;
        btn.classList.toggle("is-copied", copied);

        window.setTimeout(() => {
          labelEl.textContent = tr("contactPage.copy", originalText);
          btn.classList.remove("is-copied");
        }, 2000);
      });
    });
  }

  /* --------------------------------------------------------------------------
     6. Real HTTP Contact Form Delivery, Validation, Loading & Error Handling
     Never displays success unless the server explicitly accepts submission.
     -------------------------------------------------------------------------- */
  function initContactForm() {
    const form = document.getElementById("cjr-contact-form");
    if (!form) return;

    const nameInput = document.getElementById("inquiry-name");
    const emailInput = document.getElementById("inquiry-email");
    const subjectSelect = document.getElementById("inquiry-topic");
    const messageInput = document.getElementById("inquiry-message");
    const submitBtn = document.getElementById("contact-submit-btn");
    const submitLabel = submitBtn ? submitBtn.querySelector(".btn-label") : null;
    const feedbackEl = document.getElementById("contact-form-feedback");

    const params = new URLSearchParams(window.location.search);
    const productParam = params.get("product");
    const topicParam = params.get("topic");
    let userEditedMessage = false;
    let isSubmitting = false;

    function setFieldError(input, errId, msg) {
      const errEl = document.getElementById(errId);
      if (input) {
        input.setAttribute("aria-invalid", msg ? "true" : "false");
        input.classList.toggle("is-invalid", Boolean(msg));
      }
      if (errEl) {
        errEl.textContent = msg || "";
      }
    }

    function clearAllFieldErrors() {
      setFieldError(nameInput, "err-inquiry-name", "");
      setFieldError(emailInput, "err-inquiry-email", "");
      setFieldError(messageInput, "err-inquiry-message", "");
    }

    function validateFields() {
      let firstInvalid = null;
      const nameVal = (nameInput?.value || "").trim();
      const emailVal = (emailInput?.value || "").trim();
      const msgVal = (messageInput?.value || "").trim();

      if (nameVal.length < 2) {
        setFieldError(
          nameInput,
          "err-inquiry-name",
          tr("contactPage.form.errName", "Sila masukkan nama penuh atau nama sekolah (sekurang-kurangnya 2 aksara).")
        );
        firstInvalid = firstInvalid || nameInput;
      } else {
        setFieldError(nameInput, "err-inquiry-name", "");
      }

      if (!EMAIL_REGEX.test(emailVal)) {
        setFieldError(
          emailInput,
          "err-inquiry-email",
          tr("contactPage.form.errEmail", "Sila masukkan alamat e-mel yang sah (cth: nama@moe-dl.edu.my).")
        );
        firstInvalid = firstInvalid || emailInput;
      } else {
        setFieldError(emailInput, "err-inquiry-email", "");
      }

      if (msgVal.length < 10) {
        setFieldError(
          messageInput,
          "err-inquiry-message",
          tr("contactPage.form.errMessage", "Sila tulis mesej sekurang-kurangnya 10 aksara supaya kami dapat membantu dengan tepat.")
        );
        firstInvalid = firstInvalid || messageInput;
      } else {
        setFieldError(messageInput, "err-inquiry-message", "");
      }

      return {
        valid: !firstInvalid,
        firstInvalid,
        values: { name: nameVal, email: emailVal, message: msgVal }
      };
    }

    function setLoadingState(loading) {
      isSubmitting = loading;
      if (!submitBtn) return;
      submitBtn.disabled = loading;
      submitBtn.classList.toggle("is-loading", loading);
      submitBtn.setAttribute("aria-busy", loading ? "true" : "false");
      if (submitLabel) {
        submitLabel.textContent = loading
          ? tr("contactPage.form.sending", "Menghantar pertanyaan...")
          : tr("contactPage.form.submit", "Hantar Pertanyaan");
      }
    }

    function showFeedback(variant, htmlContent) {
      if (!feedbackEl) return;
      feedbackEl.classList.remove(
        "is-visible",
        "form-feedback--success",
        "form-feedback--error",
        "form-feedback--warning"
      );
      feedbackEl.innerHTML = htmlContent;
      feedbackEl.classList.add("is-visible", `form-feedback--${variant}`);
    }

    function buildMailtoFallback(name, email, topic, message) {
      const mailSubject = encodeURIComponent(`[Cikgu Jay Resources] ${topic} — ${name}`);
      const mailBody = encodeURIComponent(
        `Nama / Name: ${name}\nE-mel / Email: ${email}\nTopik / Topic: ${topic}\n\nMesej / Message:\n${message}`
      );
      return `mailto:${PRIMARY_EMAIL}?cc=${encodeURIComponent(CC_EMAIL)}&subject=${mailSubject}&body=${mailBody}`;
    }

    [
      [nameInput, "err-inquiry-name"],
      [emailInput, "err-inquiry-email"],
      [messageInput, "err-inquiry-message"]
    ].forEach(([input, errId]) => {
      if (!input) return;
      input.addEventListener("input", function () {
        if (input === messageInput) userEditedMessage = true;
        if (input.classList.contains("is-invalid")) {
          setFieldError(input, errId, "");
        }
      });
    });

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
        const prefix = tr("contactPage.form.prefill", "");
        messageInput.value = `${prefix}${locProd.name} (${locProd.fullName}).`;
      }
    }

    if (productParam) {
      applyProductPrefill();
      document.addEventListener("cjr:langchange", applyProductPrefill);
    } else if (topicParam && subjectSelect) {
      if (topicParam === "notify") subjectSelect.value = "upcoming";
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (isSubmitting) return;

      // Honeypot check: silently ignore automated bot fills
      const honey = form.querySelector('input[name="botcheck"]');
      if (honey && honey.checked) return;

      const check = validateFields();
      if (!check.valid) {
        if (check.firstInvalid) check.firstInvalid.focus();
        showFeedback(
          "error",
          `<strong>${tr("contactPage.form.errValidationTitle", "Sila semak maklumat borang.")}</strong> ${tr("contactPage.form.errValidationBody", "Lengkapkan ruangan bertanda merah sebelum menghantar.")}`
        );
        return;
      }

      const { name, email, message } = check.values;
      const topic = subjectSelect
        ? subjectSelect.options[subjectSelect.selectedIndex].text
        : "Pertanyaan STiM";
      const endpoint =
        (window.CJR_CONTACT_ENDPOINT && String(window.CJR_CONTACT_ENDPOINT).trim()) ||
        form.getAttribute("data-endpoint") ||
        "";
      const accessKey =
        (window.CJR_WEB3FORMS_KEY && String(window.CJR_WEB3FORMS_KEY).trim()) ||
        (form.getAttribute("data-access-key") || "").trim();
      const ccTarget = form.getAttribute("data-cc") || CC_EMAIL;
      const fallbackMailto = buildMailtoFallback(name, email, topic, message);

      if (!endpoint || (endpoint.includes("web3forms.com") && !accessKey)) {
        showFeedback(
          "warning",
          `<strong>${tr("contactPage.form.errConfigTitle", "Penghantaran borang belum dikonfigurasi.")}</strong> <a href="${fallbackMailto}">${tr("contactPage.form.fallbackMail", "Buka aplikasi e-mel")}</a> ${tr("contactPage.form.orTelegram", "atau hubungi")} <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer">Telegram Rasmi STiM</a>.`
        );
        return;
      }

      setLoadingState(true);
      if (feedbackEl) feedbackEl.classList.remove("is-visible");

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);

      try {
        const payload = endpoint.includes("web3forms.com")
          ? {
              access_key: accessKey,
              subject: `[Cikgu Jay Resources] ${topic} — ${name}`,
              from_name: "Cikgu Jay Resources",
              name,
              email,
              topic,
              message: `${message}\n\n---\nCC Rujukan: ${ccTarget}`,
              botcheck: false
            }
          : {
              name,
              email,
              topic,
              message,
              _replyto: email,
              _cc: ccTarget,
              _subject: `[Cikgu Jay Resources] ${topic} — ${name}`
            };

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json"
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        window.clearTimeout(timeoutId);

        let data = null;
        try {
          data = await response.json();
        } catch (_) {
          data = null;
        }

        const accepted =
          response.ok &&
          data !== null &&
          (data.success === true || String(data.success).toLowerCase() === "true");

        if (accepted) {
          form.reset();
          userEditedMessage = false;
          clearAllFieldErrors();
          showFeedback(
            "success",
            `<strong>${tr("contactPage.form.successTitle", "Pertanyaan anda berjaya dihantar!")}</strong> ${tr("contactPage.form.successBody", "Mesej telah diterima oleh meja sokongan STiM (jaypah2@gmail.com & ahmedbaihaki01@gmail.com). Kami akan membalas dalam 1–2 hari bekerja.")}`
          );
          return;
        }

        const serverMsg = data && data.message ? String(data.message) : "";
        const needsActivation = /activate|activation|confirm/i.test(serverMsg);

        if (needsActivation) {
          showFeedback(
            "warning",
            `<strong>${tr("contactPage.form.activationTitle", "Pengaktifan sekali sahaja diperlukan oleh pentadbir.")}</strong> ${tr("contactPage.form.activationBody", "Pautan pengaktifan telah dihantar ke jaypah2@gmail.com. Buat sementara waktu, anda boleh")} <a href="${fallbackMailto}">${tr("contactPage.form.fallbackMail", "hantar melalui aplikasi e-mel")}</a> ${tr("contactPage.form.orTelegram", "atau hubungi")} <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer">Telegram Rasmi STiM</a>.`
          );
        } else {
          showFeedback(
            "error",
            `<strong>${tr("contactPage.form.errSendTitle", "Penghantaran gagal diterima pelayan.")}</strong> ${tr("contactPage.form.errSendBody", "Sila cuba lagi sebentar lagi, atau gunakan")} <a href="${fallbackMailto}">${tr("contactPage.form.fallbackMail", "aplikasi e-mel terus")}</a> ${tr("contactPage.form.orTelegram", "atau hubungi")} <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer">Telegram Rasmi STiM</a>.`
          );
        }
      } catch (err) {
        window.clearTimeout(timeoutId);
        const isTimeout = err && err.name === "AbortError";
        const reason = isTimeout
          ? tr("contactPage.form.errTimeout", "Sambungan tamat masa (timeout). Sila semak internet anda dan cuba lagi.")
          : tr("contactPage.form.errNetwork", "Tidak dapat menghubungi pelayan e-mel buat masa ini. Sila semak sambungan internet anda.");
        showFeedback(
          "error",
          `<strong>${tr("contactPage.form.errSendTitle", "Penghantaran gagal.")}</strong> ${reason} ${tr("contactPage.form.errFallbackLead", "Sebagai alternatif, anda boleh")} <a href="${fallbackMailto}">${tr("contactPage.form.fallbackMail", "buka aplikasi e-mel")}</a> ${tr("contactPage.form.orTelegram", "atau hubungi")} <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer">Telegram Rasmi STiM</a>.`
        );
      } finally {
        setLoadingState(false);
      }
    });
  }

  /* --------------------------------------------------------------------------
     7. Bootstrap Page Modules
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
    initCopyEmailButtons();
    initContactForm();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})();
