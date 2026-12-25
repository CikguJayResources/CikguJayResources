-- ============================================================================
-- CikguJayResources — Migration 0005: SAM Rich Metadata, Provenance & Review Flags
-- Extends sam_schools with display_name, school_type, ppd_agency, postcode,
-- alternate_school_code, logo_status, logo_source_url, source_urls_json,
-- review_required, and review_notes. Preserves all existing records.
-- ============================================================================

ALTER TABLE sam_schools ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN school_type TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN ppd_agency TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN postcode TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN alternate_school_code TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN logo_status TEXT NOT NULL DEFAULT 'pending_school_asset'
  CHECK (logo_status IN ('verified', 'pending_school_asset', 'candidate_review', 'missing'));
ALTER TABLE sam_schools ADD COLUMN logo_source_url TEXT NOT NULL DEFAULT '';
ALTER TABLE sam_schools ADD COLUMN source_urls_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE sam_schools ADD COLUMN review_required INTEGER NOT NULL DEFAULT 0 CHECK (review_required IN (0, 1));
ALTER TABLE sam_schools ADD COLUMN review_notes TEXT NOT NULL DEFAULT '';

-- Backfill display_name and logo_status for existing verified schools
UPDATE sam_schools SET display_name = full_name WHERE TRIM(display_name) = '';
UPDATE sam_schools SET logo_status = 'verified' WHERE logo_verified = 1 AND TRIM(logo_url) != '';
UPDATE sam_schools SET logo_status = 'pending_school_asset' WHERE logo_verified = 0 OR TRIM(logo_url) = '';

CREATE INDEX IF NOT EXISTS idx_sam_schools_code ON sam_schools(school_code);
CREATE INDEX IF NOT EXISTS idx_sam_schools_review ON sam_schools(review_required, logo_status, location_status);
