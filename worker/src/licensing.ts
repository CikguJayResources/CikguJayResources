/**
 * ============================================================================
 * CikguJayResources — STiM Central Licensing System API Module
 * Supports:
 * - Lifetime commercial packages (STiM Only, STiM + STiM Helper, extensible)
 * - Cryptographically secure key generation (STIM-XXXX-XXXX-XXXX), SHA-256 hashed only
 * - Max 2 authorised emails per licence, OTP verification, admin-approved email changes
 * - Suspicious 3rd-email detection (flags without auto-revoking)
 * - Ed25519 digitally signed offline licence documents for desktop apps
 * - Time-limited, server-side entitlement-checked protected download tokens
 * ============================================================================
 */

import type { Hono } from "hono";
import { randomToken, sha256Hex, timingSafeEqual, checkRateLimit } from "./security";

const KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 unambiguous chars (no 0/O/1/I)
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const GENERIC_AUTH_ERROR =
  "Pengesahan gagal. Sila semak alamat emel dan kunci pengaktifan anda atau hubungi sokongan CikguJayResources.";

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length >= 5 && email.length <= 254 && EMAIL_RE.test(email);
}

export function normalizeActivationKey(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function generateActivationKey(): { rawKey: string; maskedPrefix: string; normalized: string } {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let chars = "";
  for (let i = 0; i < 12; i++) {
    chars += KEY_ALPHABET[bytes[i] & 31];
  }
  const seg1 = chars.slice(0, 4);
  const seg2 = chars.slice(4, 8);
  const seg3 = chars.slice(8, 12);
  const rawKey = `STIM-${seg1}-${seg2}-${seg3}`;
  return {
    rawKey,
    maskedPrefix: `STIM-${seg1}-••••-••••`,
    normalized: `STIM${chars}`
  };
}

export async function hashActivationKey(rawOrNormalized: string): Promise<string> {
  const norm = normalizeActivationKey(rawOrNormalized);
  return sha256Hex(`cjr-stim-licence-v1:${norm}`);
}

function generateOtpCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

async function hashOtp(licenceId: string, email: string, purpose: string, code: string): Promise<string> {
  return sha256Hex(`cjr-otp-v1:${licenceId}:${email}:${purpose}:${code.trim()}`);
}

function isoPlusMinutes(minutes: number): string {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function isExpired(isoStr: string | null | undefined): boolean {
  if (!isoStr) return true;
  const ts = Date.parse(isoStr);
  return !Number.isFinite(ts) || ts <= Date.now();
}

// ---------------------------------------------------------------------------
// Ed25519 Offline Licence Signing (Web Crypto API)
// ---------------------------------------------------------------------------
let cachedEphemeralPair: { privateKey: CryptoKey; publicKeyPem: string; publicKeyB64: string } | null = null;

function pemToBytes(pem: string): Uint8Array {
  const clean = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function bytesToPem(bytes: Uint8Array, label: string): string {
  const b64 = bytesToBase64(bytes);
  const lines = b64.match(/.{1,64}/g) || [b64];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

async function getSigningKeys(env: any): Promise<{
  privateKey: CryptoKey;
  publicKeyPem: string;
  publicKeyB64: string;
  ephemeral: boolean;
}> {
  const privPem = env?.LICENCE_SIGNING_PRIVATE_KEY;
  const pubPem = env?.LICENCE_SIGNING_PUBLIC_KEY;

  if (privPem && pubPem) {
    const privateKey = await crypto.subtle.importKey(
      "pkcs8",
      pemToBytes(privPem),
      { name: "Ed25519" },
      false,
      ["sign"]
    );
    const pubBytes = pemToBytes(pubPem);
    return {
      privateKey,
      publicKeyPem: bytesToPem(pubBytes, "PUBLIC KEY"),
      publicKeyB64: bytesToBase64(pubBytes),
      ephemeral: false
    };
  }

  if (!cachedEphemeralPair) {
    const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const spki = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
    cachedEphemeralPair = {
      privateKey: pair.privateKey,
      publicKeyPem: bytesToPem(spki, "PUBLIC KEY"),
      publicKeyB64: bytesToBase64(spki)
    };
  }
  return { ...cachedEphemeralPair, ephemeral: true };
}

export function canonicalLicencePayload(payload: Record<string, unknown>): string {
  const ordered: Record<string, unknown> = {};
  Object.keys(payload)
    .sort()
    .forEach((k) => {
      ordered[k] = payload[k];
    });
  return JSON.stringify(ordered);
}

export async function signLicencePayload(env: any, payload: Record<string, unknown>) {
  const keys = await getSigningKeys(env);
  const canonical = canonicalLicencePayload(payload);
  const sigBuf = await crypto.subtle.sign(
    { name: "Ed25519" },
    keys.privateKey,
    new TextEncoder().encode(canonical)
  );
  return {
    licence: payload,
    canonical_payload: canonical,
    algorithm: "Ed25519",
    signature: bytesToBase64(new Uint8Array(sigBuf)),
    public_key_pem: keys.publicKeyPem,
    ephemeral_dev_key: keys.ephemeral
  };
}

// ---------------------------------------------------------------------------
// Pluggable Zero-Cost OTP Email Delivery (Webhook / Brevo / Resend / Local Dev)
// ---------------------------------------------------------------------------
async function sendOtpEmail(
  env: any,
  reqUrl: string,
  params: { to: string; code: string; purpose: string; customerName?: string }
): Promise<{ delivered: boolean; provider: string; devCode?: string; note?: string }> {
  const provider = String(env?.EMAIL_PROVIDER || "").toLowerCase().trim();
  const from = String(env?.EMAIL_FROM || "CikguJayResources <noreply@cikgujayresources.my>");
  const subjectMap: Record<string, string> = {
    activate: "Kod Pengesahan Pengaktifan Lesen STiM",
    add_email_2: "Kod Pengesahan Emel Kedua Lesen STiM",
    change_email: "Kod Pengesahan Pertukaran Emel Lesen STiM"
  };
  const subject = subjectMap[params.purpose] || "Kod Pengesahan Lesen STiM";
  const textBody =
    `Assalamualaikum / Salam Sejahtera${params.customerName ? ` ${params.customerName}` : ""},\n\n` +
    `Kod pengesahan sekali guna (OTP) anda ialah: ${params.code}\n` +
    `Kod ini sah selama 10 minit. Jangan kongsikan kod ini dengan sesiapa.\n\n` +
    `— CikguJayResources (cikgujayresources.my)`;

  if (provider === "webhook" && env?.EMAIL_WEBHOOK_URL) {
    const res = await fetch(String(env.EMAIL_WEBHOOK_URL), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.EMAIL_WEBHOOK_SECRET ? { "X-Webhook-Secret": String(env.EMAIL_WEBHOOK_SECRET) } : {})
      },
      body: JSON.stringify({ to: params.to, subject, text: textBody, code: params.code, purpose: params.purpose })
    });
    if (res.ok) return { delivered: true, provider: "webhook" };
    return { delivered: false, provider: "webhook", note: `Webhook HTTP ${res.status}` };
  }

  if (provider === "resend" && env?.EMAIL_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.EMAIL_API_KEY}`
      },
      body: JSON.stringify({ from, to: [params.to], subject, text: textBody })
    });
    if (res.ok) return { delivered: true, provider: "resend" };
    return { delivered: false, provider: "resend", note: `Resend HTTP ${res.status}` };
  }

  if (provider === "brevo" && env?.EMAIL_API_KEY) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": String(env.EMAIL_API_KEY)
      },
      body: JSON.stringify({
        sender: { name: "CikguJayResources", email: from.match(/<([^>]+)>/)?.[1] || from },
        to: [{ email: params.to }],
        subject,
        textContent: textBody
      })
    });
    if (res.ok) return { delivered: true, provider: "brevo" };
    return { delivered: false, provider: "brevo", note: `Brevo HTTP ${res.status}` };
  }

  // Local dev/test fallback ONLY on localhost/127.0.0.1 (never echoes OTP on production domain)
  let isLocal = false;
  try {
    const host = new URL(reqUrl).hostname;
    isLocal = host === "127.0.0.1" || host === "localhost";
  } catch {
    isLocal = false;
  }

  if (isLocal || env?.OTP_DEV_ECHO === "true") {
    return {
      delivered: true,
      provider: "local_dev",
      devCode: params.code,
      note: "Mod pembangunan tempatan — kod OTP dipaparkan untuk ujian."
    };
  }

  return {
    delivered: false,
    provider: "unconfigured",
    note: "Penyedia emel OTP belum dikonfigurasi (tetapkan EMAIL_PROVIDER & EMAIL_WEBHOOK_URL/EMAIL_API_KEY)."
  };
}

// ---------------------------------------------------------------------------
// Exported Protected Download Verification Hook (called by worker/src/index.ts)
// ---------------------------------------------------------------------------
export async function verifyLicenceDownloadToken(
  c: any,
  productId: string,
  releaseId: string
): Promise<{
  matched: boolean;
  allowed: boolean;
  code?: string;
  message?: string;
  licenceId?: string;
  email?: string;
}> {
  const rawToken =
    c.req.query("licence_dl_token")?.trim() ||
    c.req.header("X-Licence-Download-Token")?.trim() ||
    "";
  if (!rawToken) return { matched: false, allowed: false };

  const tokenHash = await sha256Hex(`cjr-dl-tok-v1:${rawToken}`);
  const row = await c.env.DB.prepare(
    `SELECT t.*, l.status AS licence_status, l.package_id
     FROM licence_download_tokens t
     JOIN licences l ON l.id = t.licence_id
     WHERE t.token_hash = ?`
  )
    .bind(tokenHash)
    .first<any>();

  if (!row) {
    return { matched: true, allowed: false, code: "INVALID_DOWNLOAD_TOKEN", message: "Pautan muat turun tidak sah." };
  }

  if (isExpired(row.expires_at)) {
    await c.env.DB.prepare(
      `INSERT INTO protected_download_events (id, licence_id, product_id, release_id, email_normalized, status)
       VALUES (?, ?, ?, ?, ?, 'expired')`
    )
      .bind(randomToken(12), row.licence_id, productId, releaseId, row.email_normalized)
      .run()
      .catch(() => null);
    return {
      matched: true,
      allowed: false,
      code: "DOWNLOAD_TOKEN_EXPIRED",
      message: "Pautan muat turun telah tamat tempoh. Sila jana pautan baharu melalui portal /activate."
    };
  }

  if (row.licence_status !== "active" || row.product_id !== productId) {
    await c.env.DB.prepare(
      `INSERT INTO protected_download_events (id, licence_id, product_id, release_id, email_normalized, status)
       VALUES (?, ?, ?, ?, ?, 'denied')`
    )
      .bind(randomToken(12), row.licence_id, productId, releaseId, row.email_normalized)
      .run()
      .catch(() => null);
    return {
      matched: true,
      allowed: false,
      code: "ENTITLEMENT_DENIED",
      message: "Lesen ini tidak mempunyai kelayakan aktif untuk memuat turun produk ini."
    };
  }

  // Independently verify package entitlement in DB (never rely solely on token creation)
  const entitled = await c.env.DB.prepare(
    `SELECT 1 AS ok FROM licence_package_products WHERE package_id = ? AND product_id = ?`
  )
    .bind(row.package_id, productId)
    .first<any>();

  if (!entitled) {
    await c.env.DB.prepare(
      `INSERT INTO protected_download_events (id, licence_id, product_id, release_id, email_normalized, status)
       VALUES (?, ?, ?, ?, ?, 'denied')`
    )
      .bind(randomToken(12), row.licence_id, productId, releaseId, row.email_normalized)
      .run()
      .catch(() => null);
    return {
      matched: true,
      allowed: false,
      code: "ENTITLEMENT_DENIED",
      message: "Pakej lesen anda tidak merangkumi produk ini."
    };
  }

  await c.env.DB.prepare("UPDATE licence_download_tokens SET used_count = used_count + 1 WHERE id = ?")
    .bind(row.id)
    .run();
  await c.env.DB.prepare(
    `INSERT INTO protected_download_events (id, licence_id, product_id, release_id, email_normalized, status)
     VALUES (?, ?, ?, ?, ?, 'granted')`
  )
    .bind(randomToken(12), row.licence_id, productId, releaseId, row.email_normalized)
    .run()
    .catch(() => null);

  return {
    matched: true,
    allowed: true,
    licenceId: row.licence_id,
    email: row.email_normalized
  };
}

// ---------------------------------------------------------------------------
// Internal DB Helpers
// ---------------------------------------------------------------------------
async function recordLicenceAudit(
  db: D1Database,
  params: {
    licenceId?: string | null;
    actorType: "admin" | "customer" | "system";
    actorId?: string | null;
    actorName: string;
    action: string;
    details: string;
  }
) {
  await db
    .prepare(
      `INSERT INTO licence_audit_logs (id, licence_id, actor_type, actor_id, actor_name, action, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      randomToken(12),
      params.licenceId ?? null,
      params.actorType,
      params.actorId ?? null,
      params.actorName,
      params.action,
      params.details
    )
    .run();
}

async function getPackageProducts(db: D1Database, packageId: string): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT product_id FROM licence_package_products WHERE package_id = ? ORDER BY product_id ASC")
    .bind(packageId)
    .all<{ product_id: string }>();
  return results.map((r) => r.product_id);
}

async function getActiveEmails(db: D1Database, licenceId: string) {
  const { results } = await db
    .prepare(
      `SELECT id, email_normalized, email_display, slot, verified, added_by, created_at
       FROM licence_emails
       WHERE licence_id = ? AND is_active = 1
       ORDER BY slot ASC`
    )
    .bind(licenceId)
    .all<any>();
  return results;
}

async function resolvePortalSession(c: any): Promise<any | null> {
  const auth = c.req.header("Authorization") || "";
  const raw = auth.startsWith("Bearer ") ? auth.slice(7).trim() : c.req.header("X-Portal-Token")?.trim() || "";
  if (!raw) return null;
  const hash = await sha256Hex(`cjr-portal-v1:${raw}`);
  const sess = await c.env.DB.prepare(
    `SELECT s.*, l.status AS licence_status, l.package_id, l.customer_name, l.purchase_ref, l.key_prefix, l.suspicious_flag,
            p.name AS package_name, p.licence_type, p.max_emails
     FROM licence_portal_sessions s
     JOIN licences l ON l.id = s.licence_id
     JOIN licence_packages p ON p.id = l.package_id
     WHERE s.token_hash = ?`
  )
    .bind(hash)
    .first<any>();
  if (!sess || isExpired(sess.expires_at)) return null;
  return sess;
}

async function getEntitledDownloads(db: D1Database, apiBase: string, packageId: string) {
  const productIds = await getPackageProducts(db, packageId);
  const downloads: any[] = [];
  for (const pid of productIds) {
    const product = await db
      .prepare("SELECT id, name, full_name, description_ms, description_en FROM software_products WHERE id = ?")
      .bind(pid)
      .first<any>();
    const latest = await db
      .prepare(
        `SELECT r.id, r.version, r.title, r.channel, r.release_date, r.os, r.arch
         FROM releases r
         WHERE r.product_id = ? AND r.status = 'published' AND r.channel = 'stable'
         ORDER BY r.is_recommended DESC, r.published_at DESC, r.created_at DESC
         LIMIT 1`
      )
      .bind(pid)
      .first<any>();

    let artefacts: any[] = [];
    if (latest) {
      const { results } = await db
        .prepare(
          `SELECT id, filename, file_size, sha256, os, arch
           FROM release_artefacts
           WHERE release_id = ? AND upload_status = 'completed'
           ORDER BY os ASC, arch ASC`
        )
        .bind(latest.id)
        .all<any>();
      artefacts = results;
    }

    downloads.push({
      product_id: pid,
      product_name: product?.name || pid,
      product_full_name: product?.full_name || product?.name || pid,
      latest_release: latest
        ? {
            id: latest.id,
            version: latest.version,
            title: latest.title,
            release_date: latest.release_date,
            artefacts
          }
        : null
    });
  }
  return downloads;
}

// ---------------------------------------------------------------------------
// Route Registration
// ---------------------------------------------------------------------------
export interface LicensingDeps {
  requireAdmin: any;
  requireWriteRole: (c: any) => Response | null;
  getClientIp: (c: any) => string;
  getEffectiveApiBase: (c: any) => string;
  logActivity: (db: D1Database, params: any) => Promise<void>;
}

export function registerLicensingRoutes(app: Hono<any>, deps: LicensingDeps) {
  const { requireAdmin, requireWriteRole, getClientIp, getEffectiveApiBase, logActivity } = deps;

  // =========================================================================
  // 1. ADMIN LICENCE MANAGEMENT (/api/v1/admin/licences/...)
  // =========================================================================

  app.get("/api/v1/admin/licences/overview", requireAdmin, async (c) => {
    const db = c.env.DB;
    const stats = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_licences,
           SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_licences,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_licences,
           SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspended_licences,
           SUM(CASE WHEN status = 'revoked' THEN 1 ELSE 0 END) AS revoked_licences,
           SUM(CASE WHEN suspicious_flag = 1 THEN 1 ELSE 0 END) AS flagged_licences
         FROM licences`
      )
      .first<any>();

    const pendingEmailChanges = await db
      .prepare("SELECT COUNT(*) AS cnt FROM email_change_requests WHERE status = 'pending'")
      .first<{ cnt: number }>();

    const suspiciousAttempts = await db
      .prepare("SELECT COUNT(*) AS cnt FROM activation_events WHERE is_suspicious = 1 AND resolved_at IS NULL")
      .first<{ cnt: number }>();

    const { results: packages } = await db
      .prepare("SELECT id, name, description, licence_type, max_emails, is_active FROM licence_packages WHERE is_active = 1 ORDER BY id ASC")
      .all<any>();

    return c.json({
      overview: {
        total_licences: Number(stats?.total_licences ?? 0),
        active_licences: Number(stats?.active_licences ?? 0),
        pending_licences: Number(stats?.pending_licences ?? 0),
        suspended_licences: Number(stats?.suspended_licences ?? 0),
        revoked_licences: Number(stats?.revoked_licences ?? 0),
        flagged_licences: Number(stats?.flagged_licences ?? 0),
        pending_email_changes: Number(pendingEmailChanges?.cnt ?? 0),
        suspicious_attempts: Number(suspiciousAttempts?.cnt ?? 0)
      },
      packages
    });
  });

  app.get("/api/v1/admin/licences", requireAdmin, async (c) => {
    const db = c.env.DB;
    const q = c.req.query("q")?.trim().toLowerCase() || "";
    const packageId = c.req.query("package_id")?.trim() || "";
    const status = c.req.query("status")?.trim() || "";
    const suspicious = c.req.query("suspicious")?.trim() || "";

    let sql = `
      SELECT l.*, p.name AS package_name
      FROM licences l
      JOIN licence_packages p ON p.id = l.package_id
      WHERE 1=1
    `;
    const binds: any[] = [];
    if (packageId) {
      sql += " AND l.package_id = ?";
      binds.push(packageId);
    }
    if (status) {
      sql += " AND l.status = ?";
      binds.push(status);
    }
    if (suspicious === "1") {
      sql += " AND l.suspicious_flag = 1";
    }
    if (q) {
      sql += ` AND (
        LOWER(l.customer_name) LIKE ?
        OR LOWER(l.purchase_ref) LIKE ?
        OR LOWER(l.key_prefix) LIKE ?
        OR LOWER(l.id) LIKE ?
        OR EXISTS (
          SELECT 1 FROM licence_emails e
          WHERE e.licence_id = l.id AND e.is_active = 1 AND LOWER(e.email_normalized) LIKE ?
        )
      )`;
      binds.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }

    sql += " ORDER BY l.created_at DESC LIMIT 200";
    const { results: rows } = await db.prepare(sql).bind(...binds).all<any>();

    const licences: any[] = [];
    for (const r of rows) {
      const emails = await getActiveEmails(db, r.id);
      licences.push({
        id: r.id,
        key_prefix: r.key_prefix,
        package_id: r.package_id,
        package_name: r.package_name,
        customer_name: r.customer_name,
        purchase_ref: r.purchase_ref,
        status: r.status,
        suspicious_flag: r.suspicious_flag === 1,
        admin_notes: r.admin_notes,
        emails: emails.map((e: any) => ({
          slot: e.slot,
          email: e.email_display,
          verified: e.verified === 1
        })),
        last_activity_at: r.last_activity_at,
        created_at: r.created_at,
        updated_at: r.updated_at
      });
    }

    return c.json({ licences });
  });

  // POST /api/v1/admin/licences — STiM Licence Generator (one-time raw key display, NEVER auto-emailed)
  app.post("/api/v1/admin/licences", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => null);

    const email1 = normalizeEmail(body?.email_1);
    const email2 = normalizeEmail(body?.email_2);
    const packageId = String(body?.package_id || "").trim();
    const customerName = String(body?.customer_name || "").trim().slice(0, 140);
    const purchaseRef = String(body?.purchase_ref || "").trim().slice(0, 100);
    const adminNotes = String(body?.admin_notes || "").trim().slice(0, 500);
    const idempotencyKey = body?.idempotency_key ? String(body.idempotency_key).trim().slice(0, 100) : null;

    if (!isValidEmail(email1)) {
      return c.json({ error: "INVALID_EMAIL_1", message: "Emel 1 yang sah diperlukan." }, 400);
    }
    if (email2 && !isValidEmail(email2)) {
      return c.json({ error: "INVALID_EMAIL_2", message: "Format Emel 2 tidak sah." }, 400);
    }
    if (email2 && email1 === email2) {
      return c.json({ error: "DUPLICATE_EMAIL", message: "Emel 1 dan Emel 2 tidak boleh sama." }, 400);
    }

    const pkg = await c.env.DB.prepare("SELECT * FROM licence_packages WHERE id = ? AND is_active = 1")
      .bind(packageId)
      .first<any>();
    if (!pkg) {
      return c.json({ error: "INVALID_PACKAGE", message: "Sila pilih pakej pembelian yang sah (STiM Only atau STiM + STiM Helper)." }, 400);
    }

    // Duplicate-submission protection via idempotency_key
    if (idempotencyKey) {
      const dup = await c.env.DB.prepare("SELECT id, key_prefix FROM licences WHERE idempotency_key = ?")
        .bind(idempotencyKey)
        .first<any>();
      if (dup) {
        return c.json(
          {
            error: "DUPLICATE_SUBMISSION",
            message: `Permintaan penjanaan ini sudah diproses (Lesen ${dup.id}). Untuk keselamatan, kunci asal hanya dipaparkan sekali.`,
            licence_id: dup.id,
            key_prefix: dup.key_prefix
          },
          409
        );
      }
    }

    // Generate cryptographically unique activation key (retry on astronomical hash collision)
    let generated = generateActivationKey();
    let keyHash = await hashActivationKey(generated.rawKey);
    for (let attempt = 0; attempt < 3; attempt++) {
      const exists = await c.env.DB.prepare("SELECT 1 FROM licences WHERE key_hash = ?").bind(keyHash).first();
      if (!exists) break;
      generated = generateActivationKey();
      keyHash = await hashActivationKey(generated.rawKey);
    }

    const licenceId = `lic-${randomToken(8)}`;
    const stmts: D1PreparedStatement[] = [
      c.env.DB.prepare(
        `INSERT INTO licences (
          id, key_hash, key_prefix, package_id, customer_name, purchase_ref,
          status, suspicious_flag, admin_notes, idempotency_key, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, 'active', 0, ?, ?, ?)`
      ).bind(
        licenceId,
        keyHash,
        generated.maskedPrefix,
        pkg.id,
        customerName,
        purchaseRef,
        adminNotes,
        idempotencyKey,
        admin.username
      ),
      c.env.DB.prepare(
        `INSERT INTO licence_emails (id, licence_id, email_normalized, email_display, slot, is_active, verified, added_by)
         VALUES (?, ?, ?, ?, 1, 1, 1, ?)`
      ).bind(randomToken(10), licenceId, email1, email1, admin.username)
    ];

    if (email2) {
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO licence_emails (id, licence_id, email_normalized, email_display, slot, is_active, verified, added_by)
           VALUES (?, ?, ?, ?, 2, 1, 1, ?)`
        ).bind(randomToken(10), licenceId, email2, email2, admin.username)
      );
    }

    // Transaction-safe batch insert
    await c.env.DB.batch(stmts);

    // Log WITHOUT exposing the raw activation key!
    await recordLicenceAudit(c.env.DB, {
      licenceId,
      actorType: "admin",
      actorId: admin.adminId,
      actorName: admin.username,
      action: "licence.generate",
      details: `Jana lesen ${pkg.name} (${generated.maskedPrefix}) untuk ${email1}${email2 ? `, ${email2}` : ""}${purchaseRef ? ` [Ruj: ${purchaseRef}]` : ""}`
    });

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "licence.generate",
      targetType: "licence",
      targetId: licenceId,
      details: `Jana lesen ${pkg.id} (${generated.maskedPrefix})`,
      result: "success"
    });

    // Raw activation key is returned ONCE here for manual copy & delivery by admin
    return c.json(
      {
        success: true,
        activation_key: generated.rawKey,
        one_time_notice: "Salin kunci pengaktifan ini sekarang dan hantar secara manual kepada pelanggan. Kunci asal tidak disimpan dalam pangkalan data dan tidak dapat dipaparkan semula.",
        licence: {
          id: licenceId,
          key_prefix: generated.maskedPrefix,
          package_id: pkg.id,
          package_name: pkg.name,
          customer_name: customerName,
          purchase_ref: purchaseRef,
          status: "active",
          emails: [email1, ...(email2 ? [email2] : [])]
        }
      },
      201
    );
  });

  // GET /api/v1/admin/licences/email-changes — Pending & historical email change requests
  app.get("/api/v1/admin/licences/email-changes", requireAdmin, async (c) => {
    const status = c.req.query("status")?.trim() || "";
    let sql = `
      SELECT r.*, l.key_prefix, l.customer_name, l.package_id, p.name AS package_name
      FROM email_change_requests r
      JOIN licences l ON l.id = r.licence_id
      JOIN licence_packages p ON p.id = l.package_id
      WHERE 1=1
    `;
    const binds: any[] = [];
    if (status) {
      sql += " AND r.status = ?";
      binds.push(status);
    }
    sql += " ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 100";
    const { results } = await c.env.DB.prepare(sql).bind(...binds).all<any>();
    return c.json({ requests: results });
  });

  // POST /api/v1/admin/licences/email-changes/:reqId/review — Approve or Reject email change
  app.post("/api/v1/admin/licences/email-changes/:reqId/review", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const reqId = c.req.param("reqId");
    const body = await c.req.json().catch(() => null);
    const decision = String(body?.decision || "").toLowerCase();
    const reviewNote = String(body?.review_note || "").trim().slice(0, 400);

    if (decision !== "approved" && decision !== "rejected") {
      return c.json({ error: "INVALID_DECISION", message: "Keputusan mestilah 'approved' atau 'rejected'." }, 400);
    }

    const reqRow = await c.env.DB.prepare("SELECT * FROM email_change_requests WHERE id = ?")
      .bind(reqId)
      .first<any>();
    if (!reqRow) return c.json({ error: "NOT_FOUND", message: "Permintaan pertukaran emel tidak ditemui." }, 404);
    if (reqRow.status !== "pending") {
      return c.json({ error: "ALREADY_REVIEWED", message: "Permintaan ini telah pun diproses." }, 409);
    }

    if (decision === "approved") {
      if (reqRow.replacement_verified !== 1) {
        return c.json({ error: "UNVERIFIED_REPLACEMENT", message: "Emel gantian belum disahkan pemilikannya." }, 400);
      }
      const oldEmailRow = await c.env.DB.prepare(
        "SELECT * FROM licence_emails WHERE licence_id = ? AND email_normalized = ? AND is_active = 1"
      )
        .bind(reqRow.licence_id, reqRow.current_email)
        .first<any>();

      if (!oldEmailRow) {
        return c.json({ error: "CURRENT_EMAIL_NOT_ACTIVE", message: "Emel asal tidak lagi aktif pada lesen ini." }, 409);
      }

      const dupNew = await c.env.DB.prepare(
        "SELECT 1 FROM licence_emails WHERE licence_id = ? AND email_normalized = ? AND is_active = 1"
      )
        .bind(reqRow.licence_id, reqRow.replacement_email)
        .first();
      if (dupNew) {
        return c.json({ error: "DUPLICATE_EMAIL", message: "Emel gantian sudah pun berdaftar pada lesen ini." }, 409);
      }

      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE licence_emails SET is_active = 0, updated_at = datetime('now') WHERE id = ?").bind(oldEmailRow.id),
        c.env.DB.prepare(
          `INSERT INTO licence_emails (id, licence_id, email_normalized, email_display, slot, is_active, verified, added_by)
           VALUES (?, ?, ?, ?, ?, 1, 1, ?)`
        ).bind(randomToken(10), reqRow.licence_id, reqRow.replacement_email, reqRow.replacement_email, oldEmailRow.slot, `admin:${admin.username}`),
        c.env.DB.prepare(
          `UPDATE email_change_requests
           SET status = 'approved', reviewed_by = ?, review_note = ?, reviewed_at = datetime('now')
           WHERE id = ?`
        ).bind(admin.username, reviewNote, reqId),
        c.env.DB.prepare("UPDATE licences SET updated_at = datetime('now') WHERE id = ?").bind(reqRow.licence_id)
      ]);
    } else {
      await c.env.DB.prepare(
        `UPDATE email_change_requests
         SET status = 'rejected', reviewed_by = ?, review_note = ?, reviewed_at = datetime('now')
         WHERE id = ?`
      )
        .bind(admin.username, reviewNote, reqId)
        .run();
    }

    await recordLicenceAudit(c.env.DB, {
      licenceId: reqRow.licence_id,
      actorType: "admin",
      actorId: admin.adminId,
      actorName: admin.username,
      action: `licence.email_change.${decision}`,
      details: `${decision === "approved" ? "Lulus" : "Tolak"} tukar emel ${reqRow.current_email} → ${reqRow.replacement_email}${reviewNote ? ` (${reviewNote})` : ""}`
    });

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: `licence.email_change.${decision}`,
      targetType: "licence",
      targetId: reqRow.licence_id,
      details: `${reqRow.current_email} -> ${reqRow.replacement_email}`,
      result: "success"
    });

    return c.json({ success: true, decision });
  });

  // GET /api/v1/admin/licences/suspicious — Suspicious 3rd-email activation attempts
  app.get("/api/v1/admin/licences/suspicious", requireAdmin, async (c) => {
    const unresolvedOnly = c.req.query("unresolved") !== "0";
    const where = unresolvedOnly ? "AND e.resolved_at IS NULL" : "";
    const { results } = await c.env.DB.prepare(
      `SELECT e.*, l.key_prefix, l.customer_name, l.status AS licence_status, l.package_id
       FROM activation_events e
       LEFT JOIN licences l ON l.id = e.licence_id
       WHERE e.is_suspicious = 1 ${where}
       ORDER BY e.created_at DESC
       LIMIT 100`
    ).all<any>();
    return c.json({ events: results });
  });

  // POST /api/v1/admin/licences/suspicious/:eventId/resolve — Admin resolves suspicious incident
  app.post("/api/v1/admin/licences/suspicious/:eventId/resolve", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const eventId = c.req.param("eventId");
    const body = await c.req.json().catch(() => null);
    const action = String(body?.action || "ignore").toLowerCase(); // ignore | suspend | revoke

    if (!["ignore", "suspend", "revoke"].includes(action)) {
      return c.json({ error: "INVALID_ACTION", message: "Tindakan mestilah ignore, suspend, atau revoke." }, 400);
    }

    const ev = await c.env.DB.prepare("SELECT * FROM activation_events WHERE id = ? AND is_suspicious = 1")
      .bind(eventId)
      .first<any>();
    if (!ev) return c.json({ error: "NOT_FOUND" }, 404);

    if (action === "revoke" && body?.confirm_permanent !== true) {
      return c.json({ error: "CONFIRMATION_REQUIRED", message: "Pengesahan kekal diperlukan untuk membatalkan lesen." }, 400);
    }

    await c.env.DB.prepare(
      `UPDATE activation_events SET resolved_at = datetime('now'), resolved_by = ?, resolution_action = ? WHERE id = ?`
    )
      .bind(admin.username, action, eventId)
      .run();

    if (ev.licence_id) {
      if (action === "suspend") {
        await c.env.DB.prepare("UPDATE licences SET status = 'suspended', updated_at = datetime('now') WHERE id = ? AND status != 'revoked'")
          .bind(ev.licence_id)
          .run();
      } else if (action === "revoke") {
        await c.env.DB.prepare("UPDATE licences SET status = 'revoked', revoked_at = datetime('now'), updated_at = datetime('now') WHERE id = ?")
          .bind(ev.licence_id)
          .run();
      }

      const remaining = await c.env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM activation_events WHERE licence_id = ? AND is_suspicious = 1 AND resolved_at IS NULL"
      )
        .bind(ev.licence_id)
        .first<{ cnt: number }>();

      if (Number(remaining?.cnt ?? 0) === 0) {
        await c.env.DB.prepare("UPDATE licences SET suspicious_flag = 0, updated_at = datetime('now') WHERE id = ?")
          .bind(ev.licence_id)
          .run();
      }

      await recordLicenceAudit(c.env.DB, {
        licenceId: ev.licence_id,
        actorType: "admin",
        actorId: admin.adminId,
        actorName: admin.username,
        action: `licence.suspicious.${action}`,
        details: `Insiden cubaan emel tidak sah (${ev.email_normalized}) diselesaikan dengan tindakan: ${action}`
      });
    }

    return c.json({ success: true, action });
  });

  // GET /api/v1/admin/licences/:id — Full Licence Details
  app.get("/api/v1/admin/licences/:id", requireAdmin, async (c) => {
    const db = c.env.DB;
    const id = c.req.param("id");
    const lic = await db
      .prepare(
        `SELECT l.*, p.name AS package_name, p.description AS package_description, p.licence_type, p.max_emails
         FROM licences l
         JOIN licence_packages p ON p.id = l.package_id
         WHERE l.id = ?`
      )
      .bind(id)
      .first<any>();
    if (!lic) return c.json({ error: "NOT_FOUND", message: "Lesen tidak ditemui." }, 404);

    const [emails, products, events, emailChanges, auditLogs] = await Promise.all([
      getActiveEmails(db, id),
      getPackageProducts(db, lic.package_id),
      db.prepare("SELECT * FROM activation_events WHERE licence_id = ? ORDER BY created_at DESC LIMIT 50").bind(id).all<any>(),
      db.prepare("SELECT * FROM email_change_requests WHERE licence_id = ? ORDER BY created_at DESC LIMIT 20").bind(id).all<any>(),
      db.prepare("SELECT * FROM licence_audit_logs WHERE licence_id = ? ORDER BY created_at DESC LIMIT 50").bind(id).all<any>()
    ]);

    return c.json({
      licence: {
        id: lic.id,
        key_prefix: lic.key_prefix,
        package_id: lic.package_id,
        package_name: lic.package_name,
        licence_type: lic.licence_type,
        entitled_products: products,
        customer_name: lic.customer_name,
        purchase_ref: lic.purchase_ref,
        status: lic.status,
        suspicious_flag: lic.suspicious_flag === 1,
        admin_notes: lic.admin_notes,
        created_by: lic.created_by,
        last_activity_at: lic.last_activity_at,
        revoked_at: lic.revoked_at,
        created_at: lic.created_at,
        updated_at: lic.updated_at,
        emails
      },
      activation_events: events.results,
      email_change_requests: emailChanges.results,
      audit_logs: auditLogs.results
    });
  });

  // POST /api/v1/admin/licences/:id/status — Suspend (reversible), Reactivate, or Revoke (permanent)
  app.post("/api/v1/admin/licences/:id/status", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => null);
    const action = String(body?.action || "").toLowerCase(); // suspend | reactivate | revoke
    const reason = String(body?.reason || "").trim().slice(0, 400);

    const lic = await c.env.DB.prepare("SELECT * FROM licences WHERE id = ?").bind(id).first<any>();
    if (!lic) return c.json({ error: "NOT_FOUND", message: "Lesen tidak ditemui." }, 404);

    if (lic.status === "revoked") {
      return c.json(
        { error: "PERMANENTLY_REVOKED", message: "Lesen yang telah dibatalkan secara kekal (revoked) tidak boleh diaktifkan semula." },
        409
      );
    }

    if (action === "suspend") {
      await c.env.DB.prepare("UPDATE licences SET status = 'suspended', updated_at = datetime('now') WHERE id = ?")
        .bind(id)
        .run();
    } else if (action === "reactivate") {
      await c.env.DB.prepare("UPDATE licences SET status = 'active', updated_at = datetime('now') WHERE id = ?")
        .bind(id)
        .run();
    } else if (action === "revoke") {
      if (body?.confirm_permanent !== true) {
        return c.json(
          { error: "CONFIRMATION_REQUIRED", message: "Pembatalan kekal memerlukan pengesahan eksplisit (confirm_permanent=true)." },
          400
        );
      }
      await c.env.DB.prepare(
        "UPDATE licences SET status = 'revoked', revoked_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
      )
        .bind(id)
        .run();
      // Invalidate any active portal sessions & download tokens
      await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM licence_portal_sessions WHERE licence_id = ?").bind(id),
        c.env.DB.prepare("DELETE FROM licence_download_tokens WHERE licence_id = ?").bind(id)
      ]);
    } else {
      return c.json({ error: "INVALID_ACTION", message: "Tindakan mestilah suspend, reactivate, atau revoke." }, 400);
    }

    await recordLicenceAudit(c.env.DB, {
      licenceId: id,
      actorType: "admin",
      actorId: admin.adminId,
      actorName: admin.username,
      action: `licence.${action}`,
      details: `${action.toUpperCase()} lesen ${lic.key_prefix}${reason ? ` — Sebab: ${reason}` : ""}`
    });

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: `licence.${action}`,
      targetType: "licence",
      targetId: id,
      details: `${lic.key_prefix}${reason ? ` (${reason})` : ""}`,
      result: "success"
    });

    return c.json({ success: true, status: action === "suspend" ? "suspended" : action === "reactivate" ? "active" : "revoked" });
  });

  // POST /api/v1/admin/licences/:id/upgrade — Upgrade STiM-only to STiM + STiM Helper bundle
  app.post("/api/v1/admin/licences/:id/upgrade", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => null);
    const targetPackage = String(body?.package_id || "stim_bundle").trim();
    const upgradeRef = String(body?.purchase_ref || "").trim().slice(0, 100);

    const lic = await c.env.DB.prepare("SELECT * FROM licences WHERE id = ?").bind(id).first<any>();
    if (!lic) return c.json({ error: "NOT_FOUND" }, 404);
    if (lic.status === "revoked") {
      return c.json({ error: "PERMANENTLY_REVOKED", message: "Lesen yang dibatalkan tidak boleh dinaik taraf." }, 409);
    }
    if (lic.package_id === targetPackage) {
      return c.json({ error: "ALREADY_ON_PACKAGE", message: "Lesen sudah pun berada pada pakej tersebut." }, 409);
    }

    const pkg = await c.env.DB.prepare("SELECT * FROM licence_packages WHERE id = ? AND is_active = 1")
      .bind(targetPackage)
      .first<any>();
    if (!pkg) return c.json({ error: "INVALID_PACKAGE" }, 400);

    const nextRef = upgradeRef
      ? lic.purchase_ref
        ? `${lic.purchase_ref} | Upgrade: ${upgradeRef}`
        : `Upgrade: ${upgradeRef}`
      : lic.purchase_ref;

    await c.env.DB.prepare(
      "UPDATE licences SET package_id = ?, purchase_ref = ?, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(targetPackage, nextRef, id)
      .run();

    await recordLicenceAudit(c.env.DB, {
      licenceId: id,
      actorType: "admin",
      actorId: admin.adminId,
      actorName: admin.username,
      action: "licence.upgrade",
      details: `Naik taraf pakej ${lic.package_id} → ${targetPackage}${upgradeRef ? ` [Ruj: ${upgradeRef}]` : ""}`
    });

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "licence.upgrade",
      targetType: "licence",
      targetId: id,
      details: `${lic.package_id} -> ${targetPackage}`,
      result: "success"
    });

    return c.json({ success: true, package_id: targetPackage, package_name: pkg.name });
  });

  // PATCH /api/v1/admin/licences/:id/notes — Update admin notes
  app.patch("/api/v1/admin/licences/:id/notes", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => null);
    const notes = String(body?.admin_notes ?? "").trim().slice(0, 1000);

    await c.env.DB.prepare("UPDATE licences SET admin_notes = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(notes, id)
      .run();

    await recordLicenceAudit(c.env.DB, {
      licenceId: id,
      actorType: "admin",
      actorId: admin.adminId,
      actorName: admin.username,
      action: "licence.notes.update",
      details: "Nota pentadbir dikemas kini."
    });

    return c.json({ success: true });
  });

  // =========================================================================
  // 2. CUSTOMER ACTIVATION PORTAL (/api/v1/activate/...)
  // =========================================================================

  // Instant 1-step activation: Email + Activation Key -> immediately unlocks protected Download Section
  app.post("/api/v1/activate/direct", async (c) => {
    const ip = getClientIp(c);
    const ua = c.req.header("User-Agent") || "";
    const rl = await checkRateLimit(c.env.DB, `act-direct:${ip}`, 20, 600);
    if (!rl.allowed) {
      return c.json({ error: "RATE_LIMITED", message: "Terlalu banyak percubaan. Sila cuba semula selepas beberapa minit." }, 429);
    }

    const body = await c.req.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    const rawKey = String(body?.activation_key || "").trim();

    if (!isValidEmail(email) || normalizeActivationKey(rawKey).length < 10) {
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 400);
    }

    const keyHash = await hashActivationKey(rawKey);
    const lic = await c.env.DB.prepare(
      `SELECT l.*, p.name AS package_name, p.licence_type, p.max_emails
       FROM licences l
       JOIN licence_packages p ON p.id = l.package_id
       WHERE l.key_hash = ?`
    )
      .bind(keyHash)
      .first<any>();

    if (!lic) {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, NULL, ?, 'rejected_invalid', ?, ?, 'Kunci pengaktifan tidak ditemui', 0)`
      )
        .bind(randomToken(12), email, ip, ua.slice(0, 200))
        .run();
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 401);
    }

    if (lic.status !== "active") {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`
      )
        .bind(
          randomToken(12),
          lic.id,
          email,
          lic.status === "suspended" ? "rejected_suspended" : "rejected_revoked",
          ip,
          ua.slice(0, 200),
          `Cubaan pengaktifan pada lesen berstatus ${lic.status}`
        )
        .run();
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 403);
    }

    const activeEmails = await getActiveEmails(c.env.DB, lic.id);
    if (!activeEmails.some((e: any) => e.email_normalized === email)) {
      const isThirdAttempt = activeEmails.length >= 2;
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        ).bind(
          randomToken(12),
          lic.id,
          email,
          isThirdAttempt ? "suspicious_third_email" : "rejected_unauthorised_email",
          ip,
          ua.slice(0, 200),
          isThirdAttempt
            ? `Cubaan emel ke-3 tidak sah (${email}); lesen sudah mempunyai 2 emel berdaftar.`
            : `Cubaan emel tidak berdaftar (${email}) pada lesen ${lic.key_prefix}.`
        ),
        c.env.DB.prepare("UPDATE licences SET suspicious_flag = 1, updated_at = datetime('now') WHERE id = ?").bind(lic.id)
      ]);

      await recordLicenceAudit(c.env.DB, {
        licenceId: lic.id,
        actorType: "system",
        actorName: "security-monitor",
        action: "licence.suspicious_attempt",
        details: `Emel tidak dibenarkan (${email}) cuba membuka muat turun bagi ${lic.key_prefix}. Lesen ditandakan untuk semakan pentadbir.`
      });

      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 403);
    }

    const portalToken = randomToken(32);
    const portalTokenHash = await sha256Hex(`cjr-portal-v1:${portalToken}`);
    const sessExpires = isoPlusMinutes(60);

    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE licence_emails SET verified = 1, updated_at = datetime('now') WHERE licence_id = ? AND email_normalized = ? AND is_active = 1").bind(lic.id, email),
      c.env.DB.prepare("UPDATE licences SET last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").bind(lic.id),
      c.env.DB.prepare(
        `INSERT INTO licence_portal_sessions (id, token_hash, licence_id, email_normalized, expires_at)
         VALUES (?, ?, ?, ?, ?)`
      ).bind(randomToken(12), portalTokenHash, lic.id, email, sessExpires),
      c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, 'portal_activate', ?, ?, 'Akses bahagian muat turun berjaya dibuka', 0)`
      ).bind(randomToken(12), lic.id, email, ip, ua.slice(0, 200))
    ]);

    const [emails, downloads, pendingChanges] = await Promise.all([
      getActiveEmails(c.env.DB, lic.id),
      getEntitledDownloads(c.env.DB, getEffectiveApiBase(c), lic.package_id),
      c.env.DB.prepare("SELECT id, current_email, replacement_email, status, created_at FROM email_change_requests WHERE licence_id = ? ORDER BY created_at DESC LIMIT 5")
        .bind(lic.id)
        .all<any>()
    ]);

    return c.json({
      success: true,
      portal_token: portalToken,
      expires_at: sessExpires,
      licence: {
        id: lic.id,
        key_prefix: lic.key_prefix,
        customer_name: lic.customer_name,
        package_id: lic.package_id,
        package_name: lic.package_name,
        licence_type: lic.licence_type,
        status: lic.status,
        max_emails: lic.max_emails,
        emails: emails.map((e: any) => ({ slot: e.slot, email: e.email_display, verified: e.verified === 1 })),
        can_add_second_email: emails.length < 2
      },
      downloads,
      email_change_requests: pendingChanges.results
    });
  });

  // Step 1: Request OTP for activation (verifies key + authorised email, flags suspicious 3rd email without auto-revoking)
  app.post("/api/v1/activate/request-code", async (c) => {
    const ip = getClientIp(c);
    const ua = c.req.header("User-Agent") || "";
    const rl = await checkRateLimit(c.env.DB, `act-req:${ip}`, 15, 600);
    if (!rl.allowed) {
      return c.json({ error: "RATE_LIMITED", message: "Terlalu banyak percubaan. Sila cuba semula selepas beberapa minit." }, 429);
    }

    const body = await c.req.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    const rawKey = String(body?.activation_key || "").trim();

    if (!isValidEmail(email) || normalizeActivationKey(rawKey).length < 10) {
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 400);
    }

    const keyHash = await hashActivationKey(rawKey);
    const lic = await c.env.DB.prepare("SELECT * FROM licences WHERE key_hash = ?").bind(keyHash).first<any>();

    if (!lic) {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, NULL, ?, 'rejected_invalid', ?, ?, 'Kunci pengaktifan tidak ditemui', 0)`
      )
        .bind(randomToken(12), email, ip, ua.slice(0, 200))
        .run();
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 401);
    }

    if (lic.status === "suspended" || lic.status === "revoked") {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`
      )
        .bind(
          randomToken(12),
          lic.id,
          email,
          lic.status === "suspended" ? "rejected_suspended" : "rejected_revoked",
          ip,
          ua.slice(0, 200),
          `Cubaan pengaktifan pada lesen berstatus ${lic.status}`
        )
        .run();
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 403);
    }

    const activeEmails = await getActiveEmails(c.env.DB, lic.id);
    const matchedEmail = activeEmails.find((e: any) => e.email_normalized === email);

    if (!matchedEmail) {
      // Suspicious 3rd-email detection: record & flag WITHOUT automatically revoking!
      const isThirdAttempt = activeEmails.length >= 2;
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
        ).bind(
          randomToken(12),
          lic.id,
          email,
          isThirdAttempt ? "suspicious_third_email" : "rejected_unauthorised_email",
          ip,
          ua.slice(0, 200),
          isThirdAttempt
            ? `Cubaan emel ke-3 tidak sah (${email}); lesen sudah mempunyai 2 emel berdaftar.`
            : `Cubaan emel tidak berdaftar (${email}) pada lesen ${lic.key_prefix}.`
        ),
        c.env.DB.prepare("UPDATE licences SET suspicious_flag = 1, updated_at = datetime('now') WHERE id = ?").bind(lic.id)
      ]);

      await recordLicenceAudit(c.env.DB, {
        licenceId: lic.id,
        actorType: "system",
        actorName: "security-monitor",
        action: "licence.suspicious_attempt",
        details: `Emel tidak dibenarkan (${email}) cuba mengaktifkan ${lic.key_prefix}. Lesen ditandakan untuk semakan pentadbir (tidak dibatalkan secara automatik).`
      });

      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 403);
    }

    // Generate short-lived 6-digit OTP (10 min expiry, hashed in DB)
    const code = generateOtpCode();
    const codeHash = await hashOtp(lic.id, email, "activate", code);
    const expiresAt = isoPlusMinutes(10);

    await c.env.DB.prepare(
      `INSERT INTO verification_codes (id, licence_id, email_normalized, purpose, code_hash, expires_at)
       VALUES (?, ?, ?, 'activate', ?, ?)`
    )
      .bind(randomToken(12), lic.id, email, codeHash, expiresAt)
      .run();

    const delivery = await sendOtpEmail(c.env, c.req.url, {
      to: email,
      code,
      purpose: "activate",
      customerName: lic.customer_name
    });

    return c.json({
      success: true,
      message: "Kod pengesahan 6 digit telah dihantar ke alamat emel anda. Sila masukkan kod tersebut dalam tempoh 10 minit.",
      expires_in_seconds: 600,
      delivery_provider: delivery.provider,
      ...(delivery.devCode ? { _dev_code: delivery.devCode } : {})
    });
  });

  // Step 2: Verify OTP & create verified customer portal session
  app.post("/api/v1/activate/verify", async (c) => {
    const ip = getClientIp(c);
    const ua = c.req.header("User-Agent") || "";
    const rl = await checkRateLimit(c.env.DB, `act-ver:${ip}`, 20, 600);
    if (!rl.allowed) {
      return c.json({ error: "RATE_LIMITED", message: "Terlalu banyak percubaan pengesahan." }, 429);
    }

    const body = await c.req.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    const rawKey = String(body?.activation_key || "").trim();
    const code = String(body?.code || "").trim();

    if (!isValidEmail(email) || !code || normalizeActivationKey(rawKey).length < 10) {
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 400);
    }

    const keyHash = await hashActivationKey(rawKey);
    const lic = await c.env.DB.prepare(
      `SELECT l.*, p.name AS package_name, p.licence_type, p.max_emails
       FROM licences l
       JOIN licence_packages p ON p.id = l.package_id
       WHERE l.key_hash = ?`
    )
      .bind(keyHash)
      .first<any>();

    if (!lic || lic.status !== "active") {
      return c.json({ error: "AUTH_FAILED", message: GENERIC_AUTH_ERROR }, 401);
    }

    const otpRow = await c.env.DB.prepare(
      `SELECT * FROM verification_codes
       WHERE licence_id = ? AND email_normalized = ? AND purpose = 'activate' AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
      .bind(lic.id, email)
      .first<any>();

    if (!otpRow || isExpired(otpRow.expires_at) || otpRow.attempts >= otpRow.max_attempts) {
      return c.json({ error: "INVALID_CODE", message: "Kod pengesahan tidak sah atau telah tamat tempoh." }, 401);
    }

    const expectedHash = await hashOtp(lic.id, email, "activate", code);
    if (!timingSafeEqual(expectedHash, otpRow.code_hash)) {
      await c.env.DB.prepare("UPDATE verification_codes SET attempts = attempts + 1 WHERE id = ?")
        .bind(otpRow.id)
        .run();
      return c.json({ error: "INVALID_CODE", message: "Kod pengesahan tidak tepat." }, 401);
    }

    const portalToken = randomToken(32);
    const portalTokenHash = await sha256Hex(`cjr-portal-v1:${portalToken}`);
    const sessExpires = isoPlusMinutes(60);

    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE verification_codes SET consumed_at = datetime('now') WHERE id = ?").bind(otpRow.id),
      c.env.DB.prepare("UPDATE licence_emails SET verified = 1, updated_at = datetime('now') WHERE licence_id = ? AND email_normalized = ? AND is_active = 1").bind(lic.id, email),
      c.env.DB.prepare("UPDATE licences SET last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").bind(lic.id),
      c.env.DB.prepare(
        `INSERT INTO licence_portal_sessions (id, token_hash, licence_id, email_normalized, expires_at)
         VALUES (?, ?, ?, ?, ?)`
      ).bind(randomToken(12), portalTokenHash, lic.id, email, sessExpires),
      c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, 'portal_activate', ?, ?, 'Pengesahan portal pelanggan berjaya', 0)`
      ).bind(randomToken(12), lic.id, email, ip, ua.slice(0, 200))
    ]);

    const [emails, downloads, pendingChanges] = await Promise.all([
      getActiveEmails(c.env.DB, lic.id),
      getEntitledDownloads(c.env.DB, getEffectiveApiBase(c), lic.package_id),
      c.env.DB.prepare("SELECT id, current_email, replacement_email, status, created_at FROM email_change_requests WHERE licence_id = ? ORDER BY created_at DESC LIMIT 5")
        .bind(lic.id)
        .all<any>()
    ]);

    return c.json({
      success: true,
      portal_token: portalToken,
      expires_at: sessExpires,
      licence: {
        id: lic.id,
        key_prefix: lic.key_prefix,
        customer_name: lic.customer_name,
        package_id: lic.package_id,
        package_name: lic.package_name,
        licence_type: lic.licence_type,
        status: lic.status,
        max_emails: lic.max_emails,
        emails: emails.map((e: any) => ({ slot: e.slot, email: e.email_display, verified: e.verified === 1 })),
        can_add_second_email: emails.length < 2
      },
      downloads,
      email_change_requests: pendingChanges.results
    });
  });

  // GET /api/v1/activate/session — Refresh authenticated portal state
  app.get("/api/v1/activate/session", async (c) => {
    const sess = await resolvePortalSession(c);
    if (!sess || sess.licence_status !== "active") {
      return c.json({ error: "SESSION_EXPIRED", message: "Sesi pengaktifan telah tamat. Sila sahkan semula." }, 401);
    }

    const [emails, downloads, pendingChanges] = await Promise.all([
      getActiveEmails(c.env.DB, sess.licence_id),
      getEntitledDownloads(c.env.DB, getEffectiveApiBase(c), sess.package_id),
      c.env.DB.prepare("SELECT id, current_email, replacement_email, status, created_at FROM email_change_requests WHERE licence_id = ? ORDER BY created_at DESC LIMIT 5")
        .bind(sess.licence_id)
        .all<any>()
    ]);

    return c.json({
      licence: {
        id: sess.licence_id,
        key_prefix: sess.key_prefix,
        customer_name: sess.customer_name,
        package_id: sess.package_id,
        package_name: sess.package_name,
        licence_type: sess.licence_type,
        status: sess.licence_status,
        max_emails: sess.max_emails,
        emails: emails.map((e: any) => ({ slot: e.slot, email: e.email_display, verified: e.verified === 1 })),
        can_add_second_email: emails.length < 2
      },
      downloads,
      email_change_requests: pendingChanges.results
    });
  });

  // POST /api/v1/activate/download-link — Server-side entitlement check + time-limited download URL (15 min)
  app.post("/api/v1/activate/download-link", async (c) => {
    const sess = await resolvePortalSession(c);
    if (!sess || sess.licence_status !== "active") {
      return c.json({ error: "UNAUTHORIZED", message: "Sila sahkan lesen anda terlebih dahulu." }, 401);
    }

    const body = await c.req.json().catch(() => null);
    const productId = String(body?.product_id || "").trim();
    const releaseId = String(body?.release_id || "").trim();
    const artefactId = body?.artefact_id ? String(body.artefact_id).trim() : "";

    if (!productId || !releaseId) {
      return c.json({ error: "VALIDATION_ERROR", message: "product_id dan release_id diperlukan." }, 400);
    }

    // Strict server-side package entitlement check (STiM-only CANNOT download STiM Helper!)
    const entitled = await c.env.DB.prepare(
      "SELECT 1 AS ok FROM licence_package_products WHERE package_id = ? AND product_id = ?"
    )
      .bind(sess.package_id, productId)
      .first();

    if (!entitled) {
      await c.env.DB.prepare(
        `INSERT INTO protected_download_events (id, licence_id, product_id, release_id, artefact_id, email_normalized, status)
         VALUES (?, ?, ?, ?, ?, ?, 'denied')`
      )
        .bind(randomToken(12), sess.licence_id, productId, releaseId, artefactId || null, sess.email_normalized)
        .run();
      return c.json(
        {
          error: "ENTITLEMENT_DENIED",
          message: "Pakej lesen anda tidak merangkumi produk ini. Hubungi pentadbir untuk menaik taraf ke pakej STiM + STiM Helper."
        },
        403
      );
    }

    const dlToken = randomToken(28);
    const dlTokenHash = await sha256Hex(`cjr-dl-tok-v1:${dlToken}`);
    const expiresAt = isoPlusMinutes(15);

    await c.env.DB.prepare(
      `INSERT INTO licence_download_tokens (id, token_hash, licence_id, product_id, email_normalized, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(randomToken(12), dlTokenHash, sess.licence_id, productId, sess.email_normalized, expiresAt)
      .run();

    const apiBase = getEffectiveApiBase(c);
    const qs = new URLSearchParams({ licence_dl_token: dlToken });
    if (artefactId) qs.set("artefact_id", artefactId);

    return c.json({
      success: true,
      download_url: `${apiBase}/api/v1/downloads/${encodeURIComponent(productId)}/${encodeURIComponent(releaseId)}?${qs.toString()}`,
      expires_at: expiresAt
    });
  });

  // =========================================================================
  // 3. PHASE 4 — SECOND EMAIL REGISTRATION (Max 2 emails, OTP verified)
  // =========================================================================
  app.post("/api/v1/activate/second-email/request", async (c) => {
    const sess = await resolvePortalSession(c);
    if (!sess || sess.licence_status !== "active") {
      return c.json({ error: "UNAUTHORIZED", message: "Sila sahkan lesen anda terlebih dahulu." }, 401);
    }

    const body = await c.req.json().catch(() => null);
    const secondEmail = normalizeEmail(body?.second_email);
    if (!isValidEmail(secondEmail)) {
      return c.json({ error: "INVALID_EMAIL", message: "Alamat emel kedua tidak sah." }, 400);
    }

    const activeEmails = await getActiveEmails(c.env.DB, sess.licence_id);
    if (activeEmails.length >= 2) {
      return c.json(
        { error: "MAX_EMAILS_REACHED", message: "Lesen ini sudah mempunyai 2 alamat emel dibenarkan (had maksimum)." },
        409
      );
    }
    if (activeEmails.some((e: any) => e.email_normalized === secondEmail)) {
      return c.json({ error: "DUPLICATE_EMAIL", message: "Alamat emel ini sudah pun berdaftar pada lesen anda." }, 409);
    }

    const code = generateOtpCode();
    const codeHash = await hashOtp(sess.licence_id, secondEmail, "add_email_2", code);
    const expiresAt = isoPlusMinutes(10);

    await c.env.DB.prepare(
      `INSERT INTO verification_codes (id, licence_id, email_normalized, purpose, code_hash, expires_at)
       VALUES (?, ?, ?, 'add_email_2', ?, ?)`
    )
      .bind(randomToken(12), sess.licence_id, secondEmail, codeHash, expiresAt)
      .run();

    const delivery = await sendOtpEmail(c.env, c.req.url, {
      to: secondEmail,
      code,
      purpose: "add_email_2",
      customerName: sess.customer_name
    });

    return c.json({
      success: true,
      message: "Kod pengesahan telah dihantar ke alamat emel kedua anda.",
      ...(delivery.devCode ? { _dev_code: delivery.devCode } : {})
    });
  });

  app.post("/api/v1/activate/second-email/verify", async (c) => {
    const sess = await resolvePortalSession(c);
    if (!sess || sess.licence_status !== "active") {
      return c.json({ error: "UNAUTHORIZED" }, 401);
    }

    const body = await c.req.json().catch(() => null);
    const secondEmail = normalizeEmail(body?.second_email);
    const code = String(body?.code || "").trim();

    const activeEmails = await getActiveEmails(c.env.DB, sess.licence_id);
    if (activeEmails.length >= 2) {
      return c.json({ error: "MAX_EMAILS_REACHED", message: "Had maksimum 2 alamat emel telah dicapai." }, 409);
    }

    const otpRow = await c.env.DB.prepare(
      `SELECT * FROM verification_codes
       WHERE licence_id = ? AND email_normalized = ? AND purpose = 'add_email_2' AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
      .bind(sess.licence_id, secondEmail)
      .first<any>();

    if (!otpRow || isExpired(otpRow.expires_at) || otpRow.attempts >= otpRow.max_attempts) {
      return c.json({ error: "INVALID_CODE", message: "Kod pengesahan tidak sah atau telah tamat tempoh." }, 401);
    }

    const expectedHash = await hashOtp(sess.licence_id, secondEmail, "add_email_2", code);
    if (!timingSafeEqual(expectedHash, otpRow.code_hash)) {
      await c.env.DB.prepare("UPDATE verification_codes SET attempts = attempts + 1 WHERE id = ?").bind(otpRow.id).run();
      return c.json({ error: "INVALID_CODE", message: "Kod pengesahan tidak tepat." }, 401);
    }

    const usedSlots = new Set(activeEmails.map((e: any) => Number(e.slot)));
    const nextSlot = usedSlots.has(2) ? 1 : 2;

    try {
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE verification_codes SET consumed_at = datetime('now') WHERE id = ?").bind(otpRow.id),
        c.env.DB.prepare(
          `INSERT INTO licence_emails (id, licence_id, email_normalized, email_display, slot, is_active, verified, added_by)
           VALUES (?, ?, ?, ?, ?, 1, 1, 'customer_portal')`
        ).bind(randomToken(10), sess.licence_id, secondEmail, secondEmail, nextSlot),
        c.env.DB.prepare("UPDATE licences SET last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").bind(sess.licence_id)
      ]);
    } catch {
      return c.json({ error: "MAX_EMAILS_REACHED", message: "Tidak dapat mendaftar emel kedua kerana slot sudah penuh." }, 409);
    }

    await recordLicenceAudit(c.env.DB, {
      licenceId: sess.licence_id,
      actorType: "customer",
      actorName: sess.email_normalized,
      action: "licence.second_email.registered",
      details: `Emel kedua (${secondEmail}) didaftarkan & disahkan melalui portal pelanggan.`
    });

    return c.json({ success: true, second_email: secondEmail, slot: nextSlot });
  });

  // =========================================================================
  // 4. PHASE 5 — EMAIL CHANGE REQUESTS (OTP verified -> Admin approval)
  // =========================================================================
  app.post("/api/v1/activate/email-change/request", async (c) => {
    const sess = await resolvePortalSession(c);
    if (!sess || sess.licence_status !== "active") {
      return c.json({ error: "UNAUTHORIZED" }, 401);
    }

    const body = await c.req.json().catch(() => null);
    const currentEmail = normalizeEmail(body?.current_email || sess.email_normalized);
    const replacementEmail = normalizeEmail(body?.replacement_email);
    const reason = String(body?.reason || "").trim().slice(0, 400);

    if (!isValidEmail(replacementEmail) || reason.length < 5) {
      return c.json({ error: "VALIDATION_ERROR", message: "Emel gantian yang sah dan sebab pertukaran (>=5 aksara) diperlukan." }, 400);
    }

    const activeEmails = await getActiveEmails(c.env.DB, sess.licence_id);
    if (!activeEmails.some((e: any) => e.email_normalized === currentEmail)) {
      return c.json({ error: "INVALID_CURRENT_EMAIL", message: "Emel semasa tidak ditemui pada lesen ini." }, 400);
    }
    if (activeEmails.some((e: any) => e.email_normalized === replacementEmail)) {
      return c.json({ error: "DUPLICATE_EMAIL", message: "Emel gantian sudah pun aktif pada lesen ini." }, 409);
    }

    const code = generateOtpCode();
    const codeHash = await hashOtp(sess.licence_id, replacementEmail, "change_email", code);
    const expiresAt = isoPlusMinutes(10);

    await c.env.DB.prepare(
      `INSERT INTO verification_codes (id, licence_id, email_normalized, purpose, code_hash, meta_json, expires_at)
       VALUES (?, ?, ?, 'change_email', ?, ?, ?)`
    )
      .bind(
        randomToken(12),
        sess.licence_id,
        replacementEmail,
        codeHash,
        JSON.stringify({ current_email: currentEmail, reason }),
        expiresAt
      )
      .run();

    const delivery = await sendOtpEmail(c.env, c.req.url, {
      to: replacementEmail,
      code,
      purpose: "change_email",
      customerName: sess.customer_name
    });

    return c.json({
      success: true,
      message: "Kod pengesahan telah dihantar ke emel gantian baharu anda. Sahkan kod untuk menghantar permintaan kepada pentadbir.",
      ...(delivery.devCode ? { _dev_code: delivery.devCode } : {})
    });
  });

  app.post("/api/v1/activate/email-change/verify", async (c) => {
    const sess = await resolvePortalSession(c);
    if (!sess || sess.licence_status !== "active") {
      return c.json({ error: "UNAUTHORIZED" }, 401);
    }

    const body = await c.req.json().catch(() => null);
    const replacementEmail = normalizeEmail(body?.replacement_email);
    const code = String(body?.code || "").trim();

    const otpRow = await c.env.DB.prepare(
      `SELECT * FROM verification_codes
       WHERE licence_id = ? AND email_normalized = ? AND purpose = 'change_email' AND consumed_at IS NULL
       ORDER BY created_at DESC LIMIT 1`
    )
      .bind(sess.licence_id, replacementEmail)
      .first<any>();

    if (!otpRow || isExpired(otpRow.expires_at) || otpRow.attempts >= otpRow.max_attempts) {
      return c.json({ error: "INVALID_CODE", message: "Kod pengesahan tidak sah atau telah tamat tempoh." }, 401);
    }

    const expectedHash = await hashOtp(sess.licence_id, replacementEmail, "change_email", code);
    if (!timingSafeEqual(expectedHash, otpRow.code_hash)) {
      await c.env.DB.prepare("UPDATE verification_codes SET attempts = attempts + 1 WHERE id = ?").bind(otpRow.id).run();
      return c.json({ error: "INVALID_CODE", message: "Kod pengesahan tidak tepat." }, 401);
    }

    let meta: any = {};
    try {
      meta = JSON.parse(otpRow.meta_json || "{}");
    } catch {
      meta = {};
    }

    const reqId = `ecr-${randomToken(8)}`;
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE verification_codes SET consumed_at = datetime('now') WHERE id = ?").bind(otpRow.id),
      c.env.DB.prepare(
        `INSERT INTO email_change_requests (id, licence_id, current_email, replacement_email, reason, replacement_verified, status)
         VALUES (?, ?, ?, ?, ?, 1, 'pending')`
      ).bind(reqId, sess.licence_id, meta.current_email || sess.email_normalized, replacementEmail, meta.reason || "")
    ]);

    await recordLicenceAudit(c.env.DB, {
      licenceId: sess.licence_id,
      actorType: "customer",
      actorName: sess.email_normalized,
      action: "licence.email_change.requested",
      details: `Permintaan tukar emel ${meta.current_email || sess.email_normalized} → ${replacementEmail} dihantar untuk kelulusan pentadbir.`
    });

    return c.json({
      success: true,
      request_id: reqId,
      status: "pending",
      message: "Permintaan pertukaran emel anda telah dihantar untuk semakan pentadbir. Emel lama kekal aktif sehingga diluluskan."
    });
  });

  // =========================================================================
  // 5. PHASE 7 — DESKTOP OFFLINE LICENSING API (Ed25519 Signed Document)
  // =========================================================================
  app.get("/api/v1/licence/public-key", async (c) => {
    const keys = await getSigningKeys(c.env);
    c.header("Cache-Control", "public, max-age=3600");
    return c.json({
      algorithm: "Ed25519",
      public_key_pem: keys.publicKeyPem,
      public_key_b64: keys.publicKeyB64,
      ephemeral_dev_key: keys.ephemeral
    });
  });

  app.post("/api/v1/licence/activate-device", async (c) => {
    const ip = getClientIp(c);
    const ua = c.req.header("User-Agent") || "";
    const rl = await checkRateLimit(c.env.DB, `dev-act:${ip}`, 20, 600);
    if (!rl.allowed) {
      return c.json({ error: "RATE_LIMITED", message: "Terlalu banyak percubaan pengaktifan peranti." }, 429);
    }

    const body = await c.req.json().catch(() => null);
    const email = normalizeEmail(body?.email);
    const rawKey = String(body?.activation_key || "").trim();
    const productId = String(body?.product_id || "stim").trim();

    if (!isValidEmail(email) || normalizeActivationKey(rawKey).length < 10) {
      return c.json({ error: "ACTIVATION_FAILED", message: GENERIC_AUTH_ERROR }, 400);
    }

    const keyHash = await hashActivationKey(rawKey);
    const lic = await c.env.DB.prepare(
      `SELECT l.*, p.name AS package_name, p.licence_type
       FROM licences l
       JOIN licence_packages p ON p.id = l.package_id
       WHERE l.key_hash = ?`
    )
      .bind(keyHash)
      .first<any>();

    if (!lic) {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, product_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, NULL, ?, ?, 'rejected_invalid', ?, ?, 'Kunci pengaktifan peranti tidak sah', 0)`
      )
        .bind(randomToken(12), productId, email, ip, ua.slice(0, 200))
        .run();
      return c.json({ error: "ACTIVATION_FAILED", message: GENERIC_AUTH_ERROR }, 401);
    }

    if (lic.status !== "active") {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, product_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
        .bind(
          randomToken(12),
          lic.id,
          productId,
          email,
          lic.status === "suspended" ? "rejected_suspended" : "rejected_revoked",
          ip,
          ua.slice(0, 200),
          `Pengaktifan peranti ditolak kerana status lesen: ${lic.status}`
        )
        .run();
      return c.json({ error: "ACTIVATION_FAILED", message: GENERIC_AUTH_ERROR }, 403);
    }

    const activeEmails = await getActiveEmails(c.env.DB, lic.id);
    if (!activeEmails.some((e: any) => e.email_normalized === email)) {
      const isThird = activeEmails.length >= 2;
      await c.env.DB.batch([
        c.env.DB.prepare(
          `INSERT INTO activation_events (id, licence_id, product_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
        ).bind(
          randomToken(12),
          lic.id,
          productId,
          email,
          isThird ? "suspicious_third_email" : "rejected_unauthorised_email",
          ip,
          ua.slice(0, 200),
          `Cubaan pengaktifan peranti (${productId}) oleh emel tidak dibenarkan: ${email}`
        ),
        c.env.DB.prepare("UPDATE licences SET suspicious_flag = 1, updated_at = datetime('now') WHERE id = ?").bind(lic.id)
      ]);
      return c.json({ error: "ACTIVATION_FAILED", message: GENERIC_AUTH_ERROR }, 403);
    }

    // Verify package entitlement for the requested desktop product
    const entitledProducts = await getPackageProducts(c.env.DB, lic.package_id);
    if (!entitledProducts.includes(productId)) {
      await c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, product_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, ?, 'rejected_entitlement', ?, ?, ?, 0)`
      )
        .bind(randomToken(12), lic.id, productId, email, ip, ua.slice(0, 200), `Pakej ${lic.package_id} tidak merangkumi ${productId}`)
        .run();
      return c.json(
        {
          error: "ENTITLEMENT_DENIED",
          message: `Pakej lesen anda (${lic.package_name}) tidak merangkumi akses kepada ${productId}.`
        },
        403
      );
    }

    const payload = {
      licence_id: lic.id,
      product_id: productId,
      package_id: lic.package_id,
      package_name: lic.package_name,
      authorised_email: email,
      authorised_emails: activeEmails.map((e: any) => e.email_normalized),
      customer_name: lic.customer_name || "",
      licence_type: "lifetime",
      issued_at: new Date().toISOString(),
      lifetime: true,
      schema_version: 1
    };

    const signed = await signLicencePayload(c.env, payload);

    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE licences SET last_activity_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").bind(lic.id),
      c.env.DB.prepare(
        `INSERT INTO activation_events (id, licence_id, product_id, email_normalized, event_type, ip_address, user_agent, details, is_suspicious)
         VALUES (?, ?, ?, ?, 'device_activate', ?, ?, ?, 0)`
      ).bind(randomToken(12), lic.id, productId, email, ip, ua.slice(0, 200), `Fail lesen luar talian Ed25519 dikeluarkan untuk ${productId}`)
    ]);

    return c.json({
      success: true,
      offline_licence: {
        licence: signed.licence,
        algorithm: signed.algorithm,
        signature: signed.signature
      },
      public_key_pem: signed.public_key_pem
    });
  });
}
