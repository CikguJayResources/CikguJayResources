-- ============================================================================
-- CikguJayResources Software Update Centre — Initial D1 Schema (Phase 1)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Software Products
CREATE TABLE IF NOT EXISTS software_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT DEFAULT '',
  description_ms TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  supported_os TEXT NOT NULL DEFAULT '["windows"]',
  channels TEXT NOT NULL DEFAULT '["stable","beta","internal"]',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed initial official product: STiM Helper (no fabricated releases)
INSERT OR IGNORE INTO software_products (
  id, name, slug, logo_url, description_ms, description_en, supported_os, channels, status
) VALUES (
  'stim-helper',
  'STiM Helper',
  'stim-helper',
  '/assets/icons/favicon-192.png',
  'Aplikasi pembantu rasmi untuk pengurusan jadual waktu sekolah STiM secara pantas dan teratur.',
  'Official desktop helper application for fast and structured STiM school timetable management.',
  '["windows","macos"]',
  '["stable","beta","internal"]',
  'active'
);

-- 2. Software Releases
CREATE TABLE IF NOT EXISTS releases (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES software_products(id) ON DELETE RESTRICT,
  version TEXT NOT NULL,
  semver_major INTEGER NOT NULL,
  semver_minor INTEGER NOT NULL,
  semver_patch INTEGER NOT NULL,
  semver_prerelease TEXT DEFAULT NULL,
  title TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('stable', 'beta', 'internal')),
  os TEXT NOT NULL CHECK (os IN ('windows', 'macos', 'linux')),
  arch TEXT NOT NULL CHECK (arch IN ('x64', 'arm64', 'universal')),
  classification TEXT NOT NULL DEFAULT 'minor' CHECK (classification IN ('major', 'minor', 'patch', 'hotfix', 'security')),
  min_compatible_version TEXT DEFAULT NULL,
  release_date TEXT NOT NULL,
  scheduled_at TEXT DEFAULT NULL,
  mandatory INTEGER NOT NULL DEFAULT 0 CHECK (mandatory IN (0, 1)),
  is_recommended INTEGER NOT NULL DEFAULT 0 CHECK (is_recommended IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'ready', 'published', 'archived', 'withdrawn')),
  withdrawn_reason TEXT DEFAULT NULL,
  advisory_message TEXT DEFAULT NULL,
  created_by TEXT DEFAULT NULL,
  published_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, version, os, arch, channel)
);

CREATE INDEX IF NOT EXISTS idx_releases_lookup
  ON releases(product_id, status, channel, os, arch, is_recommended);

-- 3. Release Artefacts (Immutable R2 Storage References)
CREATE TABLE IF NOT EXISTS release_artefacts (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  file_ext TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  signature_format TEXT NOT NULL DEFAULT 'pending' CHECK (signature_format IN ('pending', 'authenticode', 'minisign', 'ed25519', 'gpg')),
  signature_status TEXT NOT NULL DEFAULT 'pending' CHECK (signature_status IN ('pending', 'verified', 'unverified', 'failed')),
  signature_value TEXT DEFAULT NULL,
  upload_status TEXT NOT NULL DEFAULT 'completed' CHECK (upload_status IN ('uploading', 'completed', 'failed')),
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_artefacts_release ON release_artefacts(release_id);

-- 4. Changelogs (Bilingual BM & EN + Categorised)
CREATE TABLE IF NOT EXISTS changelogs (
  release_id TEXT PRIMARY KEY REFERENCES releases(id) ON DELETE CASCADE,
  summary_ms TEXT NOT NULL DEFAULT '',
  summary_en TEXT NOT NULL DEFAULT '',
  new_features TEXT NOT NULL DEFAULT '[]',
  improvements TEXT NOT NULL DEFAULT '[]',
  bug_fixes TEXT NOT NULL DEFAULT '[]',
  security_updates TEXT NOT NULL DEFAULT '[]',
  known_issues TEXT NOT NULL DEFAULT '[]',
  compatibility_notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Privacy-Conscious Download Events (No PII, No School Data)
CREATE TABLE IF NOT EXISTS download_events (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES software_products(id),
  release_id TEXT NOT NULL REFERENCES releases(id),
  artefact_id TEXT NOT NULL REFERENCES release_artefacts(id),
  version TEXT NOT NULL,
  channel TEXT NOT NULL,
  os TEXT NOT NULL,
  arch TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('initiated', 'completed', 'failed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_downloads_product_date ON download_events(product_id, created_at);
CREATE INDEX IF NOT EXISTS idx_downloads_release ON download_events(release_id, status);

-- 6. Administrator Accounts
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin', 'release_manager', 'viewer')),
  mfa_enabled INTEGER NOT NULL DEFAULT 0 CHECK (mfa_enabled IN (0, 1)),
  mfa_secret TEXT DEFAULT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  last_login_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 7. Administrator Sessions (HttpOnly Cookie + CSRF Token)
CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  csrf_token TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_token ON admin_sessions(token_hash);

-- 8. Append-Only Administrator Activity Logs
CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT DEFAULT NULL,
  admin_username TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'system',
  target_id TEXT DEFAULT NULL,
  details TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL CHECK (result IN ('success', 'failure', 'blocked')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs(created_at DESC);

-- 9. Update Centre Settings
CREATE TABLE IF NOT EXISTS update_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO update_settings (key, value) VALUES
  ('require_signature_for_publish', 'false'),
  ('public_cache_ttl_seconds', '60'),
  ('api_rate_limit_per_minute', '120'),
  ('login_rate_limit_per_15m', '10');

-- 10. Rate Limit Buckets
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);
