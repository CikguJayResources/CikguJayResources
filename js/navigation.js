/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — NAVIGATION, ACCESSIBLE DRAWER & ANCHOR SCROLL CONTROLLER
 * ==========================================================================
 */

(function () {
  "use strict";

  function getStickyOffset() {
    const header = document.getElementById("site-header");
    return (header ? header.offsetHeight : 70) + 20;
  }

  function scrollToHash(hash, behavior) {
    if (!hash || hash === "#") return false;
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    if (!id) return false;
    const target = document.getElementById(id);
    if (!target) return false;
    const y = target.getBoundingClientRect().top + window.scrollY - getStickyOffset();
    window.scrollTo({
      top: Math.max(0, y),
      behavior: behavior || "smooth"
    });
    return true;
  }

  function initNavigation() {
    const header = document.getElementById("site-header");
    const drawer = document.getElementById("mobile-drawer");
    const floatingTg = document.querySelector(".floating-telegram--deferred");

    // 1. Sticky Scroll Elevation & Deferred Floating Telegram Pill
    function handleScroll() {
      if (header) {
        header.classList.toggle("is-scrolled", window.scrollY > 12);
      }
      if (floatingTg) {
        floatingTg.classList.toggle("is-visible", window.scrollY > 340);
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    // 2. Mobile Menu Drawer Toggle (delegated so dynamically mounted header works reliably)
    function setMenuState(open) {
      const toggleBtn = document.getElementById("nav-toggle");
      if (!toggleBtn || !drawer) return;
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
      toggleBtn.setAttribute(
        "aria-label",
        open ? "Close navigation menu" : "Open navigation menu"
      );
      drawer.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
      document.body.classList.toggle("nav-open", open);
    }

    document.addEventListener("click", function (e) {
      const toggleBtn = e.target.closest("#nav-toggle");
      if (toggleBtn) {
        const isExpanded = toggleBtn.getAttribute("aria-expanded") === "true";
        setMenuState(!isExpanded);
        return;
      }

      if (drawer && drawer.contains(e.target) && e.target.closest("a")) {
        setMenuState(false);
      }

      // Smooth sticky-offset anchor scrolling for same-page fragment links
      const anchor = e.target.closest('a[href^="#"]');
      if (anchor) {
        const href = anchor.getAttribute("href");
        if (href && href.length > 1 && document.getElementById(decodeURIComponent(href.slice(1)))) {
          e.preventDefault();
          if (window.location.hash !== href) {
            history.pushState(null, "", href);
          }
          scrollToHash(href, "smooth");
        }
      }
    });

    // Close drawer on Escape key
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer && drawer.classList.contains("is-open")) {
        setMenuState(false);
        document.getElementById("nav-toggle")?.focus();
      }
    });

    // Reset mobile drawer cleanly if viewport expands to laptop/desktop
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1024 && drawer && drawer.classList.contains("is-open")) {
        setMenuState(false);
      }
    });

    // Handle direct URL hash on page load, refresh & browser back/forward
    window.addEventListener("hashchange", function () {
      scrollToHash(window.location.hash, "smooth");
    });

    if (window.location.hash) {
      window.setTimeout(function () {
        scrollToHash(window.location.hash, "auto");
      }, 120);
      window.addEventListener("load", function () {
        window.setTimeout(function () {
          scrollToHash(window.location.hash, "auto");
        }, 200);
      });
    }
  }

  window.CJR = window.CJR || {};
  window.CJR.scrollToHash = scrollToHash;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initNavigation);
  } else {
    initNavigation();
  }
})();
