/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — CENTRALIZED PRODUCT, CAROUSEL & BILINGUAL CATALOG
 * ==========================================================================
 * OFFICIAL PRICING & DISCOUNTS (STiM EXCLUSIVE):
 * STiM (School Timetable Manager — Edisi 2026):
 * RM 299 (Diskaun 70% daripada RM 1,000 · Terhad Sehingga Januari 2027 · Beli Sekali Seumur Hidup)
 * Windows & macOS · 100% Luar Talian · Jadual Automatik 30 Saat + Modul Guru Ganti (Relif) 1-Klik
 * Versi DEMO Percuma tersedia di Google Drive.
 *
 * COPYRIGHT PROTECTION:
 * Every product slide in assets/products/* carries the embedded
 * "CikguJayResources" soft-grey 50% opacity copyright watermark.
 * ==========================================================================
 */

(function () {
  "use strict";

  const CATEGORY_LABELS = {
    "School Management Software": {
      ms: "Perisian Pengurusan Sekolah",
      en: "School Management Software"
    },
    "School Management": {
      ms: "Pengurusan Sekolah",
      en: "School Management"
    },
    "Educational Administration": {
      ms: "Pentadbiran Pendidikan",
      en: "Educational Administration"
    },
    "Upcoming Releases": {
      ms: "Akan Datang",
      en: "Upcoming Releases"
    }
  };

  const UI_STRINGS = {
    ms: {
      allCategories: "Semua",
      available: "Tersedia",
      updating: "Sedang Dikemaskini",
      updatingBtn: "Sedang Dikemaskini",
      comingSoon: "Akan Datang",
      unavailable: "Tidak Tersedia",
      priceTba: "Akan Diumumkan",
      priceFree: "Percuma",
      priceLabel: "Harga Promosi",
      statusLabel: "Status",
      targetAudienceLabel: "Sesuai Untuk",
      keyBenefitsTitle: "Kelebihan Utama",
      viewDetails: "Lihat Butiran",
      purchaseNow: "Beli Sekarang",
      notifyMe: "Maklumkan Saya",
      prevSlide: "Paparan sebelumnya",
      nextSlide: "Paparan seterusnya",
      goToSlide: "Pergi ke paparan",
      zoomSlide: "Besarkan paparan skrin",
      closeZoom: "Tutup pratonton",
      screensUnit: "paparan",
      showingCount: function (total, avail) {
        if (total === 0) return "Tiada produk ditemui";
        return `${total} produk dipaparkan (${avail} tersedia)`;
      },
      emptyTitle: "Tiada produk sepadan",
      emptyDesc: "Kosongkan carian atau pilih semua kategori.",
      resetFilters: "Papar Semua",
      notFoundTitle: "Produk Tidak Ditemui",
      notFoundDesc: "Produk ini tidak ditemui atau sedang dibangunkan.",
      backToCatalog: "Kembali ke Katalog",
      overview: "Ringkasan Produk",
      capabilities: "Kelebihan & Fungsi Utama",
      deliverables: "Pakej Pembelian",
      checkoutActiveCta: "Beli Sekarang",
      inquireLicensingCta: "Tempah / Pertanyaan Lesen",
      paymentInfoTitle: "Pembayaran & Penghantaran Digital",
      paymentActiveNote: "Transaksi selamat melalui gerbang pembayaran rasmi.",
      paymentUpdatingNote: "Perisian ini sedang dikemaskini dengan penambahbaikan baharu. Pembelian ditutup buat sementara waktu sehingga kemas kini selesai.",
      paymentPendingNote: "Integrasi pembayaran automatik (Billplz / BCL, ToyyibPay, CHIP) sedang diaktifkan. Hubungi kami untuk pembelian terus.",
      deliveryPrefix: "Penghantaran:",
      metaIdealFor: "Pengguna Sasaran",
      metaCompatibility: "Keserasian",
      metaGateways: "Gerbang Bayaran",
      relatedIndex: "Perisian Lain",
      relatedTitle: "Terokai Produk Lain",
      flagshipBadge: "Perisian Utama",
      demoBadge: "Cuba Percuma · Versi Demo Rasmi",
      demoTitle: "Cuba STiM — Demo Version Secara Percuma!",
      demoDesc: "Uji antaramuka dan fungsi sebenar STiM terus di komputer anda sebelum membeli lesen penuh.",
      demoBtn: "DAPATKAN STiM DEMO",
      demoFreeTag: "PERCUMA",
      demoNote: "Akses terus Google Drive · Muat turun pantas tanpa daftar"
    },
    en: {
      allCategories: "All",
      available: "Available",
      updating: "Under Update",
      updatingBtn: "Under Update",
      comingSoon: "Coming Soon",
      unavailable: "Unavailable",
      priceTba: "To Be Announced",
      priceFree: "Free",
      priceLabel: "Promo Price",
      statusLabel: "Status",
      targetAudienceLabel: "Ideal For",
      keyBenefitsTitle: "Key Advantages",
      viewDetails: "View Details",
      purchaseNow: "Buy Now",
      notifyMe: "Notify Me",
      prevSlide: "Previous screen",
      nextSlide: "Next screen",
      goToSlide: "Go to screen",
      zoomSlide: "Enlarge screenshot",
      closeZoom: "Close preview",
      screensUnit: "screens",
      showingCount: function (total, avail) {
        if (total === 0) return "0 products found";
        return `Showing ${total} product${total === 1 ? "" : "s"} (${avail} available)`;
      },
      emptyTitle: "No matching products",
      emptyDesc: "Clear your search or select all categories.",
      resetFilters: "Show All",
      notFoundTitle: "Product Not Found",
      notFoundDesc: "The requested product is unavailable or in development.",
      backToCatalog: "Back to Catalog",
      overview: "Product Summary",
      capabilities: "Key Advantages & Features",
      deliverables: "What You Receive",
      checkoutActiveCta: "Buy Now",
      inquireLicensingCta: "Order / Licensing Inquiry",
      paymentInfoTitle: "Payment & Digital Delivery",
      paymentActiveNote: "Processed securely via verified payment gateway.",
      paymentUpdatingNote: "This software is currently being updated with new improvements. Purchasing is temporarily closed until the update is complete.",
      paymentPendingNote: "Automated gateway checkout (Billplz / BCL, ToyyibPay, CHIP) is being activated. Contact us for direct licensing.",
      deliveryPrefix: "Delivery:",
      metaIdealFor: "Ideal For",
      metaCompatibility: "Compatibility",
      metaGateways: "Gateways",
      relatedIndex: "More Software",
      relatedTitle: "Explore Other Products",
      flagshipBadge: "Flagship Suite",
      demoBadge: "Try Free · Official Demo Version",
      demoTitle: "Try STiM — Demo Version for Free!",
      demoDesc: "Test the real STiM interface and workflow on your computer before purchasing the full license.",
      demoBtn: "GET STiM DEMO",
      demoFreeTag: "FREE",
      demoNote: "Direct Google Drive access · Instant download, no sign-up"
    }
  };

  const products = [
    {
      id: "stim",
      name: "STiM",
      category: "School Management Software",
      price: 299,
      originalPrice: 1000,
      discountPercent: 70,
      currency: "RM",
      discountLabel: {
        ms: "Diskaun 70% · Terhad Sehingga Januari 2027",
        en: "70% OFF · Limited Until January 2027"
      },
      heroBadge: {
        ms: "-70% · Hingga Jan 2027",
        en: "-70% · Until Jan 2027"
      },
      screenshot: "assets/products/stim/slide-01.jpg?v=20261211",
      image: "assets/products/stim/slide-01.jpg?v=20261211",
      images: [
        { src: "assets/products/stim/slide-01.jpg?v=20261211", caption: { ms: "STiM Edisi 2026 — Urus Jadual Sekolah & Relif Siap Automatik 30 Saat", en: "STiM 2026 Edition — Automated School Timetables & 1-Click Relief in 30 Seconds" } },
        { src: "assets/products/stim/slide-02.jpg?v=20261211", caption: { ms: "Papan Pemuka Pentadbir & Audit Kualiti ConflictChecker", en: "Admin Dashboard & ConflictChecker Quality Audit" } },
        { src: "assets/products/stim/slide-03.jpg?v=20261211", caption: { ms: "Pengurusan Profil Guru, Had Beban & Sekat Masa", en: "Teacher Profiles, Workload Caps & Blocked Slots" } },
        { src: "assets/products/stim/slide-04.jpg?v=20261211", caption: { ms: "Pengurusan Kelas, Kohort & Kapasiti Murid", en: "Class Management, Cohorts & Student Capacity" } },
        { src: "assets/products/stim/slide-05.jpg?v=20261211", caption: { ms: "Mata Pelajaran, Subjek Serentak (PI/PM, BA/BKD) & Waktu Berkembar", en: "Subjects, Concurrent Pairs (PI/PM, BA/BKD) & Double Periods" } },
        { src: "assets/products/stim/slide-06.jpg?v=20261211", caption: { ms: "Kawalan Beban Mengajar & Peruntukan Waktu PdP", en: "Teaching Workload Control & Class Period Allocations" } },
        { src: "assets/products/stim/slide-07.jpg?v=20261211", caption: { ms: "Tetapan Sekolah, Logo Rasmi, Sesi Pagi/Petang & Waktu Operasi", en: "School Profile, Official Logo, Sessions & Daily Hours" } },
        { src: "assets/products/stim/slide-08.jpg?v=20261211", caption: { ms: "Slot Masa Fleksibel, Dwi-Loceng, PKR 15 Minit & Rehat Berperingkat", en: "Flexible Time-Slots, Dual-Bell, 15-Min PKR & Staggered Breaks" } },
        { src: "assets/products/stim/slide-09.jpg?v=20261211", caption: { ms: "19 Kekangan Penjadualan (14 Hard Constraints Wajib & 5 Soft Constraints)", en: "19 Scheduling Constraints (14 Mandatory Hard + 5 Soft Rules)" } },
        { src: "assets/products/stim/slide-10.jpg?v=20261211", caption: { ms: "Jadual Waktu Kelas, Kolaborasi Guru & Kunci Kelas", en: "Class Timetable, Multi-Teacher Collaboration & Class Lock" } },
        { src: "assets/products/stim/slide-11.jpg?v=20261211", caption: { ms: "Master Grid Keseluruhan Sekolah Mengikut Profil Masa", en: "Whole-School Master Grid by Time Profile" } },
        { src: "assets/products/stim/slide-12.jpg?v=20261211", caption: { ms: "Jadual Guru, Tarik & Lepas (Drag & Drop), Eksport Excel & Cetakan A4", en: "Teacher Timetable, Drag & Drop, Excel Export & A4 Print" } }
      ],
      status: "available",
      featured: true,
      isFlagship: true,
      themeVariant: "navy",
      demoUrl: "https://drive.google.com/drive/folders/1BQvZ1HqFFkTlLWcPjMuRIpewvRudAHbI?usp=sharing",
      checkoutUrl: "https://cikgujayresources.bcl.my/form/stim-school-time-manager-bycikgujayresources",
      supportedGateways: "Billplz / BCL · ToyyibPay · CHIP",
      i18n: {
        ms: {
          fullName: "School Timetable Manager · Jadual Automatik & Relif 1-Klik",
          heroDesc: "Jana jadual penuh 30 saat & agih guru ganti 1-klik (Windows & macOS · 100% Luar Talian)",
          description:
            "Jana jadual waktu penuh sekolah dan guru ganti (relif) secara automatik dalam 30 saat tanpa pertindihan — 100% luar talian di Windows & macOS.",
          longDescription:
            "STiM Edisi 2026 menggabungkan enjin jadual automatik 30 saat bersama Modul Guru Ganti (Relif) 1-Klik dalam satu perisian 100% luar talian (Windows & macOS). Menyokong 19 kekangan pintar (14 wajib + 5 boleh laras), sesi pagi/petang, dwi-loceng, rehat berperingkat, PKR 15 minit, subjek serentak (PI/PM, BA/BKD), kolaborasi guru (Tasmik, ANM), gabung kelas, bilik khas, Drag & Drop + kunci slot, salinan WhatsApp Ringkas, cetakan A4 berlogo, slip relif 4-dalam-1 dan eksport Excel (.xlsx).",
          pricingNote: "Bayar sekali seumur hidup · Harga Asal RM 1,000 (Promosi RM 299 hingga Januari 2027)",
          imageAlt: "STiM Edisi 2026 — Urus Jadual Sekolah & Relif Siap Automatik 30 Saat",
          deliveryMethod: "Pautan pemasangan Windows & macOS, lesen seumur hidup dan panduan ringkas dihantar ke e-mel.",
          compatibility: "Windows & macOS (100% Luar Talian · Data Selamat)",
          tags: [
            "Jana Automatik 30 Saat",
            "Modul Relif 1-Klik",
            "100% Luar Talian (Win & Mac)",
            "Beli Sekali Seumur Hidup",
            "Sentiasa Dikemaskini"
          ],
          highlights: [
            "Jana Jadual 30 Saat (0 Pertindihan): 14 kekangan wajib, had beban, rehat berperingkat, dwi-loceng & PKR 15m.",
            "Modul Guru Ganti (Relif) 1-Klik: Skor kesesuaian adil ikut beban & sejarah ganti, salin WhatsApp & cetak slip 4-dalam-1.",
            "Subjek Serentak & Bilik Khas: Sokong PI/PM, BA/BKD, kolaborasi Tasmik/ANM, gabung kelas & kawalan makmal.",
            "Sunting Drag & Drop + Kunci Slot: Seret tukar terus pada jadual kelas atau guru dengan sejarah versi.",
            "Cetakan A4 Berlogo & Excel (.xlsx): Pek lengkap Kelas, Guru, Master Grid, Relif A4 & Slip 4-dalam-1.",
            "Beli Sekali Seumur Hidup: 100% luar talian di Windows & macOS dengan kemas kini percuma berterusan."
          ],
          deliverables: [
            "Lesen penuh STiM Edisi 2026 (Windows & macOS · 100% Luar Talian) — beli sekali seumur hidup",
            "Enjin Janaan Jadual 30 Saat (19 Kekangan Pintar) & Modul Guru Ganti (Relif) 1-Klik",
            "Kemas kini percuma berterusan mengikut keperluan sekolah",
            "Pusat Cetakan A4 berlogo sekolah (Kelas, Guru, Master Grid, Relif & Slip 4-dalam-1) + Eksport Excel (.xlsx)",
            "Panduan mula pantas & sokongan rasmi Cikgu Jay Resources (E-mel & Telegram STiM)"
          ],
          idealFor: "PK Pentadbiran, Penyelaras Jadual Waktu & Pentadbir Sekolah (SK / SMK / SJK)"
        },
        en: {
          fullName: "School Timetable Manager · Auto Timetables & 1-Click Relief",
          heroDesc: "30-sec auto timetables & 1-click relief (Windows & macOS · 100% Offline)",
          description:
            "Generate clash-free whole-school timetables and daily relief schedules automatically in 30 seconds — 100% offline on Windows & macOS.",
          longDescription:
            "STiM 2026 Edition unites a 30-second timetable engine with the 1-Click Relief Teacher Module inside one 100% offline desktop app (Windows & macOS). Handles 19 smart constraints (14 mandatory + 5 tunable), morning/afternoon sessions, dual-bell staggered breaks, 15-min PKR, concurrent pairs (PI/PM, BA/BKD), multi-teacher collaboration (Tasmik, ANM), combined classes, special rooms, Drag & Drop slot locking, one-click WhatsApp relief copy, school-logo A4 print packs, 4-in-1 relief slips, and Excel (.xlsx) export.",
          pricingNote: "One-time lifetime purchase · Normal RM 1,000 (RM 299 promo until January 2027)",
          imageAlt: "STiM 2026 Edition — Automated School Timetables & Relief in 30 Seconds",
          deliveryMethod: "Windows & macOS installer links, lifetime license, and quick-start guide sent via email.",
          compatibility: "Windows & macOS (100% Offline · Private Local Data)",
          tags: [
            "30-Sec Auto Generation",
            "1-Click Relief Module",
            "100% Offline (Win & Mac)",
            "Lifetime One-Time License",
            "Continuous Updates"
          ],
          highlights: [
            "30-Sec Smart Auto-Generator (0 Clashes): 14 hard constraints, teacher caps, dual-bell breaks & 15m PKR.",
            "1-Click Relief Module: Fair scoring by load & monthly history, instant WhatsApp copy & 4-in-1 slips.",
            "Concurrent Pairs & Special Rooms: Supports PI/PM, BA/BKD, Tasmik/ANM collaboration, combined classes & labs.",
            "Drag & Drop + Slot Locking: Swap periods directly on Class or Teacher grids with version history.",
            "School-Logo A4 & Excel (.xlsx): Full packs for Class, Teacher, Master Grid, A4 Relief & 4-in-1 Slips.",
            "One-Time Lifetime License: 100% offline on Windows & macOS with continuous free school updates."
          ],
          deliverables: [
            "Full STiM 2026 desktop license (Windows & macOS · 100% Offline) — one-time lifetime purchase",
            "30-Second Auto Timetable Engine (19 Smart Constraints) & 1-Click Relief Teacher Module",
            "Continuous free updates tailored to Malaysian school operations",
            "Official school-logo A4 Print Center (Class, Teacher, Master Grid, Relief & 4-in-1 Slips) + Excel (.xlsx)",
            "Quick-start guide & direct support from Cikgu Jay Resources (Email & Official STiM Telegram)"
          ],
          idealFor: "Senior Assistants (Admin), Timetable Coordinators & School Leaders (SK / SMK / SJK)"
        }
      }
    }
  ];

  const testimonials = [];

  /* --------------------------------------------------------------------------
     Language, Path & Escaping Helpers
     -------------------------------------------------------------------------- */

  function getLang() {
    if (window.CJR && window.CJR.i18n && typeof window.CJR.i18n.getLang === "function") {
      return window.CJR.i18n.getLang();
    }
    return document.documentElement.getAttribute("lang") === "en" ? "en" : "ms";
  }

  function getUi() {
    const lang = getLang();
    return UI_STRINGS[lang] || UI_STRINGS.ms;
  }

  function getBasePath() {
    const path = window.location.pathname.replace(/\\/g, "/");
    return path.includes("/pages/") ? "../" : "";
  }

  function getPagePath(targetPage) {
    const base = getBasePath();
    if (targetPage === "index.html") {
      return base + "index.html";
    }
    return base ? targetPage : "pages/" + targetPage;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function getLocalizedSlides(rawProduct) {
    const lang = getLang();
    const base = getBasePath();
    if (Array.isArray(rawProduct.images) && rawProduct.images.length > 0) {
      return rawProduct.images.map((item, idx) => {
        const cap =
          (item.caption && (item.caption[lang] || item.caption.ms)) ||
          `${rawProduct.name} (${idx + 1})`;
        return {
          src: base + item.src,
          caption: cap,
          alt: `${rawProduct.name} — ${cap}`
        };
      });
    }
    const fallbackSrc = base + (rawProduct.screenshot || rawProduct.image || "");
    return [
      {
        src: fallbackSrc,
        caption: rawProduct.name,
        alt: rawProduct.name
      }
    ];
  }

  function getLocalizedProduct(product) {
    const lang = getLang();
    const loc = (product.i18n && (product.i18n[lang] || product.i18n.ms)) || {};
    const catLabel =
      (CATEGORY_LABELS[product.category] && CATEGORY_LABELS[product.category][lang]) ||
      product.category;
    return {
      id: product.id,
      name: loc.displayName || product.name,
      canonicalCategory: product.category,
      categoryLabel: catLabel,
      fullName: loc.fullName || "",
      heroDesc: loc.heroDesc || loc.description || "",
      description: loc.description || "",
      longDescription: loc.longDescription || loc.description || "",
      pricingNote: loc.pricingNote || "",
      image: product.screenshot || product.image,
      imageAlt: loc.imageAlt || product.name,
      slides: getLocalizedSlides(product),
      status: product.status,
      price: product.price,
      originalPrice: product.originalPrice || null,
      discountPercent: product.discountPercent || null,
      currency: product.currency || "RM",
      discountLabel: product.discountLabel
        ? product.discountLabel[lang] || product.discountLabel.ms
        : "",
      heroBadge: product.heroBadge
        ? product.heroBadge[lang] || product.heroBadge.ms
        : "",
      isFlagship: Boolean(product.isFlagship),
      themeVariant: product.themeVariant || "default",
      checkoutUrl: product.checkoutUrl || "",
      supportedGateways: product.supportedGateways || "",
      deliveryMethod: loc.deliveryMethod || "",
      compatibility: loc.compatibility || "",
      tags: loc.tags || [],
      highlights: loc.highlights || [],
      deliverables: loc.deliverables || [],
      idealFor: loc.idealFor || ""
    };
  }

  function hasLiveCheckout(product) {
    if (product.status !== "available") return false;
    return Boolean(product.checkoutUrl && /^https?:\/\//i.test(product.checkoutUrl.trim()));
  }

  function formatPrice(product) {
    const ui = getUi();
    if (product.status === "coming-soon") {
      return ui.comingSoon;
    }
    if (product.status === "updating") {
      return ui.updating;
    }
    const curr = product.currency || "RM";
    if (typeof product.price === "number" && !Number.isNaN(product.price)) {
      if (product.price === 0) return ui.priceFree;
      return `${curr} ${product.price}`;
    }
    return ui.priceTba;
  }

  function formatPriceDisplay(rawProduct) {
    const ui = getUi();
    const lang = getLang();
    if (rawProduct.status === "coming-soon") {
      return `<div class="price-deal-wrap"><span class="price-current">${escapeHtml(ui.comingSoon)}</span></div>`;
    }
    if (rawProduct.status === "updating") {
      return `<div class="price-deal-wrap"><span class="price-current price-current--updating">${escapeHtml(ui.updating)}</span></div>`;
    }
    const curr = rawProduct.currency || "RM";
    if (typeof rawProduct.price === "number" && !Number.isNaN(rawProduct.price)) {
      if (rawProduct.price === 0) {
        return `<div class="price-deal-wrap"><span class="price-current">${escapeHtml(ui.priceFree)}</span></div>`;
      }
      const formattedCurrent = `${curr} ${rawProduct.price}`;
      if (typeof rawProduct.originalPrice === "number" && rawProduct.originalPrice > rawProduct.price) {
        const formattedOriginal = `${curr} ${rawProduct.originalPrice.toLocaleString()}`;
        const computedPct = Math.round(
          ((rawProduct.originalPrice - rawProduct.price) / rawProduct.originalPrice) * 100
        );
        const pct = rawProduct.discountPercent || computedPct;
        const discountText =
          (rawProduct.discountLabel && (rawProduct.discountLabel[lang] || rawProduct.discountLabel.ms)) ||
          (lang === "en" ? `${pct}% OFF` : `Diskaun ${pct}%`);
        return `
          <div class="price-deal-wrap">
            <div class="price-deal-figures">
              <del class="price-original">${escapeHtml(formattedOriginal)}</del>
              <span class="price-current price-current--discounted">${escapeHtml(formattedCurrent)}</span>
            </div>
            <span class="price-discount-badge">${escapeHtml(discountText)}</span>
          </div>
        `;
      }
      return `
        <div class="price-deal-wrap">
          <span class="price-current">${escapeHtml(formattedCurrent)}</span>
        </div>
      `;
    }
    return `<div class="price-deal-wrap"><span class="price-current">${escapeHtml(ui.priceTba)}</span></div>`;
  }

  function formatStatusLabel(status) {
    const ui = getUi();
    if (status === "available") return ui.available;
    if (status === "updating") return ui.updating;
    if (status === "coming-soon") return ui.comingSoon;
    return ui.unavailable;
  }

  function getCategories(includeUpcoming) {
    const set = new Set();
    products.forEach((p) => {
      if (!includeUpcoming && p.status === "coming-soon") return;
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }

  function getProductById(id) {
    return products.find((p) => p.id === id) || null;
  }

  /* --------------------------------------------------------------------------
     Interactive Product Image Carousel & Fullscreen Lightbox Engine
     -------------------------------------------------------------------------- */

  function renderProductCarousel(rawProduct, opts) {
    const options = Object.assign(
      {
        variant: "card", // "hero" | "flagship" | "card" | "pdp"
        showThumbs: false,
        eagerFirst: false
      },
      opts || {}
    );

    const ui = getUi();
    const slides = getLocalizedSlides(rawProduct);
    const total = slides.length;
    const hasMultiple = total > 1;
    const isHero = options.variant === "hero";

    const slidesHtml = slides
      .map((s, idx) => {
        const loadingAttr = options.eagerFirst && idx === 0 ? "eager" : "lazy";
        return `
          <div
            class="cjr-carousel__slide ${idx === 0 ? "is-active" : ""}"
            data-slide-index="${idx}"
            data-caption="${escapeHtml(s.caption)}"
            aria-hidden="${idx === 0 ? "false" : "true"}"
          >
            <img
              src="${escapeHtml(s.src)}"
              alt="${escapeHtml(s.alt)}"
              width="1280"
              height="760"
              loading="${loadingAttr}"
              decoding="async"
              class="cjr-carousel__img"
              data-carousel-zoom="${escapeHtml(rawProduct.id)}"
            />
          </div>
        `;
      })
      .join("");

    const controlsHtml = hasMultiple
      ? `
        <button
          type="button"
          class="cjr-carousel__btn cjr-carousel__btn--prev"
          data-carousel-prev
          aria-label="${escapeHtml(ui.prevSlide)}"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
        <button
          type="button"
          class="cjr-carousel__btn cjr-carousel__btn--next"
          data-carousel-next
          aria-label="${escapeHtml(ui.nextSlide)}"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      `
      : "";

    const dotsHtml =
      hasMultiple && !isHero
        ? `
          <div class="cjr-carousel__dots" role="tablist" aria-label="${escapeHtml(rawProduct.name)}">
            ${slides
              .map(
                (_, idx) => `
                  <button
                    type="button"
                    class="cjr-carousel__dot ${idx === 0 ? "is-active" : ""}"
                    data-carousel-dot="${idx}"
                    aria-label="${escapeHtml(ui.goToSlide)} ${idx + 1}"
                    aria-selected="${idx === 0 ? "true" : "false"}"
                  ></button>
                `
              )
              .join("")}
          </div>
        `
        : "";

    const captionBarHtml = !isHero
      ? `
        <div class="cjr-carousel__hud">
          <span class="cjr-carousel__caption" data-carousel-caption>${escapeHtml(slides[0].caption)}</span>
          <div class="cjr-carousel__hud-right">
            <span class="cjr-carousel__counter" data-carousel-counter>1 / ${total}</span>
            <button
              type="button"
              class="cjr-carousel__zoom-btn"
              data-carousel-zoom="${escapeHtml(rawProduct.id)}"
              aria-label="${escapeHtml(ui.zoomSlide)}"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="15 3 21 3 21 9"></polyline>
                <polyline points="9 21 3 21 3 15"></polyline>
                <line x1="21" y1="3" x2="14" y2="10"></line>
                <line x1="3" y1="21" x2="10" y2="14"></line>
              </svg>
            </button>
          </div>
        </div>
      `
      : `
        <span class="cjr-carousel__counter cjr-carousel__counter--hero" data-carousel-counter>1 / ${total}</span>
      `;

    const thumbsHtml =
      options.showThumbs && hasMultiple
        ? `
          <div class="cjr-carousel__thumbs" aria-label="${escapeHtml(rawProduct.name)}">
            ${slides
              .map(
                (s, idx) => `
                  <button
                    type="button"
                    class="cjr-carousel__thumb ${idx === 0 ? "is-active" : ""}"
                    data-carousel-thumb="${idx}"
                    aria-label="${escapeHtml(s.caption)}"
                  >
                    <img src="${escapeHtml(s.src)}" alt="" width="160" height="96" loading="lazy" decoding="async" />
                  </button>
                `
              )
              .join("")}
          </div>
        `
        : "";

    return `
      <div
        class="cjr-carousel cjr-carousel--${escapeHtml(options.variant)}"
        data-cjr-carousel
        data-product-id="${escapeHtml(rawProduct.id)}"
        data-active-index="0"
        data-total-slides="${total}"
        tabindex="0"
        role="region"
        aria-roledescription="carousel"
        aria-label="${escapeHtml(rawProduct.name)}"
      >
        <div class="cjr-carousel__stage">
          <div class="cjr-carousel__track" data-carousel-track>
            ${slidesHtml}
          </div>
          ${captionBarHtml}
          ${controlsHtml}
          ${dotsHtml}
        </div>
        ${thumbsHtml}
      </div>
    `;
  }

  function setCarouselSlide(carouselEl, nextIndex) {
    if (!carouselEl) return;
    const total = parseInt(carouselEl.getAttribute("data-total-slides") || "1", 10);
    if (total <= 1) return;

    const normalized = ((nextIndex % total) + total) % total;
    carouselEl.setAttribute("data-active-index", String(normalized));

    const track = carouselEl.querySelector("[data-carousel-track]");
    if (track) {
      track.style.transform = `translate3d(-${normalized * 100}%, 0, 0)`;
    }

    const slides = carouselEl.querySelectorAll(".cjr-carousel__slide");
    let activeCaption = "";
    slides.forEach((slide, idx) => {
      const active = idx === normalized;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      if (active) {
        activeCaption = slide.getAttribute("data-caption") || "";
      }
    });

    const counterEl = carouselEl.querySelector("[data-carousel-counter]");
    if (counterEl) {
      counterEl.textContent = `${normalized + 1} / ${total}`;
    }

    const captionEl = carouselEl.querySelector("[data-carousel-caption]");
    if (captionEl && activeCaption) {
      captionEl.textContent = activeCaption;
    }

    carouselEl.querySelectorAll("[data-carousel-dot]").forEach((dot, idx) => {
      const active = idx === normalized;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", active ? "true" : "false");
    });

    carouselEl.querySelectorAll("[data-carousel-thumb]").forEach((thumb, idx) => {
      const active = idx === normalized;
      thumb.classList.toggle("is-active", active);
      if (active && typeof thumb.scrollIntoView === "function") {
        const parent = thumb.parentElement;
        if (parent) {
          const targetLeft = thumb.offsetLeft - parent.clientWidth / 2 + thumb.clientWidth / 2;
          parent.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
        }
      }
    });
  }

  /* Lightbox Modal State */
  let lightboxEl = null;
  let lightboxState = { productId: null, index: 0 };
  let lastFocusedElement = null;

  function ensureLightbox() {
    if (lightboxEl) return lightboxEl;
    lightboxEl = document.createElement("div");
    lightboxEl.className = "cjr-lightbox";
    lightboxEl.setAttribute("role", "dialog");
    lightboxEl.setAttribute("aria-modal", "true");
    lightboxEl.setAttribute("aria-hidden", "true");
    lightboxEl.innerHTML = `
      <div class="cjr-lightbox__backdrop" data-lightbox-close></div>
      <div class="cjr-lightbox__dialog">
        <div class="cjr-lightbox__topbar">
          <div class="cjr-lightbox__meta">
            <span class="cjr-lightbox__product" data-lb-product></span>
            <span class="cjr-lightbox__caption" data-lb-caption></span>
          </div>
          <div class="cjr-lightbox__actions">
            <span class="cjr-lightbox__counter" data-lb-counter></span>
            <button type="button" class="cjr-lightbox__close" data-lightbox-close aria-label="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
        <div class="cjr-lightbox__stage">
          <button type="button" class="cjr-carousel__btn cjr-carousel__btn--prev cjr-lightbox__nav" data-lb-prev>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
          <img class="cjr-lightbox__img" data-lb-img alt="" />
          <button type="button" class="cjr-carousel__btn cjr-carousel__btn--next cjr-lightbox__nav" data-lb-next>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(lightboxEl);
    return lightboxEl;
  }

  function updateLightboxView() {
    if (!lightboxEl || !lightboxState.productId) return;
    const raw = getProductById(lightboxState.productId);
    if (!raw) return;
    const ui = getUi();
    const slides = getLocalizedSlides(raw);
    const total = slides.length;
    const idx = ((lightboxState.index % total) + total) % total;
    lightboxState.index = idx;
    const slide = slides[idx];

    const prodEl = lightboxEl.querySelector("[data-lb-product]");
    const capEl = lightboxEl.querySelector("[data-lb-caption]");
    const cntEl = lightboxEl.querySelector("[data-lb-counter]");
    const imgEl = lightboxEl.querySelector("[data-lb-img]");
    const closeBtn = lightboxEl.querySelector(".cjr-lightbox__close");
    const prevBtn = lightboxEl.querySelector("[data-lb-prev]");
    const nextBtn = lightboxEl.querySelector("[data-lb-next]");

    if (prodEl) prodEl.textContent = raw.name;
    if (capEl) capEl.textContent = slide.caption;
    if (cntEl) cntEl.textContent = `${idx + 1} / ${total}`;
    if (imgEl) {
      imgEl.src = slide.src;
      imgEl.alt = slide.alt;
    }
    if (closeBtn) closeBtn.setAttribute("aria-label", ui.closeZoom);
    if (prevBtn) {
      prevBtn.setAttribute("aria-label", ui.prevSlide);
      prevBtn.style.display = total > 1 ? "" : "none";
    }
    if (nextBtn) {
      nextBtn.setAttribute("aria-label", ui.nextSlide);
      nextBtn.style.display = total > 1 ? "" : "none";
    }
  }

  function openLightbox(productId, startIndex) {
    const raw = getProductById(productId);
    if (!raw || raw.status === "coming-soon") return;
    ensureLightbox();
    lastFocusedElement = document.activeElement;
    lightboxState.productId = productId;
    lightboxState.index = startIndex || 0;
    updateLightboxView();
    lightboxEl.classList.add("is-open");
    lightboxEl.setAttribute("aria-hidden", "false");
    document.body.classList.add("nav-open");
    const closeBtn = lightboxEl.querySelector(".cjr-lightbox__close");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!lightboxEl || !lightboxEl.classList.contains("is-open")) return;
    lightboxEl.classList.remove("is-open");
    lightboxEl.setAttribute("aria-hidden", "true");
    document.body.classList.remove("nav-open");
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }

  function bindGlobalCarouselEvents() {
    // Click Delegation for Prev / Next / Dots / Thumbs / Lightbox
    document.addEventListener("click", function (e) {
      const prevBtn = e.target.closest("[data-carousel-prev]");
      if (prevBtn) {
        e.preventDefault();
        e.stopPropagation();
        const carousel = prevBtn.closest("[data-cjr-carousel]");
        const cur = parseInt(carousel.getAttribute("data-active-index") || "0", 10);
        setCarouselSlide(carousel, cur - 1);
        resetAutoplay();
        return;
      }

      const nextBtn = e.target.closest("[data-carousel-next]");
      if (nextBtn) {
        e.preventDefault();
        e.stopPropagation();
        const carousel = nextBtn.closest("[data-cjr-carousel]");
        const cur = parseInt(carousel.getAttribute("data-active-index") || "0", 10);
        setCarouselSlide(carousel, cur + 1);
        resetAutoplay();
        return;
      }

      const dotBtn = e.target.closest("[data-carousel-dot]");
      if (dotBtn) {
        e.preventDefault();
        e.stopPropagation();
        const carousel = dotBtn.closest("[data-cjr-carousel]");
        const targetIdx = parseInt(dotBtn.getAttribute("data-carousel-dot") || "0", 10);
        setCarouselSlide(carousel, targetIdx);
        resetAutoplay();
        return;
      }

      const thumbBtn = e.target.closest("[data-carousel-thumb]");
      if (thumbBtn) {
        e.preventDefault();
        const carousel = thumbBtn.closest("[data-cjr-carousel]");
        const targetIdx = parseInt(thumbBtn.getAttribute("data-carousel-thumb") || "0", 10);
        setCarouselSlide(carousel, targetIdx);
        resetAutoplay();
        return;
      }

      const zoomTrigger = e.target.closest("[data-carousel-zoom]");
      if (zoomTrigger) {
        e.preventDefault();
        const prodId = zoomTrigger.getAttribute("data-carousel-zoom");
        const carousel = zoomTrigger.closest("[data-cjr-carousel]");
        const cur = carousel
          ? parseInt(carousel.getAttribute("data-active-index") || "0", 10)
          : 0;
        openLightbox(prodId, cur);
        return;
      }

      if (e.target.closest("[data-lightbox-close]")) {
        e.preventDefault();
        closeLightbox();
        return;
      }

      if (e.target.closest("[data-lb-prev]")) {
        e.preventDefault();
        lightboxState.index -= 1;
        updateLightboxView();
        return;
      }

      if (e.target.closest("[data-lb-next]")) {
        e.preventDefault();
        lightboxState.index += 1;
        updateLightboxView();
      }
    });

    // Keyboard Support (ArrowLeft / ArrowRight on focused carousel or open lightbox, Escape)
    document.addEventListener("keydown", function (e) {
      if (lightboxEl && lightboxEl.classList.contains("is-open")) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeLightbox();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          lightboxState.index -= 1;
          updateLightboxView();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          lightboxState.index += 1;
          updateLightboxView();
        }
        return;
      }

      const focusedCarousel = document.activeElement && document.activeElement.closest
        ? document.activeElement.closest("[data-cjr-carousel]")
        : null;
      if (focusedCarousel) {
        const cur = parseInt(focusedCarousel.getAttribute("data-active-index") || "0", 10);
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setCarouselSlide(focusedCarousel, cur - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setCarouselSlide(focusedCarousel, cur + 1);
        }
      }
    });

    // Touch Swipe Support on Mobile / Tablet
    let touchStartX = 0;
    let touchStartY = 0;
    let activeTouchCarousel = null;

    document.addEventListener(
      "touchstart",
      function (e) {
        const carousel = e.target.closest("[data-cjr-carousel]");
        if (!carousel || e.touches.length !== 1) {
          activeTouchCarousel = null;
          return;
        }
        activeTouchCarousel = carousel;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    document.addEventListener(
      "touchend",
      function (e) {
        if (!activeTouchCarousel || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          const cur = parseInt(activeTouchCarousel.getAttribute("data-active-index") || "0", 10);
          setCarouselSlide(activeTouchCarousel, dx < 0 ? cur + 1 : cur - 1);
          resetAutoplay();
        }
        const touched = activeTouchCarousel;
        activeTouchCarousel = null;
        setTimeout(function () {
          if (touched) touched.removeAttribute("data-autoplay-paused");
        }, 1500);
      },
      { passive: true }
    );
  }

  
  /* --------------------------------------------------------------------------
     Automatic Carousel Autoplay Loop (Every 3 Seconds, Seamless Loop from 1)
     -------------------------------------------------------------------------- */
  const AUTOPLAY_INTERVAL = 3000;
  let autoplayTimerId = null;

  function runAutoplayTick() {
    if (lightboxEl && lightboxEl.classList.contains("is-open")) return;

    const carousels = document.querySelectorAll("[data-cjr-carousel]");
    carousels.forEach(function (carousel) {
      if (carousel.matches(":hover") || carousel.getAttribute("data-autoplay-paused") === "true") {
        return;
      }
      const total = parseInt(carousel.getAttribute("data-total-slides") || "1", 10);
      if (total <= 1) return;

      const cur = parseInt(carousel.getAttribute("data-active-index") || "0", 10);
      const next = (cur + 1) % total;
      setCarouselSlide(carousel, next);
    });
  }

  function resetAutoplay() {
    if (autoplayTimerId) clearInterval(autoplayTimerId);
    autoplayTimerId = setInterval(runAutoplayTick, AUTOPLAY_INTERVAL);
  }

  function startAutoplayLoop() {
    resetAutoplay();
  }

  bindGlobalCarouselEvents();
  startAutoplayLoop();

  /* --------------------------------------------------------------------------
     Homepage Hero 3-Product Interactive Suite Renderer
     -------------------------------------------------------------------------- */

  let heroSuiteContainerSelector = null;

  function renderHeroSuite() {
    if (!heroSuiteContainerSelector) return;
    const container = document.querySelector(heroSuiteContainerSelector);
    if (!container) return;

    const stim = getProductById("stim");
    if (!stim) return;

    const p = getLocalizedProduct(stim);
    const isEn = getLang() === "en";
    const base = getBasePath();
    const posterSrc = base + stim.screenshot;
    const badgeText = isEn ? "2026 Edition · SK / SMK / SJK" : "Edisi 2026 · SK / SMK / SJK";
    const zoomLabel = isEn ? "Zoom 12 screens" : "Zum 12 paparan";
    const footerNote = isEn
      ? "70% OFF until Jan 2027"
      : "Diskaun 70% hingga Jan 2027";

    container.innerHTML = `
      <div class="hero-poster-frame">
        <div class="hero-poster-frame__topbar">
          <span class="hero-poster-frame__badge">
            <span class="hero-poster-frame__dot" aria-hidden="true"></span>
            <span>${escapeHtml(badgeText)}</span>
          </span>
          <span class="hero-poster-frame__price">
            <del>${escapeHtml(p.currency)} ${escapeHtml(p.originalPrice.toLocaleString())}</del>
            <strong>${escapeHtml(p.currency)} ${escapeHtml(p.price)}</strong>
          </span>
        </div>
        <button
          type="button"
          class="hero-poster-frame__media"
          data-carousel-zoom="${escapeHtml(stim.id)}"
          aria-label="${escapeHtml(zoomLabel)}"
        >
          <img
            src="${escapeHtml(posterSrc)}"
            alt="${escapeHtml(p.imageAlt)}"
            width="819"
            height="1024"
            loading="eager"
            decoding="async"
            class="hero-poster-frame__img"
          />
          <span class="hero-poster-frame__zoom-chip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 3 21 3 21 9"></polyline>
              <polyline points="9 21 3 21 3 15"></polyline>
              <line x1="21" y1="3" x2="14" y2="10"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
            <span>${escapeHtml(zoomLabel)}</span>
          </span>
        </button>
        <div class="hero-poster-frame__footer">
          <span>${escapeHtml(footerNote)}</span>
          <span class="hero-poster-frame__footer-cta">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="15 3 21 3 21 9"></polyline>
              <polyline points="9 21 3 21 3 15"></polyline>
              <line x1="21" y1="3" x2="14" y2="10"></line>
              <line x1="3" y1="21" x2="10" y2="14"></line>
            </svg>
            <span>${escapeHtml(zoomLabel)}</span>
          </span>
        </div>
      </div>
    `;
  }

  function initHeroShowcase(selector) {
    heroSuiteContainerSelector = selector || "#hero-suite-cards";
    renderHeroSuite();
  }

  /* --------------------------------------------------------------------------
     Distinct Product Card & Editorial Showcase Renderers
     -------------------------------------------------------------------------- */

  function renderDemoSpotlight(rawProduct, compact) {
    if (!rawProduct || !rawProduct.demoUrl) return "";
    const ui = getUi();
    return `
      <div class="demo-spotlight ${compact ? "demo-spotlight--compact" : ""}">
        <div class="demo-spotlight__top">
          <span class="demo-spotlight__badge">
            <span class="demo-spotlight__dot" aria-hidden="true"></span>
            <span>${escapeHtml(ui.demoBadge)}</span>
          </span>
        </div>
        <h4 class="demo-spotlight__title">${escapeHtml(ui.demoTitle)}</h4>
        <p class="demo-spotlight__desc">${escapeHtml(ui.demoDesc)}</p>
        <a
          href="${escapeHtml(rawProduct.demoUrl.trim())}"
          target="_blank"
          rel="noopener noreferrer"
          class="btn--demo-bright"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          <span>${escapeHtml(ui.demoBtn)}</span>
          <span class="btn--demo-bright__pill">${escapeHtml(ui.demoFreeTag)}</span>
        </a>
        <p class="demo-spotlight__note">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>${escapeHtml(ui.demoNote)}</span>
        </p>
      </div>
    `;
  }

  function renderFlagshipCard(rawProduct) {
    const p = getLocalizedProduct(rawProduct);
    const ui = getUi();
    const detailsHref = `${getPagePath("product-details.html")}?id=${encodeURIComponent(p.id)}`;
    const liveCheckout = hasLiveCheckout(rawProduct);
    const priceDisplayHtml = formatPriceDisplay(rawProduct);

    const checkIcon = `
      <svg class="product-card__benefit-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;

    const benefitsHtml =
      p.highlights && p.highlights.length
        ? `<ul class="product-card__benefits-list" aria-label="${escapeHtml(ui.keyBenefitsTitle)}">
            ${p.highlights
              .slice(0, 6)
              .map((h) => `<li class="product-card__benefit-item">${checkIcon}<span>${escapeHtml(h)}</span></li>`)
              .join("")}
           </ul>`
        : "";

    const tagsHtml = p.tags.length
      ? `<ul class="product-tags" aria-label="Capabilities">
          ${p.tags.map((tag) => `<li class="product-tag">${escapeHtml(tag)}</li>`).join("")}
         </ul>`
      : "";

    const checkoutBtnHtml = liveCheckout
      ? `<a href="${escapeHtml(rawProduct.checkoutUrl.trim())}" target="_blank" rel="noopener noreferrer" class="btn btn--mint">
          <span>${escapeHtml(ui.purchaseNow)}</span>
          <svg class="icon-shift" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </a>`
      : "";

    return `
      <article class="product-flagship" data-product-id="${escapeHtml(p.id)}">
        <div class="product-flagship__media">
          <div class="window-chrome-bar" aria-hidden="true">
            <div class="window-chrome-dots"><span></span><span></span><span></span></div>
            <span class="window-chrome-title">STiM v2.0 — ${escapeHtml(p.slides.length)} ${escapeHtml(ui.screensUnit)}</span>
          </div>
          ${renderProductCarousel(rawProduct, { variant: "flagship", showThumbs: true, eagerFirst: true })}
        </div>
        <div class="product-flagship__content">
          <div>
            <div class="product-flagship__top">
              <span class="product-flagship__eyebrow">${escapeHtml(ui.flagshipBadge)} · ${escapeHtml(p.categoryLabel)}</span>
              <span class="product-card__status product-card__status--available">${escapeHtml(formatStatusLabel(p.status))}</span>
            </div>

            <h3 class="product-flagship__title">
              <a href="${escapeHtml(detailsHref)}">${escapeHtml(p.name)}</a>
            </h3>
            <p class="product-flagship__subtitle">${escapeHtml(p.fullName)}</p>
            <p class="product-flagship__desc">${escapeHtml(p.description)}</p>
            ${tagsHtml}

            <div class="product-card__target">
              <span class="product-card__target-label">${escapeHtml(ui.targetAudienceLabel)}:</span>
              <span class="product-card__target-val">${escapeHtml(p.idealFor)}</span>
            </div>

            ${benefitsHtml}
            ${renderDemoSpotlight(rawProduct, false)}
          </div>

          <div class="product-flagship__bottom">
            <div class="product-flagship__price-block">
              <span class="product-card__price-label">${escapeHtml(ui.priceLabel)}</span>
              ${priceDisplayHtml}
            </div>
            <div class="product-flagship__actions">
              <a href="${escapeHtml(detailsHref)}" class="btn btn--outline">
                <span>${escapeHtml(ui.viewDetails)}</span>
              </a>
              ${checkoutBtnHtml}
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderStandardProductCard(rawProduct) {
    const p = getLocalizedProduct(rawProduct);
    const ui = getUi();
    const base = getBasePath();
    const isSoon = p.status === "coming-soon";
    const isUpdating = p.status === "updating";
    const imageSrc = base + p.image;
    const detailsHref = `${getPagePath("product-details.html")}?id=${encodeURIComponent(p.id)}`;
    const notifyHref = `${getPagePath("contact.html")}?topic=notify`;
    const priceDisplayHtml = formatPriceDisplay(rawProduct);
    const statusLabel = formatStatusLabel(p.status);
    const statusClass = isSoon
      ? "product-card__status--coming-soon"
      : isUpdating
        ? "product-card__status--updating"
        : "product-card__status--available";
    const liveCheckout = hasLiveCheckout(rawProduct);

    const checkIcon = `
      <svg class="product-card__benefit-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;

    const benefitsHtml =
      !isSoon && p.highlights && p.highlights.length
        ? `<ul class="product-card__benefits-list" aria-label="${escapeHtml(ui.keyBenefitsTitle)}">
            ${p.highlights
              .slice(0, 4)
              .map((h) => `<li class="product-card__benefit-item">${checkIcon}<span>${escapeHtml(h)}</span></li>`)
              .join("")}
           </ul>`
        : "";

    const targetHtml =
      !isSoon && p.idealFor
        ? `<div class="product-card__target">
            <span class="product-card__target-label">${escapeHtml(ui.targetAudienceLabel)}:</span>
            <span class="product-card__target-val">${escapeHtml(p.idealFor)}</span>
           </div>`
        : "";

    const tagsHtml =
      !isSoon && p.tags.length
        ? `<ul class="product-tags">
            ${p.tags.map((tag) => `<li class="product-tag">${escapeHtml(tag)}</li>`).join("")}
           </ul>`
        : "";

    let actionsHtml = "";
    if (isSoon) {
      actionsHtml = `
        <a href="${escapeHtml(notifyHref)}" class="btn btn--outline btn--sm btn--full">${escapeHtml(ui.notifyMe)}</a>
      `;
    } else if (isUpdating) {
      actionsHtml = `
        <div class="product-card__actions product-card__actions--dual">
          <a href="${escapeHtml(detailsHref)}" class="btn btn--outline btn--sm">${escapeHtml(ui.viewDetails)}</a>
          <button type="button" class="btn btn--disabled btn--sm" disabled aria-disabled="true">${escapeHtml(ui.updatingBtn)}</button>
        </div>
      `;
    } else if (liveCheckout) {
      actionsHtml = `
        <div class="product-card__actions product-card__actions--dual">
          <a href="${escapeHtml(detailsHref)}" class="btn btn--outline btn--sm">${escapeHtml(ui.viewDetails)}</a>
          <a href="${escapeHtml(rawProduct.checkoutUrl.trim())}" class="btn btn--navy btn--sm">${escapeHtml(ui.purchaseNow)}</a>
        </div>
      `;
    } else {
      actionsHtml = `
        <a href="${escapeHtml(detailsHref)}" class="btn btn--navy btn--sm btn--full">
          <span>${escapeHtml(ui.viewDetails)}</span>
          <svg class="icon-shift" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </a>
      `;
    }

    const mediaBlockHtml = isSoon
      ? `<div class="product-card__media"><img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(p.imageAlt)}" width="1024" height="600" loading="lazy" decoding="async" class="product-card__img" /></div>`
      : `<div class="product-card__media">${renderProductCarousel(rawProduct, { variant: "card" })}</div>`;

    return `
      <article class="product-card product-card--${escapeHtml(p.themeVariant)} ${isSoon ? "product-card--soon" : ""}" data-product-id="${escapeHtml(p.id)}">
        ${mediaBlockHtml}
        <div class="product-card__body">
          <div class="product-card__meta">
            <span class="product-card__category">${escapeHtml(p.categoryLabel)}</span>
            <span class="product-card__status ${statusClass}">${escapeHtml(statusLabel)}</span>
          </div>
          <h3 class="product-card__title">
            ${isSoon ? escapeHtml(p.name) : `<a href="${escapeHtml(detailsHref)}">${escapeHtml(p.name)}</a>`}
          </h3>
          ${p.fullName ? `<p class="product-card__subtitle">${escapeHtml(p.fullName)}</p>` : ""}
          <p class="product-card__desc">${escapeHtml(p.description)}</p>
          ${targetHtml}
          ${benefitsHtml}
          ${renderDemoSpotlight(rawProduct, true)}
          <div class="product-card__footer">
            <div class="product-card__pricing">
              <span class="product-card__price-label">${escapeHtml(isSoon || isUpdating ? ui.statusLabel : ui.priceLabel)}</span>
              ${priceDisplayHtml}
            </div>
            ${actionsHtml}
          </div>
        </div>
      </article>
    `;
  }

  function renderUpcomingBanner(rawProduct) {
    const p = getLocalizedProduct(rawProduct);
    const ui = getUi();
    const notifyHref = `${getPagePath("contact.html")}?topic=notify`;
    return `
      <aside class="upcoming-strip" data-product-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(p.name)}">
        <div class="upcoming-strip__info">
          <span class="upcoming-strip__badge">${escapeHtml(ui.comingSoon)}</span>
          <div>
            <h3 class="upcoming-strip__title">${escapeHtml(p.name)}</h3>
            <p class="upcoming-strip__desc">${escapeHtml(p.description)}</p>
          </div>
        </div>
        <a href="${escapeHtml(notifyHref)}" class="btn btn--outline btn--sm">${escapeHtml(ui.notifyMe)}</a>
      </aside>
    `;
  }

  /* --------------------------------------------------------------------------
     Interactive Product Catalog Controller
     -------------------------------------------------------------------------- */

  const registeredCatalogs = [];

  function initProductCatalog(options) {
    const config = Object.assign(
      {
        gridSelector: "#product-grid",
        pillsSelector: "#category-pills",
        searchSelector: "#catalog-search",
        countSelector: "#catalog-count",
        featuredOnly: false,
        editorialShowcase: false
      },
      options || {}
    );

    const gridEl = document.querySelector(config.gridSelector);
    if (!gridEl) return;

    const pillsEl = document.querySelector(config.pillsSelector);
    const searchEl = document.querySelector(config.searchSelector);
    const countEl = document.querySelector(config.countSelector);

    const params = new URLSearchParams(window.location.search);
    let activeCategory = params.get("category") || "All";
    let searchQuery = params.get("q") || "";

    const canonicalCategories = ["All", ...getCategories(false)];
    if (!canonicalCategories.includes(activeCategory)) {
      activeCategory = "All";
    }

    if (searchEl && searchQuery) {
      searchEl.value = searchQuery;
    }

    function renderPills() {
      if (!pillsEl) return;
      const lang = getLang();
      const ui = getUi();

      pillsEl.innerHTML = canonicalCategories
        .map((cat) => {
          const isActive = cat === activeCategory;
          const label =
            cat === "All"
              ? ui.allCategories
              : (CATEGORY_LABELS[cat] && CATEGORY_LABELS[cat][lang]) || cat;
          return `
            <button
              type="button"
              class="category-pill ${isActive ? "is-active" : ""}"
              data-category="${escapeHtml(cat)}"
              aria-pressed="${isActive ? "true" : "false"}"
            >
              ${escapeHtml(label)}
            </button>
          `;
        })
        .join("");
    }

    function filterAndRender() {
      const ui = getUi();
      const normalizedQuery = searchQuery.trim().toLowerCase();

      const matched = products.filter((raw) => {
        if (config.featuredOnly && !raw.featured) return false;

        if (activeCategory !== "All") {
          if (raw.category !== activeCategory) return false;
        }

        if (normalizedQuery) {
          const locMs = raw.i18n && raw.i18n.ms ? raw.i18n.ms : {};
          const locEn = raw.i18n && raw.i18n.en ? raw.i18n.en : {};
          const haystack = [
            raw.name,
            raw.category,
            locMs.displayName || "",
            locMs.fullName || "",
            locMs.description || "",
            locEn.fullName || "",
            locEn.description || ""
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(normalizedQuery)) return false;
        }

        return true;
      });

      if (countEl) {
        const availableCount = matched.filter((p) => p.status === "available").length;
        countEl.textContent = ui.showingCount(matched.length, availableCount);
      }

      if (matched.length === 0) {
        gridEl.innerHTML = `
          <div class="catalog-empty" style="grid-column: 1 / -1;">
            <h3 class="catalog-empty__title">${escapeHtml(ui.emptyTitle)}</h3>
            <p class="catalog-empty__desc">${escapeHtml(ui.emptyDesc)}</p>
            <button type="button" class="btn btn--outline btn--sm" data-reset-catalog>
              ${escapeHtml(ui.resetFilters)}
            </button>
          </div>
        `;
        const resetBtn = gridEl.querySelector("[data-reset-catalog]");
        if (resetBtn) {
          resetBtn.addEventListener("click", function () {
            activeCategory = "All";
            searchQuery = "";
            if (searchEl) searchEl.value = "";
            renderPills();
            filterAndRender();
          });
        }
        return;
      }

      const isUnfiltered = activeCategory === "All" && !normalizedQuery;
      if (config.editorialShowcase && isUnfiltered) {
        const flagship = matched.find((p) => p.isFlagship && p.status === "available");
        const secondaryItems = matched.filter(
          (p) => p !== flagship && p.status !== "coming-soon"
        );
        const upcomingItems = matched.filter((p) => p.status === "coming-soon");

        gridEl.innerHTML = `
          ${flagship ? renderFlagshipCard(flagship) : ""}
          ${
            secondaryItems.length
              ? `<div class="product-pair-grid">
                  ${secondaryItems.map((item) => renderStandardProductCard(item)).join("")}
                 </div>`
              : ""
          }
          ${upcomingItems.map((item) => renderUpcomingBanner(item)).join("")}
        `;
        return;
      }

      const activeMatched = matched.filter((p) => p.status !== "coming-soon");
      const upcomingMatched = matched.filter((p) => p.status === "coming-soon");

      gridEl.innerHTML = `
        <div class="product-pair-grid">
          ${activeMatched.map((item) => renderStandardProductCard(item)).join("")}
        </div>
        ${upcomingMatched.map((item) => renderUpcomingBanner(item)).join("")}
      `;
    }

    if (pillsEl) {
      pillsEl.addEventListener("click", function (e) {
        const btn = e.target.closest(".category-pill");
        if (!btn) return;
        activeCategory = btn.getAttribute("data-category") || "All";
        renderPills();
        filterAndRender();
      });
    }

    if (searchEl) {
      searchEl.addEventListener("input", function (e) {
        searchQuery = e.target.value || "";
        filterAndRender();
      });
    }

    function refresh() {
      renderPills();
      filterAndRender();
    }

    registeredCatalogs.push(refresh);
    refresh();
  }

  /* --------------------------------------------------------------------------
     Product Details Page (PDP) Dynamic Bilingual Renderer
     -------------------------------------------------------------------------- */

  function renderProductDetailsView() {
    const pdpRoot = document.getElementById("pdp-root");
    if (!pdpRoot) return;

    const ui = getUi();
    const params = new URLSearchParams(window.location.search);
    const requestedId = params.get("id") || "stim";
    const rawProduct = getProductById(requestedId) || getProductById("stim");

    if (!rawProduct || rawProduct.status === "coming-soon") {
      const catalogUrl = getPagePath("products.html");
      pdpRoot.innerHTML = `
        <div class="catalog-empty">
          <h2 class="catalog-empty__title">${escapeHtml(ui.notFoundTitle)}</h2>
          <p class="catalog-empty__desc">${escapeHtml(ui.notFoundDesc)}</p>
          <a href="${escapeHtml(catalogUrl)}" class="btn btn--navy">${escapeHtml(ui.backToCatalog)}</a>
        </div>
      `;
      return;
    }

    const p = getLocalizedProduct(rawProduct);
    document.title = p.name.includes("(")
      ? `${p.name} — Cikgu Jay Resources`
      : `${p.name} (${p.fullName}) — Cikgu Jay Resources`;

    const bcCurrent = document.getElementById("pdp-breadcrumb-name");
    if (bcCurrent) bcCurrent.textContent = p.name;

    const heroTitle = document.getElementById("pdp-hero-title");
    if (heroTitle) {
      heroTitle.textContent =
        p.fullName && !p.name.includes("(") ? `${p.name} — ${p.fullName}` : p.name;
    }

    const heroLead = document.getElementById("pdp-hero-lead");
    if (heroLead) heroLead.textContent = p.description;

    const priceDisplayHtml = formatPriceDisplay(rawProduct);
    const isUpdating = rawProduct.status === "updating";
    const liveCheckout = hasLiveCheckout(rawProduct);
    const contactInquiryHref = `${getPagePath("contact.html")}?product=${encodeURIComponent(p.id)}`;

    const checkIcon = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;

    const highlightsHtml = p.highlights
      .map((item) => `<li class="pdp-feature-item">${checkIcon}<span>${escapeHtml(item)}</span></li>`)
      .join("");

    const deliverablesHtml = p.deliverables
      .map((item) => `<li class="pdp-feature-item">${checkIcon}<span>${escapeHtml(item)}</span></li>`)
      .join("");

    const primaryCheckoutActionHtml = isUpdating
      ? `
        <button type="button" class="btn btn--disabled btn--full" disabled aria-disabled="true">
          ${escapeHtml(ui.updatingBtn)}
        </button>
      `
      : liveCheckout
        ? `
        <a href="${escapeHtml(rawProduct.checkoutUrl.trim())}" target="_blank" rel="noopener noreferrer" class="btn btn--mint btn--full">
          ${escapeHtml(ui.checkoutActiveCta)}
        </a>
        <a href="https://t.me/+88J_rELDVDQ2MTQ1" target="_blank" rel="noopener noreferrer" class="btn btn--telegram btn--full">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701h-.002l.002.001-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z"/></svg>
          <span>${escapeHtml(getLang() === "en" ? "Official STiM Telegram" : "Telegram Rasmi STiM")}</span>
        </a>
        <a href="${escapeHtml(contactInquiryHref)}" class="btn btn--outline btn--full">
          ${escapeHtml(ui.inquireLicensingCta)}
        </a>
      `
        : `
        <a href="${escapeHtml(contactInquiryHref)}" class="btn btn--navy btn--full">
          ${escapeHtml(ui.inquireLicensingCta)}
        </a>
      `;

    pdpRoot.innerHTML = `
      <div class="pdp-grid">
        <div>
          <div class="pdp-media">
            ${renderProductCarousel(rawProduct, { variant: "pdp", showThumbs: true, eagerFirst: true })}
          </div>

          <div class="pdp-details-block">
            <h2>${escapeHtml(ui.overview)}</h2>
            <p style="color: var(--color-text-muted); line-height: 1.65; margin-bottom: 1.5rem;">
              ${escapeHtml(p.longDescription)}
            </p>

            <h2 style="margin-top: 1.75rem;">${escapeHtml(ui.capabilities)}</h2>
            <ul class="pdp-feature-list">
              ${highlightsHtml}
            </ul>

            <h2 style="margin-top: 1.75rem;">${escapeHtml(ui.deliverables)}</h2>
            <ul class="pdp-feature-list">
              ${deliverablesHtml}
            </ul>

            ${
              rawProduct.videoUrl
                ? (function () {
                    const base = getBasePath();
                    const resolvedVideo = /^https?:\/\//i.test(rawProduct.videoUrl)
                      ? rawProduct.videoUrl
                      : base + rawProduct.videoUrl;
                    const resolvedPoster = rawProduct.videoPoster
                      ? (/^https?:\/\//i.test(rawProduct.videoPoster)
                          ? rawProduct.videoPoster
                          : base + rawProduct.videoPoster)
                      : "";
                    const isEn = getLang() === "en";
                    const vTitle = isEn
                      ? "Watch System Demonstration (2 Minutes)"
                      : "Tonton Demonstrasi Sistem (2 Minit)";
                    const vLead = isEn
                      ? "See the real interface and daily relief workflow in action below — always available to preview even during updates."
                      : "Saksikan demonstrasi fungsi sebenar antaramuka dan aliran kerja sistem dalam video penuh di bawah.";
                    const vUnmute = isEn ? "Turn On Sound" : "Hidupkan Suara";
                    const vMute = isEn ? "Mute" : "Senyapkan";
                    const vPlayLabel = isEn ? "Click to Play / Resume" : "Klik Untuk Main / Sambung";
                    return `
              <div class="pdp-video-section">
                <div class="pdp-video-header">
                  <h2 class="pdp-video-title">${escapeHtml(vTitle)}</h2>
                  <p class="pdp-video-lead">${escapeHtml(vLead)}</p>
                </div>
                <div class="video-frame-card is-paused" id="video-frame-card">
                  <span class="video-badge-pill" id="video-badge-tag">
                    <span class="video-badge-pill__dot" aria-hidden="true"></span>
                    <span>${escapeHtml(isEn ? "Full Video Demo · 2:00 Min" : "Video Demo Penuh · 2:00 Minit")}</span>
                  </span>
                  <button
                    type="button"
                    class="video-sound-btn"
                    id="video-sound-toggle"
                    aria-label="${escapeHtml(vUnmute)}"
                    data-text-unmute="${escapeHtml(vUnmute)}"
                    data-text-mute="${escapeHtml(vMute)}"
                  >
                    <svg class="sound-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                      <line x1="23" y1="9" x2="17" y2="15"></line>
                      <line x1="17" y1="9" x2="23" y2="15"></line>
                    </svg>
                    <span class="sound-text">${escapeHtml(vUnmute)}</span>
                  </button>
                  <button
                    type="button"
                    class="video-center-play-btn"
                    id="video-center-play"
                    aria-label="${escapeHtml(vPlayLabel)}"
                  >
                    <span class="video-center-play-btn__icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="currentColor">
                        <polygon points="6 3 20 12 6 21 6 3"></polygon>
                      </svg>
                    </span>
                    <span class="video-center-play-btn__label">${escapeHtml(vPlayLabel)}</span>
                  </button>
                  <video
                    id="eggs-video-player"
                    class="video-element"
                    controls
                    autoplay
                    muted
                    loop
                    playsinline
                    webkit-playsinline
                    preload="auto"
                    poster="${escapeHtml(resolvedPoster)}"
                    src="${escapeHtml(resolvedVideo)}"
                  >
                    <source src="${escapeHtml(resolvedVideo)}" type="video/mp4" />
                    Pelayar anda tidak menyokong video HTML5.
                  </video>
                </div>
              </div>
            `;
                  })()
                : ""
            }
          </div>
        </div>

        <aside class="pdp-checkout-card" aria-label="Product licensing">
          <div class="pdp-category-row">
            <span class="product-card__category">${escapeHtml(p.categoryLabel)}</span>
            <span class="product-card__status ${isUpdating ? "product-card__status--updating" : "product-card__status--available"}">
              ${escapeHtml(formatStatusLabel(p.status))}
            </span>
          </div>

          <h2 class="pdp-title">${escapeHtml(p.name)}</h2>
          <p class="pdp-fullname">${escapeHtml(p.fullName)}</p>
          <p class="pdp-summary">${escapeHtml(p.description)}</p>

          <div class="pdp-price-box">
            <span class="pdp-price-box__label">${escapeHtml(isUpdating ? ui.statusLabel : ui.priceLabel)}</span>
            <div class="pdp-price-box__amount">${priceDisplayHtml}</div>
            <p class="pdp-price-box__note">${escapeHtml(p.pricingNote)}</p>
          </div>

          <div style="display: flex; flex-direction: column; gap: 0.75rem;">
            ${renderDemoSpotlight(rawProduct, true)}
            ${primaryCheckoutActionHtml}
          </div>

          <div class="pdp-payment-notice" role="status">
            <strong>${escapeHtml(ui.paymentInfoTitle)}</strong>
            ${escapeHtml(isUpdating ? ui.paymentUpdatingNote : (liveCheckout ? ui.paymentActiveNote : ui.paymentPendingNote))}
            <br /><br />
            <span><strong>${escapeHtml(ui.deliveryPrefix)}</strong> ${escapeHtml(p.deliveryMethod)}</span>
          </div>

          <div class="pdp-meta-table">
            <div class="pdp-meta-row">
              <span>${escapeHtml(ui.metaIdealFor)}</span>
              <span>${escapeHtml(p.idealFor)}</span>
            </div>
            <div class="pdp-meta-row">
              <span>${escapeHtml(ui.metaCompatibility)}</span>
              <span>${escapeHtml(p.compatibility)}</span>
            </div>
            <div class="pdp-meta-row">
              <span>${escapeHtml(ui.metaGateways)}</span>
              <span>${escapeHtml(p.supportedGateways)}</span>
            </div>
          </div>
        </aside>
      </div>
    `;

    const relatedIdx = document.getElementById("related-index-text");
    if (relatedIdx) relatedIdx.textContent = ui.relatedIndex;
    const relatedHeading = document.getElementById("related-heading");
    if (relatedHeading) relatedHeading.textContent = ui.relatedTitle;

    const relatedGrid = document.getElementById("pdp-related-grid");
    if (relatedGrid) {
      const others = products.filter(
        (item) => item.id !== rawProduct.id && item.status !== "coming-soon"
      );
      const relatedSection = relatedGrid.closest("section");
      if (others.length === 0 && relatedSection) {
        relatedSection.style.display = "none";
      } else {
        if (relatedSection) relatedSection.style.display = "";
        relatedGrid.innerHTML = others.map((item) => renderStandardProductCard(item)).join("");
      }
    }
    if (window.CJR && typeof window.CJR.initVideoScrollAutoplay === "function") {
      window.CJR.initVideoScrollAutoplay();
    }
  }

  function initProductDetailsPage() {
    renderProductDetailsView();
  }

  document.addEventListener("cjr:langchange", function () {
    renderHeroSuite();
    registeredCatalogs.forEach((refreshFn) => refreshFn());
    renderProductDetailsView();
    if (lightboxEl && lightboxEl.classList.contains("is-open")) {
      updateLightboxView();
    }
  });

  window.CJR = window.CJR || {};
  window.CJR.products = products;
  window.CJR.testimonials = testimonials;
  window.CJR.getCategories = getCategories;
  window.CJR.getProductById = getProductById;
  window.CJR.getLocalizedProduct = getLocalizedProduct;
  window.CJR.formatPrice = formatPrice;
  window.CJR.formatPriceDisplay = formatPriceDisplay;
  window.CJR.initHeroShowcase = initHeroShowcase;
  window.CJR.initProductCatalog = initProductCatalog;
  window.CJR.initProductDetailsPage = initProductDetailsPage;
  window.CJR.openLightbox = openLightbox;
})();
