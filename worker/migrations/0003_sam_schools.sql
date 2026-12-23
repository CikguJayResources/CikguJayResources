-- ============================================================================
-- CikguJayResources — Migration 0003: SAM (STiM Across Malaysia)
-- Creates sam_schools & sam_settings tables and seeds the 27 verified schools
-- from the official Google Docs source ("NAMA SEKOLAH PENGGUNA STiM").
-- Strictly excludes personal teacher names and private customer information.
-- ============================================================================

CREATE TABLE IF NOT EXISTS sam_schools (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  school_code TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'SK' CHECK (category IN ('SK', 'SMK', 'SJKC', 'SJKT', 'SRA', 'Lain-lain')),
  state TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  logo_key TEXT DEFAULT NULL,
  logo_url TEXT NOT NULL DEFAULT '',
  logo_verified INTEGER NOT NULL DEFAULT 0 CHECK (logo_verified IN (0, 1)),
  logo_source_note TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  registration_date TEXT DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (normalized_name, state)
);

CREATE INDEX IF NOT EXISTS idx_sam_schools_status ON sam_schools(status, is_featured, sort_order);
CREATE INDEX IF NOT EXISTS idx_sam_schools_state ON sam_schools(state, district, category);

CREATE TABLE IF NOT EXISTS sam_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  speed_seconds INTEGER NOT NULL DEFAULT 45,
  display_order TEXT NOT NULL DEFAULT 'alphabetical' CHECK (display_order IN ('alphabetical', 'newest', 'state', 'featured_first', 'custom')),
  display_mode TEXT NOT NULL DEFAULT 'logo_and_name' CHECK (display_mode IN ('logo_only', 'logo_and_name')),
  show_state INTEGER NOT NULL DEFAULT 1 CHECK (show_state IN (0, 1)),
  featured_only INTEGER NOT NULL DEFAULT 0 CHECK (featured_only IN (0, 1)),
  section_title_ms TEXT NOT NULL DEFAULT 'SAM',
  section_title_en TEXT NOT NULL DEFAULT 'SAM',
  section_subtitle_ms TEXT NOT NULL DEFAULT 'Dipercayai warga pendidik di seluruh Malaysia.',
  section_subtitle_en TEXT NOT NULL DEFAULT 'Trusted by educators across Malaysia.',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO sam_settings (
  id, enabled, speed_seconds, display_order, display_mode, show_state, featured_only,
  section_title_ms, section_title_en, section_subtitle_ms, section_subtitle_en
) VALUES (
  1, 1, 45, 'alphabetical', 'logo_and_name', 1, 0,
  'SAM', 'SAM',
  'Dipercayai warga pendidik di seluruh Malaysia.',
  'Trusted by educators across Malaysia.'
);

-- Seed 27 verified schools from Google Docs ("NAMA SEKOLAH PENGGUNA STiM")
-- Schools 01-24 have verified logos in Logo_Sekolah_Pengguna_STiM.zip (uploaded to R2 under sam/logos/sam-XX/...)
-- Schools 25-27 are newly listed and flagged (logo_verified = 0) for administrator logo upload/review.
INSERT OR IGNORE INTO sam_schools (
  id, full_name, normalized_name, school_code, category, state, district,
  logo_key, logo_url, logo_verified, logo_source_note, status, is_featured, sort_order
) VALUES
  ('sam-01', 'SK Tampasuk 1', 'sk tampasuk 1', 'XBA5346', 'SK', 'Sabah', 'Kota Belud', 'sam/logos/sam-01/01_SK_Tampasuk_1.png', '/api/v1/sam/logos/sam-01?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 1),
  ('sam-02', 'SK Luagan', 'sk luagan', 'XBA1028', 'SK', 'Sabah', 'Keningau', 'sam/logos/sam-02/02_SK_Luagan.jpg', '/api/v1/sam/logos/sam-02?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 2),
  ('sam-03', 'SK SG Balang Darat', 'sk sg balang darat', 'JBA5085', 'SK', 'Johor', 'Muar', 'sam/logos/sam-03/03_SK_SG_Balang_Darat.jpg', '/api/v1/sam/logos/sam-03?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 3),
  ('sam-04', 'SK St Anne’s Convent', 'sk st anne''s convent', 'WCA1020', 'SK', 'W.P. Labuan', 'Labuan', 'sam/logos/sam-04/04_SK_St_Anne_s_Convent.png', '/api/v1/sam/logos/sam-04?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 4),
  ('sam-05', 'SK Bumiputera', 'sk bumiputera', '', 'SK', 'Sarawak', 'Lundu', 'sam/logos/sam-05/05_SK_Bumiputera.png', '/api/v1/sam/logos/sam-05?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 5),
  ('sam-06', 'SK Batu Putih Baru', 'sk batu putih baru', 'XBA2077', 'SK', 'Sabah', 'Sandakan', 'sam/logos/sam-06/06_SK_Batu_Putih_Baru.jpg', '/api/v1/sam/logos/sam-06?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 6),
  ('sam-07', 'SK Seri Sampurna', 'sk seri sampurna', 'JBA0066', 'SK', 'Johor', 'Batu Pahat', 'sam/logos/sam-07/07_SK_Seri_Sampurna.jpg', '/api/v1/sam/logos/sam-07?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 7),
  ('sam-08', 'SK Telupid', 'sk telupid', 'XBA2127', 'SK', 'Sabah', 'Telupid', 'sam/logos/sam-08/08_SK_Telupid.png', '/api/v1/sam/logos/sam-08?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 8),
  ('sam-09', 'SK Kpg. Bungai', 'sk kpg. bungai', 'YBB4406', 'SK', 'Sarawak', 'Sibuti', 'sam/logos/sam-09/09_SK_Kpg_Bungai.png', '/api/v1/sam/logos/sam-09?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 9),
  ('sam-10', 'SK Orang Kaya Mohammad', 'sk orang kaya mohammad', 'YBA9101', 'SK', 'Sarawak', 'Bintulu', 'sam/logos/sam-10/10_SK_Orang_Kaya_Mohammad.png', '/api/v1/sam/logos/sam-10?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 10),
  ('sam-11', 'SK Tunku Laksamana', 'sk tunku laksamana', 'KBA4017', 'SK', 'Kedah', 'Kubang Pasu', 'sam/logos/sam-11/11_SK_Tunku_Laksamana.jpg', '/api/v1/sam/logos/sam-11?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 11),
  ('sam-12', 'SK Sri Suria 3', 'sk sri suria 3', 'DBA5328', 'SK', 'Kelantan', 'Tanah Merah', 'sam/logos/sam-12/12_SK_Sri_Suria_3.png', '/api/v1/sam/logos/sam-12?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 12),
  ('sam-13', 'SK Pasir Puteh', 'sk pasir puteh', 'JBA1017', 'SK', 'Johor', 'Pasir Gudang', 'sam/logos/sam-13/13_SK_Pasir_Puteh.jpg', '/api/v1/sam/logos/sam-13?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 13),
  ('sam-14', 'SK Titi Tinggi', 'sk titi tinggi', 'RBA0035', 'SK', 'Perlis', 'Padang Besar', 'sam/logos/sam-14/14_SK_Titi_Tinggi.png', '/api/v1/sam/logos/sam-14?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 14),
  ('sam-15', 'SK Kusilad', 'sk kusilad', 'XBA5204', 'SK', 'Sabah', 'Pitas', 'sam/logos/sam-15/15_SK_Kusilad.jpg', '/api/v1/sam/logos/sam-15?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 15),
  ('sam-16', 'Sekolah Rendah Islam Integrasi Ar Rayyan', 'sekolah rendah islam integrasi ar rayyan', '', 'SRA', 'Selangor', 'Ampang', 'sam/logos/sam-16/16_Sekolah_Rendah_Islam_Integrasi_Ar_Rayyan.jpg', '/api/v1/sam/logos/sam-16?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 16),
  ('sam-17', 'SK Pangkal Kala', 'sk pangkal kala', 'DBA3224', 'SK', 'Kelantan', 'Pasir Mas', 'sam/logos/sam-17/17_SK_Pangkal_Kala.png', '/api/v1/sam/logos/sam-17?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 17),
  ('sam-18', 'SK Malima Keningau', 'sk malima keningau', 'XBA1054', 'SK', 'Sabah', 'Keningau', 'sam/logos/sam-18/18_SK_Malima_Keningau.jpg', '/api/v1/sam/logos/sam-18?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 18),
  ('sam-19', 'SJKT Ladang Ulu Tiram', 'sjkt ladang ulu tiram', 'JBD1011', 'SJKT', 'Johor', 'Pasir Gudang', 'sam/logos/sam-19/19_SJKT_Ladang_Ulu_Tiram.png', '/api/v1/sam/logos/sam-19?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 19),
  ('sam-20', 'SK Pantai Boring', 'sk pantai boring', 'XBA2148', 'SK', 'Sabah', 'Beluran', 'sam/logos/sam-20/20_SK_Pantai_Boring.jpg', '/api/v1/sam/logos/sam-20?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 20),
  ('sam-21', 'SK Ismail (2)', 'sk ismail (2)', 'JBB5031', 'SK', 'Johor', 'Muar', 'sam/logos/sam-21/21_SK_Ismail_2.jpg', '/api/v1/sam/logos/sam-21?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 21),
  ('sam-22', 'SK Kuala Sentol', 'sk kuala sentol', 'CBA9008', 'SK', 'Pahang', 'Maran', 'sam/logos/sam-22/22_SK_Kuala_Sentol.jpg', '/api/v1/sam/logos/sam-22?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 22),
  ('sam-23', 'SRA Tun Razak', 'sra tun razak', 'MCT2003', 'SRA', 'Melaka', 'Melaka Tengah', 'sam/logos/sam-23/23_SRA_Tun_Razak.png', '/api/v1/sam/logos/sam-23?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 23),
  ('sam-24', 'SK Kota Klias Beaufort', 'sk kota klias beaufort', 'XBA6020', 'SK', 'Sabah', 'Beaufort', 'sam/logos/sam-24/24_SK_Kota_Klias_Beaufort.jpg', '/api/v1/sam/logos/sam-24?v=1', 1, 'Logo_Sekolah_Pengguna_STiM.zip', 'published', 1, 24),
  ('sam-25', 'SK Long Wat', 'sk long wat', 'YBB4362', 'SK', 'Sarawak', 'Baram', NULL, '', 0, 'Menunggu pengesahan logo rasmi', 'published', 0, 25),
  ('sam-26', 'SK Kampung Tengah', 'sk kampung tengah', 'CBA7034', 'SK', 'Pahang', 'Temerloh', NULL, '', 0, 'Menunggu pengesahan logo rasmi', 'published', 0, 26),
  ('sam-27', 'SMK Sri Samarahan', 'smk sri samarahan', '', 'SMK', 'Sarawak', 'Samarahan', NULL, '', 0, 'Menunggu pengesahan logo rasmi', 'published', 0, 27);
