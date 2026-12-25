-- ============================================================================
-- CikguJayResources — Migration 0004: SAM Geolocation & Geocoding Cache
-- Extends sam_schools with verified GPS coordinates, full address, and
-- location verification workflow fields, plus D1-backed Nominatim cache.
-- ============================================================================

ALTER TABLE sam_schools ADD COLUMN latitude REAL DEFAULT NULL;
ALTER TABLE sam_schools ADD COLUMN longitude REAL DEFAULT NULL;
ALTER TABLE sam_schools ADD COLUMN full_address TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN location_status TEXT NOT NULL DEFAULT 'missing' CHECK (location_status IN ('missing', 'pending', 'verified', 'ambiguous', 'failed'));
ALTER TABLE sam_schools ADD COLUMN geocode_source TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN geocode_note TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN last_geocoded_at TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_sam_schools_geo
  ON sam_schools(status, location_status, latitude, longitude);

CREATE TABLE IF NOT EXISTS sam_geocode_cache (
  query_key TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  latitude REAL DEFAULT NULL,
  longitude REAL DEFAULT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  candidates_json TEXT NOT NULL DEFAULT '[]',
  cached_at TEXT NOT NULL DEFAULT (datetime('now'))
);
