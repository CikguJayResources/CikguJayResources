-- ============================================================================
-- CikguJayResources Software Update Centre — Migration 0006
-- Chunked Cloudflare R2 Multipart Upload Sessions (supports large .exe/.dmg
-- installers up to 500 MB within Cloudflare Workers 128 MB RAM limit)
-- Safe & non-destructive for existing production data.
-- ============================================================================

CREATE TABLE IF NOT EXISTS multipart_uploads (
  upload_id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES software_products(id),
  r2_upload_id TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  file_ext TEXT NOT NULL,
  expected_size INTEGER NOT NULL,
  expected_sha256 TEXT DEFAULT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  os TEXT NOT NULL,
  arch TEXT NOT NULL,
  package_label TEXT NOT NULL DEFAULT '',
  replace_artefact_id TEXT DEFAULT NULL,
  created_by TEXT DEFAULT NULL,
  status TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading', 'completed', 'aborted')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_multipart_release ON multipart_uploads(release_id, status);
