-- ============================================================================
-- CikguJayResources Software Update Centre — Migration 0002
-- Multi-Product Registry (STiM + STiM Helper), Platform-Specific Artefacts,
-- Per-Product Download Access Policies & Bilingual Changelogs
-- Safe & non-destructive for existing production data.
-- ============================================================================

-- 1. Extend software_products with multi-product metadata & access policies
ALTER TABLE software_products ADD COLUMN full_name TEXT NOT NULL DEFAULT '';
ALTER TABLE software_products ADD COLUMN publisher TEXT NOT NULL DEFAULT 'CikguJayResources';
ALTER TABLE software_products ADD COLUMN supported_arch TEXT NOT NULL DEFAULT '["x64"]';
ALTER TABLE software_products ADD COLUMN allowed_package_types TEXT NOT NULL DEFAULT '["exe","msi","zip","dmg","pkg"]';
ALTER TABLE software_products ADD COLUMN download_policy TEXT NOT NULL DEFAULT 'public' CHECK (download_policy IN ('public', 'authenticated', 'licensed'));
ALTER TABLE software_products ADD COLUMN install_notes_ms TEXT NOT NULL DEFAULT '';
ALTER TABLE software_products ADD COLUMN install_notes_en TEXT NOT NULL DEFAULT '';
ALTER TABLE software_products ADD COLUMN min_compatible_default TEXT DEFAULT NULL;
ALTER TABLE software_products ADD COLUMN homepage_url TEXT NOT NULL DEFAULT '';
ALTER TABLE software_products ADD COLUMN licensing_url TEXT NOT NULL DEFAULT '';

-- 2. Enrich existing STiM Helper record (preserves id, releases, files & analytics)
UPDATE software_products
SET
  full_name = 'STiM Helper',
  publisher = 'CikguJayResources',
  description_ms = 'Aplikasi diagnostik dan penyelesaian masalah khusus untuk pengguna STiM.',
  description_en = 'Dedicated diagnostic and troubleshooting desktop application for STiM users.',
  supported_os = '["windows","macos"]',
  supported_arch = '["x64","arm64","universal"]',
  channels = '["stable","beta","internal"]',
  allowed_package_types = '["exe","msi","msix","appinstaller","zip","dmg","pkg","sig","asc","json","yml","yaml","blockmap"]',
  download_policy = 'public',
  install_notes_ms = 'Muat turun pemasang rasmi dan jalankan pada Windows 10/11 (64-bit) atau macOS 12+. Sahkan checksum SHA-256 sebelum pemasangan.',
  install_notes_en = 'Download the official installer and run on Windows 10/11 (64-bit) or macOS 12+. Verify the SHA-256 checksum before installing.',
  homepage_url = '/stim-helper/',
  updated_at = datetime('now')
WHERE id = 'stim-helper';

-- 3. Register STiM (School Timetable Manager) as independent Product A
INSERT OR IGNORE INTO software_products (
  id, name, full_name, slug, publisher, logo_url,
  description_ms, description_en,
  supported_os, supported_arch, channels, allowed_package_types,
  download_policy, install_notes_ms, install_notes_en,
  homepage_url, licensing_url, status
) VALUES (
  'stim',
  'STiM',
  'School Timetable Manager',
  'stim',
  'CikguJayResources',
  '/assets/icons/favicon-192.png',
  'Perisian pengurusan dan penjanaan jadual waktu sekolah serta pengurusan guru ganti.',
  'Offline school timetable management, automated generation, and 1-click relief teacher scheduling software.',
  '["windows","macos"]',
  '["x64","arm64","universal"]',
  '["stable","beta","internal"]',
  '["exe","msi","msix","zip","dmg","pkg","sig","asc","json","yml","yaml","blockmap"]',
  'licensed',
  'STiM beroperasi 100% luar talian pada Windows 10/11 (64-bit) dan macOS 12+ (Intel & Apple Silicon). Aktivasi memerlukan lesen sekolah STiM yang sah.',
  'STiM runs 100% offline on Windows 10/11 (64-bit) and macOS 12+ (Intel & Apple Silicon). Activation requires a valid STiM school license.',
  '/pages/products.html',
  'https://cikgujayresources.bcl.my/form/stim-school-time-manager-bycikgujayresources',
  'active'
);

-- 4. Platform-specific metadata on release_artefacts (supports multiple installers per release)
ALTER TABLE release_artefacts ADD COLUMN os TEXT NOT NULL DEFAULT '';
ALTER TABLE release_artefacts ADD COLUMN arch TEXT NOT NULL DEFAULT '';
ALTER TABLE release_artefacts ADD COLUMN package_label TEXT NOT NULL DEFAULT '';

-- Backfill existing artefacts' os & arch from parent releases
UPDATE release_artefacts
SET
  os = COALESCE((SELECT r.os FROM releases r WHERE r.id = release_artefacts.release_id), 'windows'),
  arch = COALESCE((SELECT r.arch FROM releases r WHERE r.id = release_artefacts.release_id), 'x64')
WHERE os = '' OR arch = '';

CREATE INDEX IF NOT EXISTS idx_artefacts_platform ON release_artefacts(release_id, os, arch);

-- 5. Bilingual English changelog columns (automatic fallback to BM if empty)
ALTER TABLE changelogs ADD COLUMN new_features_en TEXT NOT NULL DEFAULT '[]';
ALTER TABLE changelogs ADD COLUMN improvements_en TEXT NOT NULL DEFAULT '[]';
ALTER TABLE changelogs ADD COLUMN bug_fixes_en TEXT NOT NULL DEFAULT '[]';
ALTER TABLE changelogs ADD COLUMN security_updates_en TEXT NOT NULL DEFAULT '[]';
ALTER TABLE changelogs ADD COLUMN known_issues_en TEXT NOT NULL DEFAULT '[]';
ALTER TABLE changelogs ADD COLUMN compatibility_notes_en TEXT NOT NULL DEFAULT '';

-- 6. Product Download Access Grants (for licensed / authenticated download policies)
CREATE TABLE IF NOT EXISTS download_access_tokens (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES software_products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL DEFAULT '',
  expires_at TEXT DEFAULT NULL,
  max_uses INTEGER DEFAULT NULL,
  use_count INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_by TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_access_tokens_product ON download_access_tokens(product_id, is_active);
