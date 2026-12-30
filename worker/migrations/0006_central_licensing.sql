-- ============================================================================
-- CikguJayResources — Migration 0006: STiM Central Licensing System
-- Lifetime commercial licensing for STiM and STiM Helper (extensible packages).
-- Stores ONLY cryptographic hashes of activation keys & OTP codes.
-- Enforces max 2 active authorised emails per licence.
-- ============================================================================

-- 1. Licence Packages (extensible for future CikguJayResources products)
CREATE TABLE IF NOT EXISTS licence_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  licence_type TEXT NOT NULL DEFAULT 'lifetime' CHECK (licence_type IN ('lifetime')),
  max_emails INTEGER NOT NULL DEFAULT 2 CHECK (max_emails >= 1 AND max_emails <= 5),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Package <-> Product Entitlements (references existing software_products)
CREATE TABLE IF NOT EXISTS licence_package_products (
  package_id TEXT NOT NULL REFERENCES licence_packages(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES software_products(id) ON DELETE CASCADE,
  PRIMARY KEY (package_id, product_id)
);

-- Seed initial commercial packages (Package A: STiM Only, Package B: STiM + STiM Helper)
INSERT OR IGNORE INTO licence_packages (id, name, description, licence_type, max_emails, is_active) VALUES
  ('stim_only', 'STiM Only', 'Lifetime licence and updates for STiM (School Timetable Manager) only.', 'lifetime', 2, 1),
  ('stim_bundle', 'STiM + STiM Helper', 'Lifetime licence and updates for both STiM and STiM Helper.', 'lifetime', 2, 1);

INSERT OR IGNORE INTO licence_package_products (package_id, product_id) VALUES
  ('stim_only', 'stim'),
  ('stim_bundle', 'stim'),
  ('stim_bundle', 'stim-helper');

-- 3. Licences (NEVER stores plaintext activation key — only SHA-256 hash + masked prefix)
CREATE TABLE IF NOT EXISTS licences (
  id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  package_id TEXT NOT NULL REFERENCES licence_packages(id),
  customer_name TEXT NOT NULL DEFAULT '',
  purchase_ref TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'suspended', 'revoked')),
  suspicious_flag INTEGER NOT NULL DEFAULT 0 CHECK (suspicious_flag IN (0, 1)),
  admin_notes TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT DEFAULT NULL UNIQUE,
  created_by TEXT DEFAULT NULL,
  last_activity_at TEXT DEFAULT NULL,
  revoked_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_licences_status ON licences(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_licences_package ON licences(package_id);
CREATE INDEX IF NOT EXISTS idx_licences_suspicious ON licences(suspicious_flag, status);
CREATE INDEX IF NOT EXISTS idx_licences_purchase_ref ON licences(purchase_ref);

-- 4. Authorised Emails per Licence (strictly max 2 active slots: slot 1 & slot 2)
CREATE TABLE IF NOT EXISTS licence_emails (
  id TEXT PRIMARY KEY,
  licence_id TEXT NOT NULL REFERENCES licences(id) ON DELETE CASCADE,
  email_normalized TEXT NOT NULL,
  email_display TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot IN (1, 2)),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  added_by TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_licence_emails_active_slot
  ON licence_emails(licence_id, slot) WHERE is_active = 1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_licence_emails_active_email
  ON licence_emails(licence_id, email_normalized) WHERE is_active = 1;
CREATE INDEX IF NOT EXISTS idx_licence_emails_lookup
  ON licence_emails(email_normalized, is_active);

-- 5. Short-lived OTP Verification Codes (only SHA-256 hash stored)
CREATE TABLE IF NOT EXISTS verification_codes (
  id TEXT PRIMARY KEY,
  licence_id TEXT NOT NULL REFERENCES licences(id) ON DELETE CASCADE,
  email_normalized TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('activate', 'add_email_2', 'change_email')),
  code_hash TEXT NOT NULL,
  meta_json TEXT NOT NULL DEFAULT '{}',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TEXT NOT NULL,
  consumed_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_verification_codes_lookup
  ON verification_codes(licence_id, email_normalized, purpose, consumed_at);

-- 6. Activation Events & Suspicious Activity Tracking
CREATE TABLE IF NOT EXISTS activation_events (
  id TEXT PRIMARY KEY,
  licence_id TEXT REFERENCES licences(id) ON DELETE SET NULL,
  product_id TEXT DEFAULT NULL,
  email_normalized TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL CHECK (event_type IN (
    'portal_activate',
    'device_activate',
    'rejected_invalid',
    'rejected_unauthorised_email',
    'rejected_suspended',
    'rejected_revoked',
    'rejected_entitlement',
    'suspicious_third_email'
  )),
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  is_suspicious INTEGER NOT NULL DEFAULT 0 CHECK (is_suspicious IN (0, 1)),
  resolved_at TEXT DEFAULT NULL,
  resolved_by TEXT DEFAULT NULL,
  resolution_action TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_activation_events_licence ON activation_events(licence_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activation_events_suspicious ON activation_events(is_suspicious, resolved_at, created_at DESC);

-- 7. Email Change Requests (require admin approval; old email stays active until approved)
CREATE TABLE IF NOT EXISTS email_change_requests (
  id TEXT PRIMARY KEY,
  licence_id TEXT NOT NULL REFERENCES licences(id) ON DELETE CASCADE,
  current_email TEXT NOT NULL,
  replacement_email TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  replacement_verified INTEGER NOT NULL DEFAULT 0 CHECK (replacement_verified IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by TEXT DEFAULT NULL,
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT DEFAULT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_email_change_requests_status ON email_change_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_change_requests_licence ON email_change_requests(licence_id);

-- 8. Licence Audit Logs (immutable record of every administrative & lifecycle action)
CREATE TABLE IF NOT EXISTS licence_audit_logs (
  id TEXT PRIMARY KEY,
  licence_id TEXT REFERENCES licences(id) ON DELETE SET NULL,
  actor_type TEXT NOT NULL DEFAULT 'admin' CHECK (actor_type IN ('admin', 'customer', 'system')),
  actor_id TEXT DEFAULT NULL,
  actor_name TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_licence_audit_logs_licence ON licence_audit_logs(licence_id, created_at DESC);

-- 9. Verified Customer Portal Sessions (short-lived after OTP verification)
CREATE TABLE IF NOT EXISTS licence_portal_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  licence_id TEXT NOT NULL REFERENCES licences(id) ON DELETE CASCADE,
  email_normalized TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_licence_portal_sessions_licence ON licence_portal_sessions(licence_id);

-- 10. Short-lived Protected Download Tokens & Events
CREATE TABLE IF NOT EXISTS licence_download_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  licence_id TEXT NOT NULL REFERENCES licences(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES software_products(id),
  email_normalized TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS protected_download_events (
  id TEXT PRIMARY KEY,
  licence_id TEXT NOT NULL REFERENCES licences(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  release_id TEXT NOT NULL,
  artefact_id TEXT DEFAULT NULL,
  email_normalized TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'granted' CHECK (status IN ('granted', 'denied', 'expired')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_protected_download_events_licence ON protected_download_events(licence_id, created_at DESC);
