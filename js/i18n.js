/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — BILINGUAL INTERNATIONALIZATION ENGINE (BM & EN)
 * Default Initial Language: Bahasa Melayu ("ms")
 * Focus: STiM (School Timetable Manager — Edisi 2026)
 * Compact, direct, educator-friendly copy with 100% factual preservation.
 * ==========================================================================
 */

(function () {
  "use strict";

  const STORAGE_KEY = "cjr_lang";
  const DEFAULT_LANG = "ms";

  const translations = {
    ms: {
      /* Page Titles */
      "meta.title.home": "STiM — Jana Jadual Sekolah & Relif Automatik 30 Saat | Cikgu Jay Resources",
      "meta.title.products": "STiM — Perisian Jadual Waktu & Guru Ganti Sekolah | Cikgu Jay Resources",
      "meta.title.pdp": "Spesifikasi Penuh STiM — Cikgu Jay Resources",
      "meta.title.about": "Tentang Kami — Cikgu Jay Resources",
      "meta.title.faq": "Soalan Lazim STiM (FAQ) — Cikgu Jay Resources",
      "meta.title.contact": "Hubungi & Lesen Sekolah STiM — Cikgu Jay Resources",
      "meta.title.privacy": "Dasar Privasi — Cikgu Jay Resources",
      "meta.title.terms": "Terma & Syarat — Cikgu Jay Resources",
      "meta.title.stimHelper": "STiM Helper — Pusat Muat Turun & Kemas Kini Rasmi | Cikgu Jay Resources",
      "meta.title.updates": "Pusat Kemas Kini Perisian Rasmi — Cikgu Jay Resources",
      "meta.title.sam": "STiM Across Malaysia (SAM) — Rangkaian Sekolah Pengguna STiM | Cikgu Jay Resources",

      /* Accessibility & Navigation */
      "a11y.skip": "Langkau ke kandungan utama",
      "nav.home": "Utama",
      "nav.products": "STiM",
      "nav.stimHelper": "STiM Helper",
      "nav.updates": "Pusat Kemas Kini",
      "nav.features": "Keupayaan",
      "nav.pricing": "Harga",
      "nav.about": "Tentang",
      "nav.faq": "FAQ",
      "nav.contact": "Hubungi",
      "nav.explore": "Dapatkan STiM",
      "nav.allProducts": "Paparan & Harga",
      "nav.schoolLicensing": "Lesen Sekolah",
      "nav.tagline": "Alatan Pintar. Pengajaran Lebih Baik.",
      "nav.langAria": "Tukar bahasa laman web",

      /* Telegram Official Channel */
      "telegram.cta": "Telegram Rasmi STiM",
      "telegram.ctaLong": "Sertai Telegram Rasmi STiM",
      "telegram.floating": "Telegram STiM",
      "telegram.footer": "Saluran Telegram STiM",

      /* Hero Section — Centered Dark Editorial */
      "hero.title.line1": "Urus Jadual Sekolah & Relif",
      "hero.title.line2": "Siap Automatik 30 Saat.",
      "hero.desc": "Jana jadual sekolah bebas konflik, agih guru ganti 1-klik dan cetak A4 berlogo sekolah terus dari komputer anda.",
      "hero.capsule": "STiM Edisi 2026 · Windows & macOS · 100% Luar Talian",
      "hero.cta.primary": "Beli STiM · RM 299",
      "hero.cta.demo": "Cuba Demo Percuma",
      "hero.cta.demoPill": "PERCUMA",
      "hero.trust1": "0 Pertindihan",
      "hero.trust2": "19 Kekangan Pintar",
      "hero.trust3": "Beli Sekali Seumur Hidup",

      /* KPI Band */
      "kpi.1.unit": "Saat",
      "kpi.1.label": "Janaan Penuh",
      "kpi.2.label": "Pertindihan",
      "kpi.3.unit": "-Klik",
      "kpi.3.label": "Guru Ganti",
      "kpi.4.label": "Seumur Hidup",

      /* Section: Main STiM Product Showcase */
      "products.index": "Perisian Rasmi Sekolah",
      "products.title1": "STiM Edisi 2026.",
      "products.title2": "Lihat 12 paparan sebenar.",
      "products.lead": "Terokai poster rasmi dan 11 antaramuka sebenar STiM v2.0. Klik mana-mana skrin untuk zum penuh.",
      "products.viewAll": "Spesifikasi Penuh",

      /* Section: Core Capabilities & Bento */
      "cap.index": "Keupayaan STiM",
      "cap.title1": "Satu perisian.",
      "cap.title2": "Jadual & relif siap pantas.",
      "cap.lead": "Dibina mengikut struktur sebenar sekolah rendah dan menengah Malaysia (SK, SMK, SJK).",

      "cap.hero1.badge": "Enjin Penjadualan",
      "cap.hero1.title": "Enjin Jadual Automatik 30 Saat",
      "cap.hero1.desc": "Masukkan data sekolah sekali sahaja. STiM menyusun semua slot mingguan mengikut 14 kekangan wajib (tiada tindih guru, kelas, bilik khas & rehat) dan 5 kekangan boleh laras.",
      "cap.hero1.b1": "Audit ConflictChecker masa nyata bagi setiap slot",
      "cap.hero1.b2": "Sokong 44 hingga 46+ waktu seminggu semua tahun & tingkatan",
      "cap.hero1.b3": "Jana automatik penuh atau sunting terus secara manual",
      "cap.hero1.flowTitle": "Aliran Enjin STiM",
      "cap.hero1.flowStatus": "0 Konflik",
      "cap.hero1.nodeIn": "Data Guru & Kelas",
      "cap.hero1.nodeCore": "Enjin STiM · 19 Kekangan",
      "cap.hero1.nodeOut1": "Jadual A4",
      "cap.hero1.nodeOut2": "0 Pertindihan",
      "cap.hero1.nodeOut3": "Excel .xlsx",

      "cap.hero2.badge": "Modul Baharu",
      "cap.hero2.title": "Guru Ganti (Relif) 1-Klik",
      "cap.hero2.desc": "Selesaikan relif pagi dalam beberapa saat. Papan Cadangan Relif memilih guru paling adil mengikut skor beban harian, sejarah bulanan dan kesepadanan kelas.",
      "cap.hero2.b1": "Auto-Relif 1-klik dengan skor kesesuaian telus",
      "cap.hero2.b2": "Salin terus teks WhatsApp Ringkas ke grup sekolah",
      "cap.hero2.b3": "Cetak Jadual Relif A4 & Slip Relif 4-dalam-1 sedia tandatangan",

      "cap.preview": "Lihat paparan",
      "cap.card1.title": "Sesi, Dwi-Loceng & PKR 15m",
      "cap.card1.desc": "Sokong sesi pagi/petang, rehat berperingkat ikut tahap, slot PKR 15 minit, Perhimpunan, KOKUM dan logo sekolah.",
      "cap.card2.title": "Subjek Serentak & Bilik Khas",
      "cap.card2.desc": "Urus subjek serentak (PI/PM, BA/BKD), kolaborasi guru (Tasmik, ANM), gabung kelas, waktu berkembar dan makmal.",
      "cap.card3.title": "Had Beban & Sekat Masa",
      "cap.card3.desc": "Kawal had waktu maksimum harian/mingguan guru, sekat slot mesyuarat atau ketiadaan dan pantau bar peratusan beban.",
      "cap.card4.title": "Drag & Drop + Kunci Slot",
      "cap.card4.desc": "Seret tukar slot pada Jadual Kelas, Guru atau Master Grid, kunci kelas/guru sebelum janaan semula dan simpan sejarah versi.",
      "cap.card5.title": "Cetakan A4 Berlogo & Excel",
      "cap.card5.desc": "Cetak pek lengkap Kelas, Guru, Master Grid, Relif A4 dan Slip 4-dalam-1 berlogo sekolah, atau eksport ke Excel (.xlsx).",
      "cap.card6.title": "100% Luar Talian · Win & Mac",
      "cap.card6.desc": "Berjalan pantas tanpa internet di Windows & macOS. Data sekolah kekal selamat di komputer anda, beli sekali seumur hidup.",

      /* Section: Before vs With STiM Comparison */
      "compare.index": "Perbezaan Nyata",
      "compare.title1": "Kerja jadual berminggu.",
      "compare.title2": "Kini siap dalam minit.",
      "compare.lead": "Bandingkan susunan manual harian dengan aliran kerja automatik STiM.",
      "compare.before.title": "Cara Manual / Helaian Biasa",
      "compare.before.1": "Berhari-hari menyemak pertindihan guru, kelas dan bilik khas secara manual.",
      "compare.before.2": "Rumit menyelaras dwi-loceng, rehat berperingkat dan subjek serentak PI/PM.",
      "compare.before.3": "Tergesa-gesa setiap pagi mencari guru ganti dan menaip semula senarai WhatsApp.",
      "compare.before.4": "Beban ganti tidak sekata kerana rekod relif bulanan sukar dijejak manual.",
      "compare.before.5": "Perlu format satu persatu sebelum mencetak untuk guru dan papan kenyataan.",
      "compare.after.title": "Dengan STiM (Edisi 2026)",
      "compare.after.1": "Jana jadual penuh seluruh sekolah dalam 30 saat dengan 0 pertindihan.",
      "compare.after.2": "Sokongan terbina untuk dwi-loceng, PKR 15 minit, Tasmik/ANM dan PI/PM.",
      "compare.after.3": "Modul Relif 1-klik pilih guru paling adil, salin WhatsApp dan cetak slip.",
      "compare.after.4": "Beban mengajar dan sejarah relif direkod automatik dengan skor telus.",
      "compare.after.5": "Cetak pek A4 berlogo sekolah dan eksport Excel (.xlsx) 100% luar talian.",

      /* Section: Customer Experiences & Testimonials */
      "testimonials.index": "Pengalaman & Testimoni",
      "testimonials.title1": "Pengalaman Sebenar",
      "testimonials.title2": "Pengguna STiM.",
      "testimonials.tab.pc": "Sokongan & Konsultasi Pelanggan",
      "testimonials.tab.yb": "Kisah Kejayaan Pengguna",
      "testimonials.pc.desc": "Bimbingan dan sokongan bersama pengguna STiM, daripada pertanyaan awal sehingga penyelesaian masalah.",
      "testimonials.yb.desc": "Pengalaman sebenar warga pendidik yang berjaya menghasilkan jadual waktu sekolah menggunakan STiM.",
      "testimonials.pc.alt": "Perbualan sokongan & konsultasi pelanggan STiM",
      "testimonials.yb.alt": "Maklum balas kejayaan pengguna STiM",
      "testimonials.cta.title": "Bersedia untuk memudahkan pengurusan jadual waktu sekolah anda?",
      "testimonials.cta.whatsapp": "Hubungi Kami via WhatsApp",
      "testimonials.cta.telegram": "Sertai Komuniti STiM",

      /* Section: Transparent Pricing */
      "pricing.index": "Harga Telus",
      "pricing.title1": "Bayar sekali.",
      "pricing.title2": "Guna seumur hidup.",
      "pricing.lead": "Cuba versi DEMO secara percuma dahulu, atau rebut harga promosi sebelum Januari 2027.",
      "pricing.demo.name": "Versi DEMO",
      "pricing.demo.sub": "Uji dahulu di komputer sekolah anda sebelum membeli.",
      "pricing.demo.price": "RM 0",
      "pricing.demo.cadence": "Percuma · Akses terus Google Drive",
      "pricing.demo.b1": "Muat turun pantas terus dari Google Drive",
      "pricing.demo.b2": "Uji antaramuka & aliran kerja sebenar STiM",
      "pricing.demo.b3": "Tiada pendaftaran akaun diperlukan",
      "pricing.demo.b4": "Serasi komputer Windows & macOS",
      "pricing.demo.cta": "Muat Turun Demo Percuma",

      "pricing.full.ribbon": "Diskaun 70% · Hingga Jan 2027",
      "pricing.full.name": "Lesen Penuh STiM",
      "pricing.full.sub": "Akses lengkap semua modul untuk sekolah (SK, SMK, SJK).",
      "pricing.full.price": "RM 299",
      "pricing.full.orig": "RM 1,000",
      "pricing.full.cadence": "Bayar sekali seumur hidup · Tiada yuran tahunan",
      "pricing.full.b1": "Enjin jadual automatik 30 saat (19 kekangan pintar)",
      "pricing.full.b2": "Modul Guru Ganti (Relif) 1-Klik + WhatsApp Ringkas",
      "pricing.full.b3": "100% luar talian di Windows & macOS (data kekal selamat)",
      "pricing.full.b4": "Cetakan A4 berlogo sekolah, Slip 4-dalam-1 & eksport Excel",
      "pricing.full.b5": "Kemas kini percuma berterusan mengikut keperluan sekolah",
      "pricing.full.cta": "Beli STiM Sekarang",

      /* Section: How It Works (4 Steps) */
      "steps.index": "Mula Tanpa Risiko",
      "steps.title1": "4 langkah mudah",
      "steps.title2": "mula guna STiM.",
      "steps.lead": "Uji versi DEMO dahulu, kemudian aktifkan lesen seumur hidup sekolah anda.",
      "steps.1.title": "Muat Turun DEMO",
      "steps.1.desc": "Dapatkan STiM DEMO percuma di Google Drive dan uji sendiri kelancarannya.",
      "steps.2.title": "Dapatkan Lesen Penuh",
      "steps.2.desc": "Rebut harga diskaun RM 299 (asal RM 1,000), bayar sekali untuk seumur hidup.",
      "steps.3.title": "Pasang Luar Talian",
      "steps.3.desc": "Pasang pada Windows atau macOS sekolah. Semua data kekal peribadi di komputer anda.",
      "steps.4.title": "Jana Jadual & Relif",
      "steps.4.desc": "Siapkan jadual bebas konflik dalam 30 saat, agih relif 1-klik dan cetak A4 berlogo.",

      /* Section: Brand Story */
      "story.index": "Dibina Untuk Pendidik",
      "story.title1": "Cikgu Jay Resources.",
      "story.title2": "Dari pengalaman sebenar di sekolah.",
      "story.p1": "STiM dibina khusus untuk PK Pentadbiran dan Penyelaras Jadual Waktu di sekolah Malaysia, menyelesaikan cabaran rehat berperingkat, subjek serentak hingga agihan relif setiap pagi.",
      "story.p2": "Fokus kami ringkas: perisian luar talian yang pantas, mudah digunakan, dibayar sekali seumur hidup dan terus dikemaskini mengikut keperluan sekolah.",
      "story.cta": "Kenali Cikgu Jay Resources",
      "story.pillar1.label": "Produk Utama",
      "story.pillar1.val": "STiM — School Timetable Manager (Jadual & Relif)",
      "story.pillar2.label": "Platform & Privasi",
      "story.pillar2.val": "Windows & macOS · 100% Luar Talian",
      "story.pillar3.label": "Lesen & Kemas Kini",
      "story.pillar3.val": "Beli Sekali Seumur Hidup · Sentiasa Dikemaskini",

      /* Section: FAQ (STiM Specific) */
      "faq.index": "Soalan Lazim",
      "faq.title1": "Soalan lazim",
      "faq.title2": "tentang STiM.",
      "faq.lead": "Jawapan ringkas mengenai keserasian komputer, modul relif, versi DEMO dan lesen seumur hidup.",
      "faq.support.title": "Perlukan maklumat lanjut atau sebut harga sekolah?",
      "faq.support.desc": "Hubungi meja sokongan kami atau sertai saluran Telegram rasmi STiM untuk panduan pantas.",
      "faq.support.cta": "Hubungi Kami",
      "faq.q1": "Bolehkah saya cuba STiM dahulu sebelum membeli?",
      "faq.a1": "Ya. Versi STiM DEMO percuma tersedia di Google Drive supaya anda dapat menguji antaramuka dan aliran kerja sistem terus di komputer anda sebelum membeli lesen penuh.",
      "faq.q2": "Adakah STiM perlukan sambungan internet?",
      "faq.a2": "Tidak. STiM beroperasi 100% secara luar talian (offline) pada Windows dan macOS. Semua data guru, kelas dan jadual kekal selamat di komputer sekolah anda.",
      "faq.q3": "Adakah RM 299 bayaran tahunan atau seumur hidup?",
      "faq.a3": "Bayaran RM 299 adalah sekali sahaja untuk kegunaan seumur hidup tanpa yuran tahunan. Promosi diskaun 70% daripada harga asal RM 1,000 ini terhad sehingga Januari 2027 dan merangkumi kemas kini berterusan.",
      "faq.q4": "Bolehkah STiM menjana jadual guru ganti (relif) automatik?",
      "faq.a4": "Ya. Modul Guru Ganti (Relif) 1-Klik mengira skor kesesuaian guru secara adil ikut beban dan sejarah ganti, menyediakan salinan teks WhatsApp Ringkas serta cetakan Jadual Relif A4 dan Slip 4-dalam-1.",
      "faq.q5": "Adakah STiM sokong dwi-loceng, PKR 15 minit dan subjek serentak?",
      "faq.a5": "Ya. STiM menyokong sesi pagi/petang, dwi-loceng, rehat berperingkat ikut tahap, slot PKR 15 minit, subjek serentak (PI/PM, BA/BKD), kolaborasi guru (Tasmik, ANM), gabung kelas serta bilik khas.",
      "faq.q6": "Bagaimana cara pembelian, penghantaran dan bantuan teknikal?",
      "faq.a6": "Klik Beli STiM untuk bayaran selamat melalui FPX (Billplz / BCL). Pautan muat turun, lesen rasmi dan panduan dihantar ke e-mel anda. Bantuan teknikal disediakan melalui jaypah2@gmail.com, ahmedbaihaki01@gmail.com atau saluran Telegram rasmi STiM.",

      /* Section: Final CTA */
      "cta.badge": "Sedia Bermula · Diskaun 70% Hingga Jan 2027",
      "cta.title": "Siapkan jadual sekolah & relif tanpa pening kepala.",
      "cta.desc": "Dapatkan STiM Edisi 2026 pada harga RM 299 (asal RM 1,000). Bayar sekali seumur hidup, 100% luar talian di Windows & macOS.",
      "cta.btnBuy": "Beli STiM · RM 299",
      "cta.btnDemo": "Demo Percuma",

      /* Section: Footer */
      "footer.desc": "Pembangun STiM — perisian penjadualan waktu & guru ganti (relif) luar talian untuk sekolah di Malaysia.",
      "footer.nav": "Navigasi",
      "footer.categories": "STiM Edisi 2026",
      "footer.software": "Perisian & Kemas Kini",
      "footer.link.updateCentre": "Pusat Kemas Kini Perisian",
      "footer.link.sam": "SAM — Sekolah Pengguna STiM",
      "footer.link.stimUpdates": "Kemas Kini Rasmi STiM",
      "footer.link.stimHelper": "Muat Turun STiM Helper",
      "footer.link.overview": "Paparan & Harga STiM",
      "footer.link.specs": "Spesifikasi Penuh",
      "footer.link.demo": "Muat Turun Demo (Percuma)",
      "footer.link.buy": "Tempah Lesen (RM 299)",
      "footer.contact": "Hubungi & Sokongan",
      "footer.hours": "Isnin – Jumaat, 9:00 PG – 5:00 PTG",
      "footer.inquiry": "Borang Pertanyaan",
      "footer.rights": "© 2026 Cikgu Jay Resources. Hak cipta terpelihara.",
      "footer.privacy": "Dasar Privasi",
      "footer.terms": "Terma & Syarat",

      /* Catalog Page */
      "catalogPage.title": "STiM — School Timetable Manager",
      "catalogPage.lead": "Perisian jadual waktu sekolah & guru ganti automatik 100% luar talian untuk Windows dan macOS.",

      /* About Page */
      "aboutPage.breadcrumb": "Tentang Kami",
      "aboutPage.title": "Profil & Hala Tuju",
      "aboutPage.lead": "Membangunkan STiM untuk menjimatkan masa PK Pentadbiran dan Penyelaras Jadual Waktu sekolah.",
      "aboutPage.intro.title": "Alatan Pintar. Pengajaran Lebih Baik.",
      "aboutPage.intro.lead": "Cikgu Jay Resources membangunkan perisian praktikal khusus untuk pengurusan jadual sekolah di Malaysia.",
      "aboutPage.intro.callout": "Matlamat kami jelas: jadual induk bebas konflik dalam 30 saat dan agihan relif pagi siap dalam 1 klik.",
      "aboutPage.h1": "Mengapa Kami Membina STiM",
      "aboutPage.p1": "Menyusun jadual penuh sekolah serta mengagih guru ganti setiap pagi menuntut ketepatan tinggi, terutama bagi rehat berperingkat, dwi-loceng, subjek serentak dan had beban guru.",
      "aboutPage.p2": "STiM menggantikan kerja manual berminggu kepada enjin automatik 100% luar talian pada Windows dan macOS, lengkap cetakan A4 berlogo sekolah dan eksport Excel.",
      "aboutPage.h2": "Prinsip Pembangunan STiM",
      "aboutPage.li1": "Kejelasan Utama: Antaramuka kemas yang mudah difahami PK Pentadbiran dan Penyelaras Jadual.",
      "aboutPage.li2": "Selari Sekolah Malaysia: Sokong dwi-loceng, PKR 15m, PI/PM, BA/BKD, Tasmik/ANM, gabung kelas dan bilik khas.",
      "aboutPage.li3": "100% Luar Talian & Privasi: Data sekolah kekal selamat dalam komputer sendiri tanpa langganan awan.",
      "aboutPage.li4": "Seumur Hidup & Kemas Kini: Bayar sekali sahaja berserta kemas kini berterusan mengikut keperluan sekolah.",
      "aboutPage.h3": "Fokus Penuh Kepada Kualiti STiM",
      "aboutPage.p3": "Seluruh usaha penyelidikan kami tertumpu kepada STiM agar SK, SMK dan SJK mendapat penyelesaian jadual dan relif yang stabil sepanjang tahun.",
      "aboutPage.cta1": "Lihat STiM & Demo Percuma",
      "aboutPage.cta2": "Hubungi Kami",

      /* FAQ Page */
      "faqPage.title": "Soalan Lazim STiM (FAQ)",
      "faqPage.lead": "Jawapan ringkas tentang STiM Edisi 2026, modul relif 1-klik, versi DEMO dan lesen seumur hidup.",
      "faqPage.side.index": "Pusat Bantuan",
      "faqPage.side.title": "Panduan & Sokongan",
      "faqPage.side.lead": "Perlukan sebut harga rasmi atau bantuan pemasangan di sekolah? Hubungi kami terus.",
      "faqPage.side.boxTitle": "Sokongan Pelanggan STiM",
      "faqPage.side.boxDesc": "Kami membantu pentadbir daripada pemasangan hingga cetakan rasmi A4.",

      /* Contact Page */
      "contactPage.breadcrumb": "Hubungi",
      "contactPage.title": "Hubungi & Lesen Sekolah STiM",
      "contactPage.lead": "Urusan pembelian lesen sekolah, sebut harga rasmi, bantuan teknikal dan saluran Telegram STiM.",
      "contactPage.left.index": "Saluran Rasmi",
      "contactPage.left.title": "Meja Sokongan STiM",
      "contactPage.left.desc": "Sedia membantu PK Pentadbiran, Penyelaras Jadual Waktu dan pihak pengurusan sekolah.",
      "contactPage.emailCard.title": "E-mel Rasmi",
      "contactPage.emailCard.desc": "Hubungi mana-mana alamat e-mel rasmi kami untuk sebut harga sekolah atau bantuan teknikal:",
      "contactPage.copy": "Salin",
      "contactPage.copied": "Disalin!",
      "contactPage.telegramCard.title": "Saluran Telegram Rasmi STiM",
      "contactPage.telegramCard.desc": "Tekan butang di bawah untuk maklumat lanjut, hebahan kemas kini dan panduan penggunaan STiM.",
      "contactPage.telegramCard.cta": "Buka Telegram Rasmi STiM",
      "contactPage.hoursCard.title": "Waktu Operasi",
      "contactPage.hoursCard.desc": "Isnin – Jumaat: 9:00 PG – 5:00 PTG (MYT). Maklum balas dalam 1–2 hari bekerja.",
      "contactPage.form.title": "Hantar Pertanyaan",
      "contactPage.form.desc": "Isi borang di bawah untuk menghantar pertanyaan terus ke e-mel rasmi pasukan sokongan STiM tanpa perlu membuka aplikasi e-mel.",
      "contactPage.form.name": "Nama Penuh / Sekolah",
      "contactPage.form.namePh": "cth: Cikgu Ahmad · SK Taman Jaya",
      "contactPage.form.email": "Alamat E-mel",
      "contactPage.form.emailPh": "nama@moe-dl.edu.my atau e-mel peribadi",
      "contactPage.form.topic": "Topik",
      "contactPage.form.optLicensing": "Pembelian & Lesen Sekolah STiM",
      "contactPage.form.optSupport": "Sokongan Teknikal & Pemasangan STiM",
      "contactPage.form.optUpcoming": "Pertanyaan STiM Demo Version",
      "contactPage.form.optGeneral": "Pertanyaan Umum",
      "contactPage.form.message": "Mesej",
      "contactPage.form.messagePh": "Nyatakan nama sekolah, sistem (Windows/macOS) atau pertanyaan tentang STiM...",
      "contactPage.form.submit": "Hantar Pertanyaan",
      "contactPage.form.sending": "Menghantar pertanyaan...",
      "contactPage.form.prefill": "Salam Cikgu Jay Resources,\n\nSaya berminat mendapatkan maklumat / lesen rasmi bagi perisian ",
      "contactPage.form.errName": "Sila masukkan nama penuh atau nama sekolah (sekurang-kurangnya 2 aksara).",
      "contactPage.form.errEmail": "Sila masukkan alamat e-mel yang sah (cth: nama@moe-dl.edu.my).",
      "contactPage.form.errMessage": "Sila tulis mesej sekurang-kurangnya 10 aksara supaya kami dapat membantu dengan tepat.",
      "contactPage.form.errValidationTitle": "Sila semak maklumat borang.",
      "contactPage.form.errValidationBody": "Lengkapkan ruangan bertanda merah sebelum menghantar.",
      "contactPage.form.successTitle": "Pertanyaan anda berjaya dihantar!",
      "contactPage.form.successBody": "Mesej telah diterima oleh meja sokongan STiM (jaypah2@gmail.com & ahmedbaihaki01@gmail.com). Kami akan membalas dalam 1–2 hari bekerja.",
      "contactPage.form.activationTitle": "Pengaktifan sekali sahaja diperlukan oleh pentadbir.",
      "contactPage.form.activationBody": "Pautan pengaktifan telah dihantar ke jaypah2@gmail.com. Buat sementara waktu, anda boleh",
      "contactPage.form.errSendTitle": "Penghantaran gagal.",
      "contactPage.form.errSendBody": "Pelayan tidak menerima penghantaran buat masa ini. Sila cuba lagi, atau gunakan",
      "contactPage.form.errTimeout": "Sambungan tamat masa (timeout). Sila semak internet anda dan cuba lagi.",
      "contactPage.form.errNetwork": "Tidak dapat menghubungi pelayan e-mel buat masa ini. Sila semak sambungan internet anda.",
      "contactPage.form.errConfigTitle": "Penghantaran borang belum dikonfigurasi.",
      "contactPage.form.errFallbackLead": "Sebagai alternatif, anda boleh",
      "contactPage.form.fallbackMail": "hantar melalui aplikasi e-mel",
      "contactPage.form.orTelegram": "atau hubungi",

      /* Legal Pages */
      "privacyPage.title": "Dasar Privasi",
      "privacyPage.lead": "Pengurusan maklumat pelanggan dan keselamatan data pelesenan STiM.",
      "privacyPage.h1": "1. Maklumat Dikumpul",
      "privacyPage.p1": "Kami hanya mengumpul nama, e-mel, nama sekolah dan rujukan transaksi bagi penghantaran lesen serta sokongan STiM. Data jadual sekolah anda kekal 100% di komputer anda sendiri.",
      "privacyPage.h2": "2. Keselamatan Pembayaran",
      "privacyPage.p2": "Transaksi diproses melalui gerbang berlesen (Billplz / BCL, ToyyibPay, CHIP). Tiada maklumat kad atau perbankan disimpan di laman ini.",
      "privacyPage.h3": "3. Tujuan Penggunaan",
      "privacyPage.li1": "Menghantar pautan pemasangan STiM, lesen rasmi dan panduan pengguna.",
      "privacyPage.li2": "Menyediakan bantuan teknikal dan penghantaran semula lesen.",
      "privacyPage.li3": "Menyampaikan kemas kini percuma STiM mengikut kesesuaian sekolah.",
      "privacyPage.h4": "4. Kerahsiaan Data",
      "privacyPage.p4": "Maklumat pelanggan tidak dijual atau dikongsi kepada pihak ketiga.",
      "privacyPage.h5": "5. Hubungi Kami",
      "privacyPage.p5": "Sebarang pertanyaan privasi boleh diajukan ke jaypah2@gmail.com atau ahmedbaihaki01@gmail.com.",

      "termsPage.title": "Terma & Syarat",
      "termsPage.lead": "Garis panduan pelesenan seumur hidup dan hak cipta STiM oleh Cikgu Jay Resources.",
      "termsPage.h1": "1. Hak Pelesenan",
      "termsPage.p1": "Setiap pembelian STiM memberikan lesen seumur hidup bukan eksklusif dan tidak boleh dipindah milik bagi sekolah atau institusi berdaftar.",
      "termsPage.h2": "2. Hak Cipta & Larangan Edaran",
      "termsPage.p2": "Dilarang menjual semula, memuat naik secara terbuka atau mengedar salinan perisian penuh dan imej Cikgu Jay Resources tanpa kebenaran bertulis.",
      "termsPage.h3": "3. Penghantaran Digital",
      "termsPage.p3": "Pautan pemasangan dan lesen dihantar ke e-mel berdaftar selepas pembayaran disahkan.",
      "termsPage.h4": "4. Sokongan & Kemas Kini",
      "termsPage.p4": "Sokongan rasmi dan kemas kini berterusan disediakan kepada pemegang lesen sah STiM pada Windows dan macOS.",

      /* Software Update Centre — Shared, STiM & STiM Helper */
      "uc.breadcrumb": "Pusat Kemas Kini Perisian",
      "uc.action.downloadHelper": "Muat Turun STiM Helper",
      "uc.action.getLicense": "Dapatkan Lesen Sekolah",
      "uc.action.stimUpdates": "Kemas Kini STiM",
      "uc.action.getStimUpdate": "Dapatkan Kemas Kini STiM",
      "uc.action.whatsNew": "Apa Yang Baharu",
      "uc.action.history": "Sejarah Versi",
      "uc.action.viewHistory": "Lihat Sejarah Versi",
      "uc.action.requirements": "Keperluan Sistem",
      "uc.action.support": "Bantuan dan Sokongan",
      "uc.action.viewUpdates": "Lihat Kemas Kini",
      "uc.sh.title": "STiM Helper — Pusat Muat Turun Rasmi",
      "uc.sh.lead": "Aplikasi diagnostik dan penyelesaian masalah khusus untuk pengguna STiM.",
      "uc.sh.loading": "Memuatkan maklumat keluaran rasmi STiM Helper...",
      "uc.sh.changelogTitle": "Nota Keluaran (Changelog)",
      "uc.sh.noChangelog": "Tiada nota keluaran diterbitkan buat masa ini.",
      "uc.sh.sysTitle": "Spesifikasi & Pemasangan",
      "uc.sh.sys1": "Windows 10 / 11 (64-bit) atau macOS 12+",
      "uc.sh.sys2": "Minimum 4 GB RAM & 300 MB ruang storan",
      "uc.sh.sys3": "Semakan integriti SHA-256 disediakan bagi setiap pakej",
      "uc.sh.historyTitle": "Semua Keluaran Diterbitkan",
      "uc.sh.noHistory": "Belum ada sejarah versi diterbitkan.",
      "uc.stim.index": "Kemas Kini Rasmi STiM",
      "uc.stim.title": "Kemas Kini Rasmi STiM",
      "uc.stim.lead": "Semak versi stabil terkini STiM, nota penambahbaikan, keserasian Windows & macOS serta muat turun pakej rasmi bagi pemegang lesen.",
      "uc.stim.sysTitle": "Keperluan Sistem STiM",
      "uc.stim.sys1": "Windows 10 / 11 (64-bit) atau macOS 12+ (Intel & Apple Silicon)",
      "uc.stim.sys2": "Beroperasi 100% luar talian · Minimum 4 GB RAM & 500 MB storan",
      "uc.stim.sys3": "Aktivasi menggunakan Lesen Sekolah STiM yang sah · Semakan SHA-256 rasmi",
      "uc.hub.title": "Pusat Kemas Kini Perisian CikguJayResources",
      "uc.hub.lead": "Sumber rasmi tunggal untuk keluaran stabil, nota perubahan (changelog) dan pakej pemasangan bagi perisian STiM serta STiM Helper.",

      /* SAM (STiM Across Malaysia) */
      "sam.home.subtitle": "Dipercayai warga pendidik di seluruh Malaysia.",
      "sam.home.loadingCounter": "Sekolah Bersama STiM",
      "sam.home.cta": "Terokai SAM →",
      "sam.dir.subtitle": "Rangkaian sekolah pengguna STiM di seluruh Malaysia.",
      "sam.dir.searchLabel": "Cari Sekolah",
      "sam.dir.searchPlaceholder": "Nama sekolah, kod atau daerah...",
      "sam.dir.stateLabel": "Negeri",
      "sam.dir.districtLabel": "Daerah",
      "sam.dir.catLabel": "Kategori",
      "sam.dir.sortLabel": "Susunan",
      "sam.dir.sortAsc": "Abjad (A → Z)",
      "sam.dir.sortDesc": "Abjad (Z → A)",
      "sam.dir.sortState": "Mengikut Negeri",
      "sam.dir.clearFilters": "Kosongkan Penapis",
      "sam.dir.ctaTitle": "Ingin menyertai rangkaian sekolah pengguna STiM di seluruh Malaysia?",
      "sam.dir.viewList": "Senarai Sekolah",
      "sam.dir.viewMap": "Peta Malaysia",
      "sam.map.badge": "Peta Interaktif Malaysia",
      "sam.map.subtitle": "Dari satu sekolah ke seluruh Malaysia. Lihat perkembangan komuniti pengguna STiM.",
      "sam.map.cta": "Terokai Peta SAM →"
    },

    en: {
      /* Page Titles */
      "meta.title.home": "STiM — Automated School Timetables & Relief in 30 Seconds | Cikgu Jay Resources",
      "meta.title.products": "STiM — School Timetable & Relief Software | Cikgu Jay Resources",
      "meta.title.pdp": "STiM Full Specifications — Cikgu Jay Resources",
      "meta.title.about": "About Us — Cikgu Jay Resources",
      "meta.title.faq": "STiM FAQ — Cikgu Jay Resources",
      "meta.title.contact": "Contact & STiM School Licensing — Cikgu Jay Resources",
      "meta.title.privacy": "Privacy Policy — Cikgu Jay Resources",
      "meta.title.terms": "Terms & Conditions — Cikgu Jay Resources",
      "meta.title.stimHelper": "STiM Helper — Official Download & Update Centre | Cikgu Jay Resources",
      "meta.title.updates": "Official Software Update Centre — Cikgu Jay Resources",
      "meta.title.sam": "STiM Across Malaysia (SAM) — STiM School Network | Cikgu Jay Resources",

      /* Accessibility & Navigation */
      "a11y.skip": "Skip to main content",
      "nav.home": "Home",
      "nav.products": "STiM",
      "nav.stimHelper": "STiM Helper",
      "nav.updates": "Update Centre",
      "nav.features": "Features",
      "nav.pricing": "Pricing",
      "nav.about": "About",
      "nav.faq": "FAQ",
      "nav.contact": "Contact",
      "nav.explore": "Get STiM",
      "nav.allProducts": "Showcase & Pricing",
      "nav.schoolLicensing": "School License",
      "nav.tagline": "Smarter Tools. Better Teaching.",
      "nav.langAria": "Switch website language",

      /* Telegram Official Channel */
      "telegram.cta": "Official STiM Telegram",
      "telegram.ctaLong": "Join Official STiM Telegram",
      "telegram.floating": "STiM Telegram",
      "telegram.footer": "Official STiM Telegram",

      /* Hero Section */
      "hero.title.line1": "School Timetables & Relief",
      "hero.title.line2": "Generated in 30 Seconds.",
      "hero.desc": "Generate clash-free timetables, assign 1-click relief teachers, and print school-logo A4 sheets directly from your computer.",
      "hero.capsule": "STiM 2026 Edition · Windows & macOS · 100% Offline",
      "hero.cta.primary": "Buy STiM · RM 299",
      "hero.cta.demo": "Try Free Demo",
      "hero.cta.demoPill": "FREE",
      "hero.trust1": "0 Clashes",
      "hero.trust2": "19 Smart Constraints",
      "hero.trust3": "One-Time Lifetime License",

      /* KPI Band */
      "kpi.1.unit": "Sec",
      "kpi.1.label": "Full Generation",
      "kpi.2.label": "Clashes",
      "kpi.3.unit": "-Click",
      "kpi.3.label": "Relief Teachers",
      "kpi.4.label": "Lifetime License",

      /* Section: Main STiM Product Showcase */
      "products.index": "Official School Software",
      "products.title1": "STiM 2026 Edition.",
      "products.title2": "Browse 12 real screens.",
      "products.lead": "Inspect the official poster and 11 live STiM v2.0 screens. Click any view to zoom full screen.",
      "products.viewAll": "Full Specifications",

      /* Section: Core Capabilities & Bento */
      "cap.index": "STiM Capabilities",
      "cap.title1": "One desktop app.",
      "cap.title2": "Timetables & relief solved fast.",
      "cap.lead": "Built around real primary and secondary school structures across Malaysia (SK, SMK, SJK).",

      "cap.hero1.badge": "Scheduling Engine",
      "cap.hero1.title": "30-Second Auto Timetable Engine",
      "cap.hero1.desc": "Enter school data once. STiM schedules every weekly period using 14 mandatory hard rules (zero teacher, class, lab, or break clashes) and 5 tunable soft rules.",
      "cap.hero1.b1": "Real-time ConflictChecker audit on every slot",
      "cap.hero1.b2": "Supports 44 to 46+ weekly periods across all years & forms",
      "cap.hero1.b3": "Run full auto-generation or fine-tune manually anytime",
      "cap.hero1.flowTitle": "STiM Engine Flow",
      "cap.hero1.flowStatus": "0 Clashes",
      "cap.hero1.nodeIn": "Teachers & Classes",
      "cap.hero1.nodeCore": "STiM Engine · 19 Rules",
      "cap.hero1.nodeOut1": "A4 Print Packs",
      "cap.hero1.nodeOut2": "0 Clashes",
      "cap.hero1.nodeOut3": "Excel .xlsx",

      "cap.hero2.badge": "New Module",
      "cap.hero2.title": "1-Click Relief Teachers",
      "cap.hero2.desc": "Handle morning absences in seconds. Smart Relief ranks teachers fairly by daily load, monthly history, and class familiarity.",
      "cap.hero2.b1": "1-click auto-relief with transparent suitability scores",
      "cap.hero2.b2": "Instant WhatsApp summary ready to paste into school groups",
      "cap.hero2.b3": "Print A4 Relief Schedules & 4-in-1 sign-off Relief Slips",

      "cap.preview": "View screen",
      "cap.card1.title": "Sessions, Dual-Bell & 15m PKR",
      "cap.card1.desc": "Supports morning/afternoon sessions, staggered cohort breaks, 15-min PKR, Assembly, KOKUM, and custom school logos.",
      "cap.card2.title": "Concurrent Pairs & Special Rooms",
      "cap.card2.desc": "Handles concurrent pairs (PI/PM, BA/BKD), multi-teacher classes (Tasmik, ANM), combined classes, double periods, and labs.",
      "cap.card3.title": "Workload Caps & Blocked Slots",
      "cap.card3.desc": "Enforce daily and weekly teacher limits, block admin meetings or duty periods, and monitor balanced workload bars.",
      "cap.card4.title": "Drag & Drop + Slot Locking",
      "cap.card4.desc": "Swap periods across Class, Teacher, or Master Grid views, lock key slots before re-running, and keep version history.",
      "cap.card5.title": "School-Logo A4 & Excel Export",
      "cap.card5.desc": "Print official Class, Teacher, Master Grid, A4 Relief, and 4-in-1 Slip packs with your logo, or export straight to .xlsx.",
      "cap.card6.title": "100% Offline · Win & Mac",
      "cap.card6.desc": "Runs smoothly without internet on Windows & macOS. All records stay private on your school computer for life.",

      /* Section: Before vs With STiM Comparison */
      "compare.index": "Real School Impact",
      "compare.title1": "Weeks of manual work.",
      "compare.title2": "Finished in minutes.",
      "compare.lead": "Compare manual spreadsheet scheduling against STiM automation.",
      "compare.before.title": "Manual Spreadsheets & Paper",
      "compare.before.1": "Days spent checking teacher, class, and lab clashes by hand.",
      "compare.before.2": "Hard to coordinate dual-bell breaks and concurrent PI/PM subjects.",
      "compare.before.3": "Morning rush searching for free teachers and re-typing WhatsApp lists.",
      "compare.before.4": "Uneven relief loads with no automated monthly tracking.",
      "compare.before.5": "Manual formatting before printing clean schedules for every class.",
      "compare.after.title": "With STiM (2026 Edition)",
      "compare.after.1": "Whole-school timetable generated in 30 seconds with zero clashes.",
      "compare.after.2": "Built-in dual-bell profiles, 15-min PKR, Tasmik/ANM, and PI/PM pairs.",
      "compare.after.3": "1-Click Relief picks fair replacements, copies WhatsApp text, and prints slips.",
      "compare.after.4": "Teaching loads and monthly relief history scored automatically.",
      "compare.after.5": "One-click school-logo A4 print packs and Excel (.xlsx) export offline.",

      /* Section: Customer Experiences & Testimonials */
      "testimonials.index": "Customer Experiences",
      "testimonials.title1": "Real Stories From",
      "testimonials.title2": "STiM Educators.",
      "testimonials.tab.pc": "Customer Support & Consultation",
      "testimonials.tab.yb": "Customer Success Stories",
      "testimonials.pc.desc": "Bimbingan dan sokongan bersama pengguna STiM, daripada pertanyaan awal sehingga penyelesaian masalah.",
      "testimonials.yb.desc": "Pengalaman sebenar warga pendidik yang berjaya menghasilkan jadual waktu sekolah menggunakan STiM.",
      "testimonials.pc.alt": "STiM customer support and consultation conversation",
      "testimonials.yb.alt": "STiM teacher success story feedback",
      "testimonials.cta.title": "Bersedia untuk memudahkan pengurusan jadual waktu sekolah anda?",
      "testimonials.cta.whatsapp": "Hubungi Kami via WhatsApp",
      "testimonials.cta.telegram": "Sertai Komuniti STiM",

      /* Section: Transparent Pricing */
      "pricing.index": "Simple Pricing",
      "pricing.title1": "Pay once.",
      "pricing.title2": "Use for life.",
      "pricing.lead": "Try the free DEMO version first, or lock in the 70% launch discount before January 2027.",
      "pricing.demo.name": "DEMO Version",
      "pricing.demo.sub": "Test on your own school computer before purchasing.",
      "pricing.demo.price": "RM 0",
      "pricing.demo.cadence": "Free · Direct Google Drive download",
      "pricing.demo.b1": "Instant download directly from Google Drive",
      "pricing.demo.b2": "Test the real STiM interface and workflow",
      "pricing.demo.b3": "No account registration required",
      "pricing.demo.b4": "Compatible with Windows & macOS",
      "pricing.demo.cta": "Download Free Demo",

      "pricing.full.ribbon": "70% OFF · Until Jan 2027",
      "pricing.full.name": "STiM Full License",
      "pricing.full.sub": "Complete scheduling & relief suite for schools (SK, SMK, SJK).",
      "pricing.full.price": "RM 299",
      "pricing.full.orig": "RM 1,000",
      "pricing.full.cadence": "One-time lifetime payment · Zero annual fees",
      "pricing.full.b1": "30-second auto timetable engine (19 smart constraints)",
      "pricing.full.b2": "1-Click Relief Teacher module + WhatsApp summary",
      "pricing.full.b3": "100% offline on Windows & macOS (private local data)",
      "pricing.full.b4": "School-logo A4 print packs, 4-in-1 slips & Excel export",
      "pricing.full.b5": "Continuous free updates tailored to school needs",
      "pricing.full.cta": "Buy STiM Now",

      /* Section: How It Works (4 Steps) */
      "steps.index": "Risk-Free Start",
      "steps.title1": "4 simple steps",
      "steps.title2": "to get started.",
      "steps.lead": "Try the free DEMO first, then activate your school's lifetime license.",
      "steps.1.title": "Download Free DEMO",
      "steps.1.desc": "Grab the free STiM DEMO on Google Drive and test it on your machine.",
      "steps.2.title": "Claim Full License",
      "steps.2.desc": "Lock in RM 299 (normally RM 1,000) — pay once for lifetime use.",
      "steps.3.title": "Install Offline",
      "steps.3.desc": "Install on Windows or macOS. All school data stays privately on your computer.",
      "steps.4.title": "Generate & Print",
      "steps.4.desc": "Generate clash-free schedules in 30 seconds, run 1-click relief, and print A4 packs.",

      /* Section: Brand Story */
      "story.index": "Built for Educators",
      "story.title1": "Cikgu Jay Resources.",
      "story.title2": "Crafted from real school work.",
      "story.p1": "STiM is engineered around the daily responsibilities of Senior Assistants and Timetable Coordinators in Malaysia — from staggered breaks and concurrent subjects to fair morning relief.",
      "story.p2": "Our mission is straightforward: fast offline desktop software that teams master immediately, paid once for lifetime use with ongoing school-focused updates.",
      "story.cta": "About Cikgu Jay Resources",
      "story.pillar1.label": "Flagship Software",
      "story.pillar1.val": "STiM — School Timetable Manager (Timetable & Relief)",
      "story.pillar2.label": "Platform & Privacy",
      "story.pillar2.val": "Windows & macOS · 100% Offline",
      "story.pillar3.label": "License & Updates",
      "story.pillar3.val": "Lifetime One-Time License · Ongoing Updates",

      /* Section: FAQ */
      "faq.index": "FAQ",
      "faq.title1": "Common questions",
      "faq.title2": "about STiM.",
      "faq.lead": "Clear answers on computer compatibility, relief automation, free DEMO, and lifetime licensing.",
      "faq.support.title": "Need more info or a school quotation?",
      "faq.support.desc": "Reach our support desk or join the official STiM Telegram channel for fast guidance.",
      "faq.support.cta": "Contact Us",
      "faq.q1": "Can I try STiM before buying?",
      "faq.a1": "Yes. STiM DEMO is free to download from Google Drive so you can test the real interface and workflow on your computer before buying the full license.",
      "faq.q2": "Does STiM need an internet connection?",
      "faq.a2": "No. STiM runs 100% offline on Windows and macOS. Your teacher, class, and schedule database stays safely on your school computer.",
      "faq.q3": "Is RM 299 a yearly fee or a lifetime license?",
      "faq.a3": "RM 299 is a single one-time payment for lifetime use with zero annual fees. This 70% discount off RM 1,000 runs until January 2027 and includes ongoing updates.",
      "faq.q4": "Can STiM assign daily relief teachers automatically?",
      "faq.a4": "Yes. The 1-Click Relief Module scores available teachers fairly by load and monthly history, copies WhatsApp summaries instantly, and prints A4 Relief Schedules and 4-in-1 Slips.",
      "faq.q5": "Does STiM support dual-bell breaks, 15m PKR, and concurrent subjects?",
      "faq.a5": "Yes. STiM supports morning/afternoon sessions, dual-bell staggered breaks, 15-min PKR, concurrent pairs (PI/PM, BA/BKD), multi-teacher collaboration (Tasmik, ANM), combined classes, and special rooms.",
      "faq.q6": "How do payment, delivery, and technical support work?",
      "faq.a6": "Click Buy STiM for secure FPX checkout via Billplz / BCL. Installer links, license, and guides arrive via email. Support is available at jaypah2@gmail.com, ahmedbaihaki01@gmail.com, or our official STiM Telegram channel.",

      /* Section: Final CTA */
      "cta.badge": "Ready to Start · 70% Off Until Jan 2027",
      "cta.title": "Finish school timetables & daily relief without the stress.",
      "cta.desc": "Get STiM 2026 for RM 299 (normally RM 1,000). One-time lifetime license, 100% offline on Windows & macOS.",
      "cta.btnBuy": "Buy STiM · RM 299",
      "cta.btnDemo": "Free Demo",

      /* Section: Footer */
      "footer.desc": "Creators of STiM — offline school timetable and 1-click relief teacher software for Malaysian schools.",
      "footer.nav": "Navigation",
      "footer.categories": "STiM 2026 Edition",
      "footer.software": "Software & Updates",
      "footer.link.updateCentre": "Software Update Centre",
      "footer.link.sam": "SAM — Schools Using STiM",
      "footer.link.stimUpdates": "Official STiM Updates",
      "footer.link.stimHelper": "Download STiM Helper",
      "footer.link.overview": "Showcase & Pricing",
      "footer.link.specs": "Full Specifications",
      "footer.link.demo": "Download Demo (Free)",
      "footer.link.buy": "Order License (RM 299)",
      "footer.contact": "Contact & Support",
      "footer.hours": "Mon – Fri, 9:00 AM – 5:00 PM (MYT)",
      "footer.inquiry": "Inquiry Form",
      "footer.rights": "© 2026 Cikgu Jay Resources. All rights reserved.",
      "footer.privacy": "Privacy Policy",
      "footer.terms": "Terms & Conditions",

      /* Catalog Page */
      "catalogPage.title": "STiM — School Timetable Manager",
      "catalogPage.lead": "Automated school timetable & 1-click relief software running 100% offline on Windows and macOS.",

      /* About Page */
      "aboutPage.breadcrumb": "About",
      "aboutPage.title": "Profile & Direction",
      "aboutPage.lead": "Building STiM to save hours for Senior Assistants and Timetable Coordinators.",
      "aboutPage.intro.title": "Smarter Tools. Better Teaching.",
      "aboutPage.intro.lead": "Cikgu Jay Resources builds practical desktop tools tailored to Malaysian school scheduling.",
      "aboutPage.intro.callout": "Our goal is clear: clash-free whole-school timetables in 30 seconds and fair morning relief in 1 click.",
      "aboutPage.h1": "Why We Built STiM",
      "aboutPage.p1": "Coordinating master timetables and morning relief requires accuracy across staggered breaks, dual-bell sessions, concurrent subjects, and teacher workload caps.",
      "aboutPage.p2": "STiM replaces weeks of spreadsheet editing with a 100% offline desktop engine for Windows and macOS, complete with school-logo A4 printing and Excel export.",
      "aboutPage.h2": "STiM Engineering Principles",
      "aboutPage.li1": "Clarity First: Clean layouts Senior Assistants and Coordinators master on day one.",
      "aboutPage.li2": "Malaysian School Ready: Dual-bell breaks, 15m PKR, PI/PM, BA/BKD, Tasmik/ANM, combined classes, and labs.",
      "aboutPage.li3": "100% Offline Privacy: All school data stays privately on your machine with zero cloud subscriptions.",
      "aboutPage.li4": "Lifetime License & Updates: Single one-time payment with ongoing improvements for schools.",
      "aboutPage.h3": "Dedicated Focus on STiM",
      "aboutPage.p3": "All research and support focus goes into STiM so SK, SMK, and SJK schools rely on consistent scheduling year after year.",
      "aboutPage.cta1": "View STiM & Free Demo",
      "aboutPage.cta2": "Contact Us",

      /* FAQ Page */
      "faqPage.title": "STiM Frequently Asked Questions",
      "faqPage.lead": "Clear answers on STiM 2026 Edition, 1-click relief, free DEMO, and lifetime licensing.",
      "faqPage.side.index": "Help Desk",
      "faqPage.side.title": "Ordering & Support",
      "faqPage.side.lead": "Need an official school quotation or setup help? Reach out directly.",
      "faqPage.side.boxTitle": "STiM Support Desk",
      "faqPage.side.boxDesc": "We guide school teams from installation to official A4 printing.",

      /* Contact Page */
      "contactPage.breadcrumb": "Contact",
      "contactPage.title": "Contact & STiM Licensing",
      "contactPage.lead": "Direct support for school licensing, quotations, technical assistance, and the official STiM Telegram channel.",
      "contactPage.left.index": "Official Channels",
      "contactPage.left.title": "STiM Support Desk",
      "contactPage.left.desc": "Ready to assist Senior Assistants, Timetable Coordinators, and school administrators.",
      "contactPage.emailCard.title": "Official Email",
      "contactPage.emailCard.desc": "Reach either of our official support emails for licensing, quotations, or technical help:",
      "contactPage.copy": "Copy",
      "contactPage.copied": "Copied!",
      "contactPage.telegramCard.title": "Official STiM Telegram Channel",
      "contactPage.telegramCard.desc": "Join our Telegram channel for updates, quick walkthroughs, and further STiM details.",
      "contactPage.telegramCard.cta": "Open Official STiM Telegram",
      "contactPage.hoursCard.title": "Operating Hours",
      "contactPage.hoursCard.desc": "Mon – Fri: 9:00 AM – 5:00 PM (MYT). Replies within 1–2 business days.",
      "contactPage.form.title": "Send Inquiry",
      "contactPage.form.desc": "Fill out the form below to send your inquiry directly to our STiM support emails without opening an email client.",
      "contactPage.form.name": "Full Name / School",
      "contactPage.form.namePh": "e.g. Cikgu Ahmad · SK Taman Jaya",
      "contactPage.form.email": "Email Address",
      "contactPage.form.emailPh": "name@moe-dl.edu.my or personal email",
      "contactPage.form.topic": "Topic",
      "contactPage.form.optLicensing": "STiM Order & School Licensing",
      "contactPage.form.optSupport": "STiM Technical & Setup Support",
      "contactPage.form.optUpcoming": "STiM Demo Version Inquiry",
      "contactPage.form.optGeneral": "General Inquiry",
      "contactPage.form.message": "Message",
      "contactPage.form.messagePh": "Include your school name, OS (Windows/macOS), or question about STiM...",
      "contactPage.form.submit": "Send Inquiry",
      "contactPage.form.sending": "Sending inquiry...",
      "contactPage.form.prefill": "Hello Cikgu Jay Resources,\n\nI would like to inquire about ",
      "contactPage.form.errName": "Please enter your full name or school name (at least 2 characters).",
      "contactPage.form.errEmail": "Please enter a valid email address (e.g. name@moe-dl.edu.my).",
      "contactPage.form.errMessage": "Please enter a message of at least 10 characters so we can assist accurately.",
      "contactPage.form.errValidationTitle": "Please review the form fields.",
      "contactPage.form.errValidationBody": "Fix the highlighted fields before submitting.",
      "contactPage.form.successTitle": "Your inquiry was sent successfully!",
      "contactPage.form.successBody": "Our STiM support desk (jaypah2@gmail.com & ahmedbaihaki01@gmail.com) has received your message and will reply within 1–2 business days.",
      "contactPage.form.activationTitle": "One-time administrator activation required.",
      "contactPage.form.activationBody": "An activation link has been sent to jaypah2@gmail.com. Meanwhile, you can",
      "contactPage.form.errSendTitle": "Submission failed.",
      "contactPage.form.errSendBody": "The mail server did not accept the submission. Please try again, or use",
      "contactPage.form.errTimeout": "Request timed out. Please check your internet connection and try again.",
      "contactPage.form.errNetwork": "Unable to reach the mail server right now. Please check your internet connection.",
      "contactPage.form.errConfigTitle": "Form endpoint is not configured.",
      "contactPage.form.errFallbackLead": "Alternatively, you can",
      "contactPage.form.fallbackMail": "send via your email app",
      "contactPage.form.orTelegram": "or message",

      /* Legal Pages */
      "privacyPage.title": "Privacy Policy",
      "privacyPage.lead": "How we manage customer contact and STiM licensing records.",
      "privacyPage.h1": "1. Collected Details",
      "privacyPage.p1": "We collect only your name, email, school name, and transaction reference for license delivery and support. Your timetable database stays 100% offline on your computer.",
      "privacyPage.h2": "2. Payment Security",
      "privacyPage.p2": "Payments are processed via licensed gateways (Billplz / BCL, ToyyibPay, CHIP). No banking or card credentials are stored here.",
      "privacyPage.h3": "3. Usage",
      "privacyPage.li1": "Delivering STiM installer links, official licenses, and user guides.",
      "privacyPage.li2": "Providing technical support and license recovery.",
      "privacyPage.li3": "Sharing free ongoing STiM updates for schools.",
      "privacyPage.h4": "4. Data Confidentiality",
      "privacyPage.p4": "Customer and school records are never sold or shared with third parties.",
      "privacyPage.h5": "5. Contact",
      "privacyPage.p5": "Email privacy questions directly to jaypah2@gmail.com or ahmedbaihaki01@gmail.com.",

      "termsPage.title": "Terms & Conditions",
      "termsPage.lead": "Lifetime licensing and copyright terms for STiM by Cikgu Jay Resources.",
      "termsPage.h1": "1. Software License",
      "termsPage.p1": "Each STiM purchase grants a non-exclusive, non-transferable lifetime license for the registered school or institution.",
      "termsPage.h2": "2. Copyright & Redistribution",
      "termsPage.p2": "Reselling, public uploading, or unauthorized redistribution of full Cikgu Jay Resources software and images is prohibited.",
      "termsPage.h3": "3. Digital Delivery",
      "termsPage.p3": "Installer links and license details are sent via email upon confirmed payment.",
      "termsPage.h4": "4. Support & Updates",
      "termsPage.p4": "Official technical support and continuous updates are provided to verified STiM license holders on Windows and macOS.",

      /* Software Update Centre — Shared, STiM & STiM Helper */
      "uc.breadcrumb": "Software Update Centre",
      "uc.action.downloadHelper": "Download STiM Helper",
      "uc.action.getLicense": "Get School License",
      "uc.action.stimUpdates": "STiM Updates",
      "uc.action.getStimUpdate": "Get STiM Update",
      "uc.action.whatsNew": "What's New",
      "uc.action.history": "Version History",
      "uc.action.viewHistory": "View Version History",
      "uc.action.requirements": "System Requirements",
      "uc.action.support": "Help & Support",
      "uc.action.viewUpdates": "View Updates",
      "uc.sh.title": "STiM Helper — Official Download Centre",
      "uc.sh.lead": "Dedicated diagnostic and troubleshooting desktop application for STiM users.",
      "uc.sh.loading": "Loading official STiM Helper release information...",
      "uc.sh.changelogTitle": "Release Notes (Changelog)",
      "uc.sh.noChangelog": "No release notes have been published yet.",
      "uc.sh.sysTitle": "Specifications & Installation",
      "uc.sh.sys1": "Windows 10 / 11 (64-bit) or macOS 12+",
      "uc.sh.sys2": "Minimum 4 GB RAM & 300 MB storage space",
      "uc.sh.sys3": "Official SHA-256 integrity verification provided for every package",
      "uc.sh.historyTitle": "All Published Releases",
      "uc.sh.noHistory": "No published release history yet.",
      "uc.stim.index": "Official STiM Updates",
      "uc.stim.title": "Official STiM Updates",
      "uc.stim.lead": "Check the latest stable STiM release, improvements, Windows & macOS compatibility, and official packages for licensed schools.",
      "uc.stim.sysTitle": "STiM System Requirements",
      "uc.stim.sys1": "Windows 10 / 11 (64-bit) or macOS 12+ (Intel & Apple Silicon)",
      "uc.stim.sys2": "Runs 100% offline · Minimum 4 GB RAM & 500 MB storage",
      "uc.stim.sys3": "Activated with a valid STiM School License · Official SHA-256 verification",
      "uc.hub.title": "CikguJayResources Software Update Centre",
      "uc.hub.lead": "One official home for stable releases, changelogs, and verified installers for both STiM and STiM Helper.",

      /* SAM (STiM Across Malaysia) */
      "sam.home.subtitle": "Trusted by educators across Malaysia.",
      "sam.home.loadingCounter": "Schools With STiM",
      "sam.home.cta": "Explore SAM →",
      "sam.dir.subtitle": "The network of schools using STiM across Malaysia.",
      "sam.dir.searchLabel": "Search School",
      "sam.dir.searchPlaceholder": "School name, code, or district...",
      "sam.dir.stateLabel": "State",
      "sam.dir.districtLabel": "District",
      "sam.dir.catLabel": "Category",
      "sam.dir.sortLabel": "Sort By",
      "sam.dir.sortAsc": "Alphabetical (A → Z)",
      "sam.dir.sortDesc": "Alphabetical (Z → A)",
      "sam.dir.sortState": "By State",
      "sam.dir.clearFilters": "Clear Filters",
      "sam.dir.ctaTitle": "Ready to join the network of STiM schools across Malaysia?",
      "sam.dir.viewList": "School Directory",
      "sam.dir.viewMap": "Malaysia Map",
      "sam.map.badge": "Interactive Malaysia Map",
      "sam.map.subtitle": "From one school to all across Malaysia. Explore the growing community of STiM schools.",
      "sam.map.cta": "Explore SAM Map →"
    }
  };

  function getSavedLang() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "ms" || saved === "en") return saved;
    } catch (_) {}
    return DEFAULT_LANG;
  }

  let currentLang = getSavedLang();

  function t(key) {
    const dict = translations[currentLang] || translations[DEFAULT_LANG];
    if (dict && dict[key] !== undefined) return dict[key];
    if (translations[DEFAULT_LANG] && translations[DEFAULT_LANG][key] !== undefined) {
      return translations[DEFAULT_LANG][key];
    }
    return null;
  }

  function applyTranslations(lang) {
    currentLang = lang === "en" ? "en" : "ms";
    try {
      window.localStorage.setItem(STORAGE_KEY, currentLang);
    } catch (_) {}

    document.documentElement.setAttribute("lang", currentLang);

    const titleKey = document.body ? document.body.getAttribute("data-i18n-title") : null;
    if (titleKey && translations[currentLang][titleKey]) {
      document.title = translations[currentLang][titleKey];
    }

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (val !== null && val !== undefined) {
        el.textContent = val;
      }
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      const val = t(key);
      if (val !== null && val !== undefined) {
        el.setAttribute("placeholder", val);
      }
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      const val = t(key);
      if (val !== null && val !== undefined) {
        el.setAttribute("aria-label", val);
      }
    });

    document.querySelectorAll("[data-lang-switch]").forEach((btn) => {
      const targetLang = btn.getAttribute("data-lang-switch");
      const active = targetLang === currentLang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    document.dispatchEvent(
      new CustomEvent("cjr:langchange", { detail: { lang: currentLang } })
    );
  }

  function initLangSwitchers() {
    document.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-lang-switch]");
      if (!btn) return;
      const nextLang = btn.getAttribute("data-lang-switch");
      if (nextLang && nextLang !== currentLang) {
        applyTranslations(nextLang);
      }
    });

    applyTranslations(currentLang);
  }

  window.CJR = window.CJR || {};
  window.CJR.i18n = {
    getLang: function () {
      return currentLang;
    },
    setLang: applyTranslations,
    t: t
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLangSwitchers);
  } else {
    initLangSwitchers();
  }
})();
