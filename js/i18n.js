/**
 * ==========================================================================
 * CIKGU JAY RESOURCES — BILINGUAL INTERNATIONALIZATION ENGINE (BM & EN)
 * Default Initial Language: Bahasa Melayu ("ms")
 * Focus: STiM (School Timetable Manager) — Jadual Waktu & Relif Automatik
 * ==========================================================================
 */

(function () {
  "use strict";

  const STORAGE_KEY = "cjr_lang";
  const DEFAULT_LANG = "ms";

  const translations = {
    ms: {
      /* Page Titles */
      "meta.title.home": "STiM — Jana Jadual Waktu Sekolah & Relif Automatik Dalam 30 Saat | Cikgu Jay Resources",
      "meta.title.products": "STiM — Perisian Jadual Waktu & Guru Ganti Sekolah | Cikgu Jay Resources",
      "meta.title.pdp": "Spesifikasi Penuh STiM — Cikgu Jay Resources",
      "meta.title.about": "Tentang Kami — Cikgu Jay Resources",
      "meta.title.faq": "Soalan Lazim STiM (FAQ) — Cikgu Jay Resources",
      "meta.title.contact": "Hubungi & Lesen Sekolah STiM — Cikgu Jay Resources",
      "meta.title.privacy": "Dasar Privasi — Cikgu Jay Resources",
      "meta.title.terms": "Terma & Syarat — Cikgu Jay Resources",

      /* Accessibility & Navigation */
      "a11y.skip": "Langkau ke kandungan utama",
      "nav.home": "Utama",
      "nav.products": "STiM",
      "nav.features": "Keupayaan",
      "nav.about": "Tentang Kami",
      "nav.faq": "Soalan Lazim",
      "nav.contact": "Hubungi",
      "nav.explore": "Dapatkan STiM",
      "nav.allProducts": "Paparan & Harga STiM",
      "nav.schoolLicensing": "Lesen Sekolah",
      "nav.tagline": "Alatan Pintar. Pengajaran Lebih Baik.",
      "nav.langAria": "Tukar bahasa laman web",

      /* Hero Section — STiM Exclusive */
      "hero.eyebrow": "STiM Edisi 2026 · Windows & macOS · 100% Luar Talian",
      "hero.title.line1": "Urus Jadual Sekolah & Relif",
      "hero.title.line2": "Siap Automatik Dalam 30 Saat.",
      "hero.desc": "Jana jadual waktu penuh sekolah bebas pertindihan guru, kelas dan bilik khas, agih guru ganti secara adil dengan 1 klik, serta cetak A4 rasmi berlogo sekolah terus dari komputer anda.",
      "hero.cta.primary": "Beli STiM Sekarang (RM 299)",
      "hero.cta.demo": "DAPATKAN STiM DEMO",
      "hero.cta.demoPill": "PERCUMA",
      "hero.stat1.num": "30 Saat",
      "hero.stat1.label": "Janaan jadual penuh",
      "hero.stat2.num": "0 Pertindihan",
      "hero.stat2.label": "Guru, kelas & bilik khas",
      "hero.stat3.num": "1-Klik Relif",
      "hero.stat3.label": "Auto-agih & salin WhatsApp",
      "hero.stat4.num": "RM 299",
      "hero.stat4.label": "Beli sekali seumur hidup",
      "hero.poster.badge": "Edisi 2026 · SK / SMK / SJK",
      "hero.poster.zoom": "Klik untuk lihat 12 paparan sebenar STiM",
      "hero.poster.priceNote": "Harga Asal RM 1,000 · Diskaun 70% hingga Januari 2027",

      /* Section: Main STiM Product Showcase */
      "products.index": "Perisian Rasmi Sekolah",
      "products.title": "STiM — School Timetable Manager (Edisi 2026)",
      "products.lead": "Terokai poster rasmi dan 11 paparan antaramuka sebenar STiM v2.0. Klik mana-mana gambar untuk zum skrin penuh.",
      "products.viewAll": "Spesifikasi Penuh",

      /* Section: Core Strengths & Full Settings Showcase */
      "cap.index": "Keupayaan & Tetapan Lengkap",
      "cap.title": "Satu Perisian Untuk Jadual Induk & Guru Ganti Harian",
      "cap.lead": "Setiap tetapan dalam STiM dibina mengikut struktur sebenar sekolah rendah dan menengah di Malaysia (SK, SMK, SJK).",

      "cap.hero1.badge": "Enjin Penjadualan Pintar",
      "cap.hero1.title": "Jana Jadual Automatik Dalam 30 Saat Dengan 19 Kekangan",
      "cap.hero1.desc": "Masukkan data guru, kelas, subjek dan beban mengajar sekali sahaja. Enjin STiM menyusun ratusan slot mingguan secara automatik mengikut 14 Hard Constraints wajib (tiada tindih guru, kelas, bilik khas dan rehat) serta 5 Soft Constraints boleh laras pemberat.",
      "cap.hero1.b1": "Audit kualiti ConflictChecker masa nyata bagi setiap slot",
      "cap.hero1.b2": "Sokong 44 hingga 46+ waktu seminggu merentasi semua tahun & tingkatan",
      "cap.hero1.b3": "Boleh jana automatik penuh atau sunting terus secara manual",

      "cap.hero2.badge": "Modul Baharu · Guru Ganti Automatik",
      "cap.hero2.title": "Agihan Guru Ganti (Relif) Adil Dengan 1 Klik Sahaja",
      "cap.hero2.desc": "Urusan guru tidak hadir pada waktu pagi selesai dalam beberapa saat. Papan Cadangan Relif Pintar menyusun senarai guru paling sesuai mengikut skor kesesuaian, beban harian, sejarah ganti bulanan dan kesepadanan kelas.",
      "cap.hero2.b1": "Auto-Relif 1 Klik dengan skor kesesuaian telus setiap guru",
      "cap.hero2.b2": "Butang WhatsApp Ringkas — terus salin & hantar ke grup sekolah",
      "cap.hero2.b3": "Cetak Jadual Relif A4 rasmi & Slip Relif 4-dalam-1 sedia tandatangan",

      "cap.card1.title": "Tetapan Sesi, Dwi-Loceng & PKR 15 Minit",
      "cap.card1.desc": "Tetapkan sesi pagi atau petang, rehat berperingkat mengikut kohort (contoh: Tahun 1 berbeza dengan Tahun 2–6), slot Pembentukan Karakter (PKR 15m), Perhimpunan, KOKUM dan logo sekolah sendiri.",
      "cap.card2.title": "Subjek Serentak, Kolaborasi & Bilik Khas",
      "cap.card2.desc": "Sokong pasangan subjek serentak wajib (PI/PM, BA/BKD), kolaborasi berbilang guru dalam satu kelas (Tasmik, ANM), gabung kelas, waktu berkembar berturut serta kawalan makmal dan bilik khas.",
      "cap.card3.title": "Had Beban Guru & Sekat Masa Fleksibel",
      "cap.card3.desc": "Kawal had waktu maksimum harian dan mingguan bagi setiap guru, tandakan slot ketiadaan guru atau pentadbir, serta pantau bar peratusan beban mengajar supaya agihan kekal seimbang.",
      "cap.card4.title": "Sunting Drag & Drop, Kunci Slot & Sejarah Versi",
      "cap.card4.desc": "Seret dan tukar slot terus pada Jadual Kelas, Jadual Guru atau Master Grid. Kunci kelas atau guru tertentu sebelum janaan semula dan simpan sejarah versi jadual rasmi serta draf.",
      "cap.card5.title": "Cetakan A4 Rasmi Berlogo & Eksport Excel (.xlsx)",
      "cap.card5.desc": "Cetak pek lengkap Jadual Kelas, Jadual Individu Guru, Master Grid Keseluruhan, Jadual Relif A4 dan Slip Relif 4-dalam-1 berlogo sekolah, atau eksport terus ke fail Excel.",
      "cap.card6.title": "100% Luar Talian · Windows & macOS · Seumur Hidup",
      "cap.card6.desc": "Berfungsi sepenuhnya tanpa internet pada komputer Windows dan macOS. Semua data sekolah kekal selamat dalam komputer anda sendiri. Beli sekali untuk seumur hidup dan sentiasa dikemaskini mengikut kesesuaian sekolah.",

      /* Section: Before vs With STiM Comparison */
      "compare.index": "Perbezaan Nyata Di Sekolah",
      "compare.title": "Kerja Jadual Yang Dahulu Makan Masa Berminggu, Kini Siap Dalam Minit",
      "compare.lead": "Bandingkan beban penyusunan manual di pejabat sekolah dengan aliran kerja automatik STiM.",
      "compare.before.title": "Cara Manual / Helaian Biasa",
      "compare.before.1": "Ambil masa berhari-hari menyemak pertindihan guru, kelas dan makmal secara manual.",
      "compare.before.2": "Susah mengurus dwi-loceng, rehat berperingkat Tahun 1 vs Tahap 2 dan subjek serentak PI/PM.",
      "compare.before.3": "Setiap pagi tergesa-gesa mencari guru ganti dan menaip semula jadual relif di WhatsApp.",
      "compare.before.4": "Beban ganti tidak sekata kerana tiada rekod automatik kekerapan relif bulanan.",
      "compare.before.5": "Perlu format semula jadual satu persatu sebelum mencetak untuk guru dan papan kenyataan.",
      "compare.after.title": "Dengan STiM (Edisi 2026)",
      "compare.after.1": "Jana jadual penuh seluruh sekolah secara automatik dalam 30 saat dengan 0 pertindihan.",
      "compare.after.2": "Sokongan terbina untuk dwi-loceng, PKR 15 minit, kolaborasi Tasmik/ANM dan subjek serentak.",
      "compare.after.3": "Modul Relif 1-Klik memilih guru ganti paling adil, terus salin teks WhatsApp dan cetak slip.",
      "compare.after.4": "Rekod beban mengajar dan sejarah relif direkod automatik dengan skor kesesuaian telus.",
      "compare.after.5": "Cetak pek penuh A4 berlogo sekolah dan eksport Excel (.xlsx) dengan satu klik — 100% luar talian.",

      /* Section: How It Works (4 Steps) */
      "steps.index": "Mula Tanpa Risiko",
      "steps.title": "4 Langkah Mudah Mula Menggunakan STiM",
      "steps.lead": "Uji dahulu versi DEMO percuma di komputer sekolah anda sebelum mendapatkan lesen penuh seumur hidup.",
      "steps.1.title": "Muat Turun DEMO Percuma",
      "steps.1.desc": "Klik DAPATKAN STiM DEMO di Google Drive dan uji sendiri kelancaran sistem pada komputer anda.",
      "steps.2.title": "Dapatkan Lesen Penuh",
      "steps.2.desc": "Rebut harga diskaun RM 299 (harga asal RM 1,000), bayar sekali sahaja untuk kegunaan seumur hidup.",
      "steps.3.title": "Pasang 100% Luar Talian",
      "steps.3.desc": "Pasang perisian pada komputer Windows atau macOS sekolah — data kekal peribadi dan selamat.",
      "steps.4.title": "Jana Jadual & Relif",
      "steps.4.desc": "Hasilkan jadual penuh bebas konflik dalam 30 saat, urus relif harian 1-klik dan cetak A4 berlogo.",

      /* Section: Brand Story */
      "story.index": "Dibangunkan Untuk Pendidik",
      "story.title": "Cikgu Jay Resources — Dibina Dari Pengalaman Sebenar Di Sekolah",
      "story.p1": "STiM dibangunkan secara khusus bagi menjawab cabaran sebenar PK Pentadbiran dan Penyelaras Jadual Waktu di sekolah Malaysia — daripada pengurusan rehat berperingkat dan subjek serentak hingga agihan guru ganti setiap pagi.",
      "story.p2": "Fokus kami jelas: hasilkan perisian luar talian yang pantas, mudah digunakan oleh semua pentadbir sekolah, dibayar sekali untuk seumur hidup dan terus dikemaskini mengikut perubahan keperluan sekolah.",
      "story.cta": "Kenali Cikgu Jay Resources",
      "story.pillar1.label": "Produk Utama",
      "story.pillar1.val": "STiM — School Timetable Manager (Jadual & Relif)",
      "story.pillar2.label": "Keserasian & Privasi",
      "story.pillar2.val": "Windows & macOS · 100% Luar Talian",
      "story.pillar3.label": "Pelesenan & Sokongan",
      "story.pillar3.val": "Beli Sekali Seumur Hidup · Sentiasa Dikemaskini",

      /* Section: FAQ (STiM Specific) */
      "faq.index": "Soalan Lazim",
      "faq.title": "Soalan Yang Sering Ditanya Tentang STiM",
      "faq.lead": "Jawapan terus terang mengenai keserasian komputer, fungsi relif, versi DEMO dan pelesenan seumur hidup.",
      "faq.support.title": "Perlukan sebut harga rasmi sekolah?",
      "faq.support.desc": "Hubungi kami untuk pesanan sekolah, bantuan pemasangan atau pertanyaan teknikal STiM.",
      "faq.support.cta": "Hubungi Kami",
      "faq.q1": "Bolehkah saya cuba STiM dahulu sebelum membeli?",
      "faq.a1": "Ya. Kami menyediakan STiM Demo Version secara percuma melalui Google Drive. Anda boleh memuat turun dan menguji antaramuka serta fungsi sistem terus di komputer sebelum membeli lesen penuh.",
      "faq.q2": "Adakah STiM perlukan sambungan internet untuk berfungsi?",
      "faq.a2": "Tidak. STiM berfungsi 100% secara luar talian (offline) pada komputer Windows dan macOS. Semua data guru, kelas dan jadual kekal selamat di dalam komputer sekolah anda sendiri.",
      "faq.q3": "Adakah harga RM 299 ini bayaran tahunan atau sekali seumur hidup?",
      "faq.a3": "Bayaran RM 299 adalah sekali sahaja untuk kegunaan seumur hidup tanpa yuran langganan tahunan. Harga promosi diskaun 70% daripada harga asal RM 1,000 ini terhad sehingga Januari 2027 dan merangkumi kemas kini berterusan mengikut kesesuaian sekolah.",
      "faq.q4": "Bolehkah STiM menjana jadual guru ganti (relif) secara automatik?",
      "faq.a4": "Ya. STiM Edisi 2026 dilengkapi Modul Guru Ganti (Relif) 1-Klik. Papan Cadangan Relif Pintar mengira skor kesesuaian setiap guru secara adil mengikut beban dan sejarah ganti, menyediakan teks WhatsApp Ringkas untuk terus disalin, serta mencetak Jadual Relif A4 dan Slip Relif 4-dalam-1.",
      "faq.q5": "Adakah STiM menyokong dwi-loceng, rehat berperingkat, PKR 15 minit dan subjek serentak?",
      "faq.a5": "Ya. STiM direka khusus untuk struktur sekolah rendah dan menengah Malaysia (SK, SMK, SJK). Ia menyokong sesi pagi/petang, dwi-loceng, rehat berperingkat ikut kohort, slot PKR 15 minit, subjek serentak wajib (PI/PM, BA/BKD), kolaborasi berbilang guru (Tasmik, ANM), gabung kelas serta kawalan bilik khas dan makmal.",
      "faq.q6": "Bagaimanakah cara pembelian, penghantaran dan bantuan teknikal selepas bayaran?",
      "faq.a6": "Klik butang Beli STiM Sekarang untuk membuat bayaran selamat melalui FPX (Billplz / BCL). Pautan muat turun perisian penuh, lesen rasmi dan panduan pemasangan dihantar terus ke e-mel anda. Bantuan teknikal disediakan melalui jaypah2@gmail.com.",

      /* Section: Final CTA */
      "cta.badge": "Tawaran Diskaun 70% · Terhad Sehingga Januari 2027",
      "cta.title": "Siapkan Jadual Sekolah & Relif Harian Tanpa Pening Kepala.",
      "cta.desc": "Miliki STiM Edisi 2026 pada harga RM 299 (harga asal RM 1,000). Beli sekali untuk seumur hidup, 100% luar talian di Windows & macOS, dan sentiasa dikemaskini mengikut kesesuaian sekolah.",
      "cta.btnBuy": "Beli STiM Sekarang (RM 299)",
      "cta.btnDemo": "DAPATKAN STiM DEMO (Percuma)",

      /* Section: Footer */
      "footer.desc": "Cikgu Jay Resources membangunkan STiM — perisian rasmi penjadualan waktu dan pengurusan guru ganti (relif) luar talian untuk sekolah di Malaysia.",
      "footer.nav": "Navigasi",
      "footer.categories": "STiM Edisi 2026",
      "footer.link.overview": "Paparan & Harga STiM",
      "footer.link.specs": "Spesifikasi Penuh STiM",
      "footer.link.demo": "Muat Turun STiM Demo (Percuma)",
      "footer.link.buy": "Tempah Lesen Penuh (RM 299)",
      "footer.contact": "Sokongan",
      "footer.hours": "Isnin – Jumaat, 9:00 PG – 5:00 PTG",
      "footer.inquiry": "Borang Pertanyaan",
      "footer.rights": "© 2026 Cikgu Jay Resources. Hak cipta terpelihara.",
      "footer.privacy": "Dasar Privasi",
      "footer.terms": "Terma & Syarat",

      /* Catalog Page */
      "catalogPage.title": "STiM — School Timetable Manager",
      "catalogPage.lead": "Perisian rasmi penjanaan jadual waktu sekolah & guru ganti (relif) automatik 100% luar talian untuk Windows dan macOS.",

      /* About Page */
      "aboutPage.breadcrumb": "Tentang Kami",
      "aboutPage.title": "Profil & Hala Tuju",
      "aboutPage.lead": "Membangunkan STiM — perisian penjadualan waktu dan pengurusan relif praktikal yang menjimatkan masa pentadbir sekolah.",
      "aboutPage.intro.title": "Alatan Pintar. Pengajaran Lebih Baik.",
      "aboutPage.intro.lead": "Cikgu Jay Resources ialah jenama perisian pendidikan bebas yang memfokuskan penyelesaian penjadualan sekolah melalui STiM.",
      "aboutPage.intro.callout": "Matlamat kami jelas: jadual induk bebas konflik dalam 30 saat dan agihan guru ganti pagi siap dalam 1 klik.",
      "aboutPage.h1": "Mengapa Kami Membina STiM",
      "aboutPage.p1": "Menyusun jadual waktu penuh sekolah serta mengagih guru ganti setiap pagi menuntut ketepatan tinggi — terutama apabila melibatkan rehat berperingkat, dwi-loceng, subjek serentak dan had beban guru.",
      "aboutPage.p2": "STiM menggantikan pelarasan manual yang memakan masa berminggu kepada enjin automatik 100% luar talian pada Windows dan macOS, lengkap cetakan A4 rasmi berlogo sekolah dan eksport Excel.",
      "aboutPage.h2": "Prinsip Pembangunan STiM",
      "aboutPage.li1": "Kejelasan Utama: Antaramuka kemas yang mudah difahami terus oleh PK Pentadbiran dan Penyelaras Jadual Waktu.",
      "aboutPage.li2": "Selari Dengan Sekolah Malaysia: Menyokong dwi-loceng, PKR 15 minit, PI/PM, BA/BKD, kolaborasi Tasmik/ANM, gabung kelas dan bilik khas.",
      "aboutPage.li3": "100% Luar Talian & Privasi Terjamin: Data sekolah kekal selamat di komputer sekolah sendiri tanpa langganan awan.",
      "aboutPage.li4": "Beli Sekali Seumur Hidup & Sentiasa Dikemaskini: Lesen telus sekali bayar berserta penambahbaikan berterusan mengikut kesesuaian sekolah.",
      "aboutPage.h3": "Fokus Penuh Kepada Kualiti STiM",
      "aboutPage.p3": "Kami menumpukan seluruh usaha penyelidikan dan penambahbaikan kepada STiM supaya ia kekal menjadi perisian penjadualan waktu dan pengurusan relif terbaik untuk SK, SMK dan SJK di Malaysia.",
      "aboutPage.cta1": "Lihat STiM & Demo Percuma",
      "aboutPage.cta2": "Hubungi Kami",

      /* FAQ Page */
      "faqPage.title": "Soalan Lazim STiM (FAQ)",
      "faqPage.lead": "Jawapan lengkap tentang STiM Edisi 2026, modul relif automatik, versi DEMO percuma dan lesen seumur hidup.",
      "faqPage.side.index": "Pusat Bantuan",
      "faqPage.side.title": "Panduan Pembelian & Sokongan",
      "faqPage.side.lead": "Perlukan sebut harga rasmi atau bantuan pemasangan STiM di sekolah anda? Hubungi pasukan kami.",
      "faqPage.side.boxTitle": "Sokongan Pelanggan STiM",
      "faqPage.side.boxDesc": "Kami membantu pentadbir dan penyelaras jadual daripada pemasangan hingga cetakan rasmi.",

      /* Contact Page */
      "contactPage.breadcrumb": "Hubungi",
      "contactPage.title": "Hubungi & Tempahan Lesen STiM",
      "contactPage.lead": "Urusan pembelian lesen sekolah STiM, sebut harga rasmi dan bantuan teknikal.",
      "contactPage.left.index": "Saluran Rasmi",
      "contactPage.left.title": "Meja Sokongan STiM",
      "contactPage.left.desc": "Pasukan kami sedia membantu PK Pentadbiran, Penyelaras Jadual Waktu dan pihak pengurusan sekolah.",
      "contactPage.emailCard.title": "E-mel Rasmi",
      "contactPage.emailCard.desc": "Pertanyaan lesen STiM, sebut harga sekolah dan bantuan teknikal:",
      "contactPage.hoursCard.title": "Waktu Operasi",
      "contactPage.hoursCard.desc": "Isnin – Jumaat: 9:00 PG – 5:00 PTG (MYT). Maklum balas dalam 1–2 hari bekerja.",
      "contactPage.form.title": "Hantar Pertanyaan",
      "contactPage.form.desc": "Isi maklumat ringkas di bawah untuk menghantar e-mel terus kepada pasukan sokongan STiM.",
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
      "contactPage.form.messagePh": "Nyatakan nama sekolah, sistem komputer (Windows/macOS) atau pertanyaan anda tentang STiM...",
      "contactPage.form.submit": "Hantar Pertanyaan E-mel",
      "contactPage.form.prefill": "Salam Cikgu Jay Resources,\n\nSaya berminat mendapatkan lesen rasmi bagi perisian ",
      "contactPage.form.readyStrong": "Draf e-mel sedia dihantar.",
      "contactPage.form.readyBody": "Membuka aplikasi e-mel ke jaypah2@gmail.com. Jika tidak dibuka automatik,",
      "contactPage.form.readyLink": "klik di sini",

      /* Legal Pages */
      "privacyPage.title": "Dasar Privasi",
      "privacyPage.lead": "Pengurusan maklumat pelanggan dan keselamatan data pelesenan STiM.",
      "privacyPage.h1": "1. Maklumat Dikumpul",
      "privacyPage.p1": "Kami hanya mengumpul nama, alamat e-mel, nama sekolah dan rujukan transaksi bagi tujuan penghantaran lesen STiM serta sokongan pelanggan. Data jadual sekolah anda kekal 100% di komputer anda sendiri.",
      "privacyPage.h2": "2. Keselamatan Pembayaran",
      "privacyPage.p2": "Transaksi diproses melalui gerbang berlesen (Billplz / BCL, ToyyibPay, CHIP). Tiada maklumat kad atau perbankan disimpan di laman ini.",
      "privacyPage.h3": "3. Tujuan Penggunaan",
      "privacyPage.li1": "Menghantar pautan pemasangan STiM, lesen rasmi dan panduan pengguna.",
      "privacyPage.li2": "Menyediakan bantuan teknikal dan penghantaran semula lesen.",
      "privacyPage.li3": "Menyampaikan kemas kini percuma STiM mengikut kesesuaian sekolah.",
      "privacyPage.h4": "4. Kerahsiaan Data",
      "privacyPage.p4": "Maklumat pelanggan tidak dijual atau dikongsi kepada mana-mana pihak ketiga.",
      "privacyPage.h5": "5. Hubungi Kami",
      "privacyPage.p5": "Sebarang pertanyaan privasi boleh diajukan terus ke jaypah2@gmail.com.",

      "termsPage.title": "Terma & Syarat",
      "termsPage.lead": "Garis panduan pelesenan seumur hidup dan hak cipta STiM oleh Cikgu Jay Resources.",
      "termsPage.h1": "1. Hak Pelesenan",
      "termsPage.p1": "Setiap pembelian STiM memberikan lesen seumur hidup bukan eksklusif dan tidak boleh dipindah milik bagi sekolah atau institusi yang didaftarkan.",
      "termsPage.h2": "2. Hak Cipta & Larangan Edaran",
      "termsPage.p2": "Dilarang menjual semula, memuat naik secara terbuka atau mengedar salinan perisian penuh dan imej Cikgu Jay Resources tanpa kebenaran bertulis.",
      "termsPage.h3": "3. Penghantaran Digital",
      "termsPage.p3": "Pautan pemasangan dan lesen dihantar ke alamat e-mel berdaftar selepas pembayaran disahkan.",
      "termsPage.h4": "4. Sokongan & Kemas Kini",
      "termsPage.p4": "Sokongan rasmi dan kemas kini berterusan disediakan kepada pemegang lesen sah STiM pada Windows dan macOS."
    },

    en: {
      /* Page Titles */
      "meta.title.home": "STiM — Automated School Timetables & Relief Teachers in 30 Seconds | Cikgu Jay Resources",
      "meta.title.products": "STiM — School Timetable & Relief Management Software | Cikgu Jay Resources",
      "meta.title.pdp": "STiM Full Specifications — Cikgu Jay Resources",
      "meta.title.about": "About Us — Cikgu Jay Resources",
      "meta.title.faq": "STiM FAQ — Cikgu Jay Resources",
      "meta.title.contact": "Contact & STiM School Licensing — Cikgu Jay Resources",
      "meta.title.privacy": "Privacy Policy — Cikgu Jay Resources",
      "meta.title.terms": "Terms & Conditions — Cikgu Jay Resources",

      /* Accessibility & Navigation */
      "a11y.skip": "Skip to main content",
      "nav.home": "Home",
      "nav.products": "STiM",
      "nav.features": "Capabilities",
      "nav.about": "About",
      "nav.faq": "FAQ",
      "nav.contact": "Contact",
      "nav.explore": "Get STiM",
      "nav.allProducts": "STiM Showcase & Pricing",
      "nav.schoolLicensing": "School License",
      "nav.tagline": "Smarter Tools. Better Teaching.",
      "nav.langAria": "Switch website language",

      /* Hero Section — STiM Exclusive */
      "hero.eyebrow": "STiM 2026 Edition · Windows & macOS · 100% Offline",
      "hero.title.line1": "School Timetables & Relief",
      "hero.title.line2": "Generated Automatically in 30 Seconds.",
      "hero.desc": "Generate clash-free whole-school schedules for every teacher, class, and special room, assign daily relief teachers fairly in 1 click, and print official school-logo A4 sheets directly from your computer.",
      "hero.cta.primary": "Buy STiM Now (RM 299)",
      "hero.cta.demo": "GET STiM DEMO",
      "hero.cta.demoPill": "FREE",
      "hero.stat1.num": "30 Sec",
      "hero.stat1.label": "Auto timetable generation",
      "hero.stat2.num": "0 Clashes",
      "hero.stat2.label": "Teachers, classes & rooms",
      "hero.stat3.num": "1-Click Relief",
      "hero.stat3.label": "Fair scoring & WhatsApp copy",
      "hero.stat4.num": "RM 299",
      "hero.stat4.label": "One-time lifetime license",
      "hero.poster.badge": "2026 Edition · SK / SMK / SJK",
      "hero.poster.zoom": "Click to browse all 12 STiM screens",
      "hero.poster.priceNote": "Normal RM 1,000 · 70% OFF until January 2027",

      /* Section: Main STiM Product Showcase */
      "products.index": "Official School Software",
      "products.title": "STiM — School Timetable Manager (2026 Edition)",
      "products.lead": "Browse the official overview poster and 11 live STiM v2.0 screens. Click any image to inspect full screen.",
      "products.viewAll": "Full Specifications",

      /* Section: Core Strengths & Full Settings Showcase */
      "cap.index": "Full Capabilities & Settings",
      "cap.title": "One Desktop App for Master Timetables & Daily Relief",
      "cap.lead": "Every setting inside STiM matches real primary and secondary school rules across Malaysia (SK, SMK, SJK).",

      "cap.hero1.badge": "Smart Scheduling Engine",
      "cap.hero1.title": "Auto-Generate Whole-School Timetables in 30 Seconds",
      "cap.hero1.desc": "Enter teachers, classes, subjects, and teaching allocations once. STiM solves hundreds of weekly periods automatically using 14 mandatory Hard Constraints (zero teacher, class, special room, or break clashes) plus 5 weighted Soft Constraints.",
      "cap.hero1.b1": "Real-time ConflictChecker quality audit across every period",
      "cap.hero1.b2": "Handles 44 to 46+ weekly periods across all years and forms",
      "cap.hero1.b3": "Run full auto-generation or fine-tune any slot manually",

      "cap.hero2.badge": "New Module · Automated Relief Teachers",
      "cap.hero2.title": "Assign Daily Relief Teachers Fairly in 1 Click",
      "cap.hero2.desc": "Morning absence scheduling finishes in seconds. The Smart Relief Suggestion Board ranks available teachers by suitability score, daily teaching load, monthly relief history, and class familiarity.",
      "cap.hero2.b1": "1-Click Auto-Relief with transparent fairness scores per teacher",
      "cap.hero2.b2": "Instant WhatsApp Summary copy ready to paste into school groups",
      "cap.hero2.b3": "Print official A4 Relief Schedules & 4-in-1 sign-off Relief Slips",

      "cap.card1.title": "School Sessions, Dual-Bell & 15-Min PKR Slots",
      "cap.card1.desc": "Configure morning or afternoon sessions, staggered cohort breaks (e.g. Year 1 vs Years 2–6), 15-minute Character Building (PKR), Assembly, Co-Curriculum (KOKUM), and your school crest.",
      "cap.card2.title": "Concurrent Subjects, Team Teaching & Special Rooms",
      "cap.card2.desc": "Supports mandatory concurrent pairs (PI/PM, BA/BKD), multi-teacher collaboration (Tasmik, ANM), combined classes, consecutive double periods, and lab or special-room clash prevention.",
      "cap.card3.title": "Teacher Workload Caps & Blocked Time Slots",
      "cap.card3.desc": "Set daily and weekly maximum periods per teacher, block unavailable periods for administrators or duty staff, and monitor percentage workload bars to keep assignments balanced.",
      "cap.card4.title": "Drag & Drop Editing, Slot Locking & Version History",
      "cap.card4.desc": "Drag and swap periods directly on Class, Teacher, or Master Grid views. Lock specific classes or teachers before re-generating, and keep full version history of drafts and published timetables.",
      "cap.card5.title": "School-Logo A4 Printing & Excel (.xlsx) Export",
      "cap.card5.desc": "Print official packs for Class Schedules, Teacher Timetables, Whole-School Master Grids, A4 Relief Sheets, and 4-in-1 Relief Slips with your school logo, or export straight to Excel.",
      "cap.card6.title": "100% Offline · Windows & macOS · Lifetime License",
      "cap.card6.desc": "Runs completely offline on Windows and macOS with school data staying privately on your computer. Pay once for lifetime use with ongoing updates tailored to school requirements.",

      /* Section: Before vs With STiM Comparison */
      "compare.index": "Real School Impact",
      "compare.title": "Weeks of Manual Timetable Work Done in Minutes",
      "compare.lead": "Compare manual spreadsheet scheduling and morning relief stress against STiM automation.",
      "compare.before.title": "Manual Spreadsheets & Paper",
      "compare.before.1": "Days spent manually spotting teacher, class, and lab double-bookings.",
      "compare.before.2": "Difficult to coordinate dual-bell schedules, staggered breaks, and PI/PM pairs.",
      "compare.before.3": "Morning rush searching for free teachers and re-typing relief lists for WhatsApp.",
      "compare.before.4": "Uneven relief loads because monthly substitution counts are hard to track by hand.",
      "compare.before.5": "Manual formatting needed before printing clean timetables for every teacher and class.",
      "compare.after.title": "With STiM (2026 Edition)",
      "compare.after.1": "Whole-school timetable generated automatically in 30 seconds with zero clashes.",
      "compare.after.2": "Built-in support for dual-bell profiles, 15-min PKR, Tasmik/ANM collaboration, and concurrent pairs.",
      "compare.after.3": "1-Click Relief ranks the fairest replacements, copies WhatsApp text, and prints slips.",
      "compare.after.4": "Workload quotas and monthly relief history tracked automatically with clear suitability scores.",
      "compare.after.5": "One-click school-logo A4 print packs and Excel (.xlsx) export — 100% offline.",

      /* Section: How It Works (4 Steps) */
      "steps.index": "Risk-Free Start",
      "steps.title": "4 Simple Steps to Start Using STiM",
      "steps.lead": "Test the free DEMO version on your school computer before getting your lifetime license.",
      "steps.1.title": "Download Free DEMO",
      "steps.1.desc": "Click GET STiM DEMO on Google Drive and test the actual desktop software firsthand.",
      "steps.2.title": "Claim Lifetime License",
      "steps.2.desc": "Lock in the RM 299 promo (normal RM 1,000) — pay once for lifetime use with zero subscriptions.",
      "steps.3.title": "Install 100% Offline",
      "steps.3.desc": "Install on your school's Windows or macOS computer so all records stay completely private.",
      "steps.4.title": "Generate Timetables & Relief",
      "steps.4.desc": "Produce clash-free schedules in 30 seconds, handle 1-click daily relief, and print A4 packs.",

      /* Section: Brand Story */
      "story.index": "Built for Educators",
      "story.title": "Cikgu Jay Resources — Crafted From Real School Operations",
      "story.p1": "STiM is engineered directly around the daily work of Senior Assistants and Timetable Coordinators in Malaysian schools — from staggered cohort breaks and concurrent subjects to fair morning relief assignments.",
      "story.p2": "Our commitment is straightforward: deliver fast offline desktop software that school teams master on day one, paid once for lifetime use and continuously updated for school needs.",
      "story.cta": "About Cikgu Jay Resources",
      "story.pillar1.label": "Flagship Software",
      "story.pillar1.val": "STiM — School Timetable Manager (Timetable & Relief)",
      "story.pillar2.label": "Platform & Privacy",
      "story.pillar2.val": "Windows & macOS · 100% Offline",
      "story.pillar3.label": "License & Updates",
      "story.pillar3.val": "One-Time Lifetime License · Ongoing School Updates",

      /* Section: FAQ (STiM Specific) */
      "faq.index": "FAQ",
      "faq.title": "Common Questions About STiM",
      "faq.lead": "Straight answers on computer compatibility, automated relief, the free DEMO, and lifetime licensing.",
      "faq.support.title": "Need an official school quotation?",
      "faq.support.desc": "Contact us for school orders, installation assistance, or technical questions on STiM.",
      "faq.support.cta": "Contact Us",
      "faq.q1": "Can I try STiM before buying?",
      "faq.a1": "Yes. STiM Demo Version is free to download from Google Drive so you can test the real interface and scheduling workflow on your own computer before purchasing the full license.",
      "faq.q2": "Does STiM require an internet connection?",
      "faq.a2": "No. STiM runs 100% offline on Windows and macOS computers. Your teacher, class, and timetable data remains privately stored on your own machine.",
      "faq.q3": "Is RM 299 a yearly subscription or a one-time lifetime payment?",
      "faq.a3": "RM 299 is a single one-time payment for lifetime use with zero recurring fees. This 70% promotional discount off the normal RM 1,000 price is limited until January 2027 and includes ongoing updates tailored to school needs.",
      "faq.q4": "Can STiM generate daily relief teacher schedules automatically?",
      "faq.a4": "Yes. STiM 2026 Edition includes the 1-Click Relief Module. The Smart Relief Suggestion Board scores available teachers fairly using daily load and relief history, copies a clean WhatsApp summary in one click, and prints official A4 Relief Schedules and 4-in-1 Relief Slips.",
      "faq.q5": "Does STiM support dual-bell breaks, 15-min PKR, and concurrent subjects?",
      "faq.a5": "Yes. STiM is built specifically for Malaysian primary and secondary schools (SK, SMK, SJK). It handles morning/afternoon sessions, staggered cohort breaks, 15-minute PKR slots, concurrent pairs (PI/PM, BA/BKD), multi-teacher collaboration (Tasmik, ANM), combined classes, and special rooms.",
      "faq.q6": "How do payment, delivery, and technical support work?",
      "faq.a6": "Click Buy STiM Now for encrypted FPX checkout via Billplz / BCL. Your full installer link, license, and quick-start guide are delivered directly via email, backed by technical support at jaypah2@gmail.com.",

      /* Section: Final CTA */
      "cta.badge": "70% Discount Offer · Limited Until January 2027",
      "cta.title": "Finish School Timetables & Daily Relief Without the Stress.",
      "cta.desc": "Get STiM 2026 Edition for RM 299 (normal price RM 1,000). One-time purchase for lifetime use, 100% offline on Windows & macOS, continuously updated for school needs.",
      "cta.btnBuy": "Buy STiM Now (RM 299)",
      "cta.btnDemo": "GET STiM DEMO (Free)",

      /* Section: Footer */
      "footer.desc": "Cikgu Jay Resources builds STiM — offline school timetable and 1-click relief teacher management software for Malaysian schools.",
      "footer.nav": "Navigation",
      "footer.categories": "STiM 2026 Edition",
      "footer.link.overview": "STiM Showcase & Pricing",
      "footer.link.specs": "STiM Full Specifications",
      "footer.link.demo": "Download STiM Demo (Free)",
      "footer.link.buy": "Order Full License (RM 299)",
      "footer.contact": "Support",
      "footer.hours": "Mon – Fri, 9:00 AM – 5:00 PM (MYT)",
      "footer.inquiry": "Submit Inquiry",
      "footer.rights": "© 2026 Cikgu Jay Resources. All rights reserved.",
      "footer.privacy": "Privacy Policy",
      "footer.terms": "Terms & Conditions",

      /* Catalog Page */
      "catalogPage.title": "STiM — School Timetable Manager",
      "catalogPage.lead": "Automated school timetable & 1-click relief teacher software running 100% offline on Windows and macOS.",

      /* About Page */
      "aboutPage.breadcrumb": "About",
      "aboutPage.title": "Profile & Direction",
      "aboutPage.lead": "Building STiM — practical offline timetable and relief management software that saves hours for school leaders.",
      "aboutPage.intro.title": "Smarter Tools. Better Teaching.",
      "aboutPage.intro.lead": "Cikgu Jay Resources is an independent educational software brand dedicated to school scheduling through STiM.",
      "aboutPage.intro.callout": "Our goal is clear: clash-free whole-school timetables in 30 seconds and fair morning relief in 1 click.",
      "aboutPage.h1": "Why We Built STiM",
      "aboutPage.p1": "Coordinating master school timetables and assigning morning relief teachers demands precision — especially with staggered cohort breaks, dual-bell schedules, concurrent subjects, and teacher workload caps.",
      "aboutPage.p2": "STiM replaces weeks of manual spreadsheet adjustments with a 100% offline desktop engine for Windows and macOS, complete with school-logo A4 printing and Excel export.",
      "aboutPage.h2": "STiM Engineering Principles",
      "aboutPage.li1": "Clarity First: Clean layouts Senior Assistants and Timetable Coordinators understand immediately.",
      "aboutPage.li2": "Built for Malaysian Schools: Supports dual-bell breaks, 15-min PKR, PI/PM, BA/BKD, Tasmik/ANM collaboration, combined classes, and special rooms.",
      "aboutPage.li3": "100% Offline Privacy: All school schedules stay safely on your school's computer with zero cloud lock-in.",
      "aboutPage.li4": "Lifetime License & Ongoing Updates: Single one-time payment with continuous refinements tailored to schools.",
      "aboutPage.h3": "Dedicated Focus on STiM",
      "aboutPage.p3": "We channel all development and support effort into STiM so SK, SMK, and SJK schools get reliable timetable and relief automation year after year.",
      "aboutPage.cta1": "View STiM & Free Demo",
      "aboutPage.cta2": "Contact Us",

      /* FAQ Page */
      "faqPage.title": "STiM Frequently Asked Questions",
      "faqPage.lead": "Clear answers on STiM 2026 Edition, 1-click relief, free DEMO download, and lifetime licensing.",
      "faqPage.side.index": "Help Desk",
      "faqPage.side.title": "Ordering & Support",
      "faqPage.side.lead": "Need an official school quotation or STiM setup assistance? Reach out directly.",
      "faqPage.side.boxTitle": "STiM Support Desk",
      "faqPage.side.boxDesc": "We assist coordinators from installation through official A4 printing.",

      /* Contact Page */
      "contactPage.breadcrumb": "Contact",
      "contactPage.title": "Contact & STiM Licensing",
      "contactPage.lead": "Direct support for STiM school licensing, official quotations, and technical inquiries.",
      "contactPage.left.index": "Direct Channels",
      "contactPage.left.title": "STiM Support Desk",
      "contactPage.left.desc": "Ready to assist Senior Assistants, Timetable Coordinators, and school administrators.",
      "contactPage.emailCard.title": "Official Email",
      "contactPage.emailCard.desc": "For STiM licensing, school quotations, and technical help:",
      "contactPage.hoursCard.title": "Operating Hours",
      "contactPage.hoursCard.desc": "Mon – Fri: 9:00 AM – 5:00 PM (MYT). Replies within 1–2 business days.",
      "contactPage.form.title": "Send Inquiry",
      "contactPage.form.desc": "Complete the short form below to email our STiM support desk directly.",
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
      "contactPage.form.messagePh": "Include your school name, OS (Windows/macOS), or your question about STiM...",
      "contactPage.form.submit": "Send Email Inquiry",
      "contactPage.form.prefill": "Hello Cikgu Jay Resources,\n\nI would like to order / inquire about ",
      "contactPage.form.readyStrong": "Email draft ready.",
      "contactPage.form.readyBody": "Opening your email app to jaypah2@gmail.com. If it did not open,",
      "contactPage.form.readyLink": "click here",

      /* Legal Pages */
      "privacyPage.title": "Privacy Policy",
      "privacyPage.lead": "How we handle customer contact and STiM software licensing records.",
      "privacyPage.h1": "1. Collected Details",
      "privacyPage.p1": "We collect only your name, email, school name, and transaction reference to deliver STiM licenses and support. Your timetable database remains 100% offline on your own computer.",
      "privacyPage.h2": "2. Payment Security",
      "privacyPage.p2": "Payments are processed externally via licensed gateways (Billplz / BCL, ToyyibPay, CHIP). No banking or card credentials are stored here.",
      "privacyPage.h3": "3. Usage",
      "privacyPage.li1": "Delivering STiM installer links, official licenses, and user guides.",
      "privacyPage.li2": "Providing technical support and license recovery.",
      "privacyPage.li3": "Sending ongoing STiM updates tailored to school requirements.",
      "privacyPage.h4": "4. Data Confidentiality",
      "privacyPage.p4": "Customer and school contact records are never sold or shared with third parties.",
      "privacyPage.h5": "5. Contact",
      "privacyPage.p5": "Email privacy inquiries directly to jaypah2@gmail.com.",

      "termsPage.title": "Terms & Conditions",
      "termsPage.lead": "Lifetime licensing and copyright terms for STiM by Cikgu Jay Resources.",
      "termsPage.h1": "1. Software License",
      "termsPage.p1": "Each STiM purchase grants a non-exclusive, non-transferable lifetime license for the registered school or institution.",
      "termsPage.h2": "2. Copyright & Redistribution",
      "termsPage.p2": "Reselling, public uploading, or unauthorized redistribution of full Cikgu Jay Resources software and images is strictly prohibited.",
      "termsPage.h3": "3. Digital Delivery",
      "termsPage.p3": "Installer links and license details are delivered via email upon verified payment confirmation.",
      "termsPage.h4": "4. Support & Updates",
      "termsPage.p4": "Official technical support and continuous updates are provided to verified STiM license holders on Windows and macOS."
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
