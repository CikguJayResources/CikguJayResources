import { Hono } from "hono";
import { cors } from "hono/cors";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import {
  parseSemVer,
  compareSemVer,
  isUpdateAvailable,
  meetsMinVersion
} from "./semver";
import {
  randomToken,
  sha256Hex,
  timingSafeEqual,
  hashPassword,
  verifyPassword,
  sanitizeFilename,
  buildImmutableStorageKey,
  checkRateLimit
} from "./security";

export interface Env {
  DB: D1Database;
  STORAGE: R2Bucket;
  ALLOWED_ORIGIN: string;
  PUBLIC_API_BASE: string;
  MAX_UPLOAD_BYTES: string;
  SESSION_SECRET?: string;
  ADMIN_BOOTSTRAP_SECRET?: string;
}

interface AdminSessionContext {
  adminId: string;
  username: string;
  email: string;
  role: "super_admin" | "release_manager" | "viewer";
  csrfToken: string;
  sessionId: string;
}

type Variables = {
  admin?: AdminSessionContext;
};

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// ---------------------------------------------------------------------------
// CORS & Security Headers
// ---------------------------------------------------------------------------
app.use("*", async (c, next) => {
  const allowedOrigin = c.env.ALLOWED_ORIGIN || "https://cikgujayresources.my";
  const corsMiddleware = cors({
    origin: (origin) => {
      if (!origin) return allowedOrigin;
      if (
        origin === allowedOrigin ||
        origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:")
      ) {
        return origin;
      }
      return allowedOrigin;
    },
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-CSRF-Token", "Authorization"],
    credentials: true,
    maxAge: 86400
  });
  return corsMiddleware(c, next);
});

app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function getClientIp(c: any): string {
  return (
    c.req.header("CF-Connecting-IP") ||
    c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

async function logActivity(
  db: D1Database,
  params: {
    adminId?: string | null;
    adminUsername?: string;
    action: string;
    targetType?: string;
    targetId?: string | null;
    details?: string;
    result: "success" | "failure" | "blocked";
  }
) {
  await db
    .prepare(
      `INSERT INTO activity_logs (id, admin_id, admin_username, action, target_type, target_id, details, result)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      randomToken(12),
      params.adminId ?? null,
      params.adminUsername ?? "system",
      params.action,
      params.targetType ?? "system",
      params.targetId ?? null,
      params.details ?? "",
      params.result
    )
    .run();
}

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function getSetting(db: D1Database, key: string, fallback: string): Promise<string> {
  const row = await db
    .prepare("SELECT value FROM update_settings WHERE key = ?")
    .bind(key)
    .first<{ value: string }>();
  return row ? row.value : fallback;
}

// ---------------------------------------------------------------------------
// Admin Authentication Middleware
// ---------------------------------------------------------------------------
async function requireAdmin(c: any, next: () => Promise<void>) {
  const cookieToken = getCookie(c, "cjr_admin_session");
  if (!cookieToken) {
    return c.json({ error: "UNAUTHORIZED", message: "Sila log masuk sebagai pentadbir." }, 401);
  }

  const tokenHash = await sha256Hex(cookieToken);
  const row = await c.env.DB.prepare(
    `SELECT s.id AS session_id, s.csrf_token, s.expires_at,
            u.id AS admin_id, u.username, u.email, u.role, u.is_active
     FROM admin_sessions s
     JOIN admin_users u ON u.id = s.admin_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first<any>();

  if (!row || row.is_active !== 1 || new Date(row.expires_at) <= new Date()) {
    deleteCookie(c, "cjr_admin_session", { path: "/" });
    return c.json({ error: "SESSION_EXPIRED", message: "Sesi telah tamat. Sila log masuk semula." }, 401);
  }

  // CSRF validation on mutating requests
  const method = c.req.method.toUpperCase();
  if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    const csrfHeader = c.req.header("X-CSRF-Token") || "";
    if (!csrfHeader || !timingSafeEqual(csrfHeader, row.csrf_token)) {
      return c.json({ error: "CSRF_INVALID", message: "Token keselamatan CSRF tidak sah." }, 403);
    }
  }

  c.set("admin", {
    adminId: row.admin_id,
    username: row.username,
    email: row.email,
    role: row.role,
    csrfToken: row.csrf_token,
    sessionId: row.session_id
  });

  await next();
}

function requireWriteRole(c: any): Response | null {
  const admin = c.get("admin") as AdminSessionContext | undefined;
  if (!admin || admin.role === "viewer") {
    return c.json({ error: "FORBIDDEN", message: "Akaun anda hanya mempunyai akses paparan." }, 403);
  }
  return null;
}

// ===========================================================================
// 1. PUBLIC HEALTH & UPDATE API (/api/v1/...)
// ===========================================================================
app.get("/api/v1/health", (c) => {
  return c.json({
    status: "ok",
    service: "CikguJayResources Software Update Centre",
    phase: 1,
    timestamp: new Date().toISOString()
  });
});

// Public Product Metadata
app.get("/api/v1/products/:productId", async (c) => {
  const productId = c.req.param("productId");
  const product = await c.env.DB.prepare(
    "SELECT id, name, slug, logo_url, description_ms, description_en, supported_os, channels, status FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND" }, 404);
  }

  return c.json({
    ...product,
    supported_os: parseJsonArray(product.supported_os),
    channels: parseJsonArray(product.channels)
  });
});

// Helper to format public release payload
function formatPublicRelease(row: any, apiBase: string) {
  const base = apiBase.replace(/\/$/, "");
  const hasArtefact = Boolean(row.artefact_id);
  return {
    id: row.id,
    product: row.product_id,
    version: row.version,
    release_title: row.title,
    release_channel: row.channel,
    platform: row.os,
    architecture: row.arch,
    classification: row.classification,
    release_date: row.release_date,
    published_at: row.published_at,
    mandatory: row.mandatory === 1,
    is_recommended: row.is_recommended === 1,
    minimum_compatible_version: row.min_compatible_version,
    withdrawn: row.status === "withdrawn",
    advisory_message: row.advisory_message || null,
    download_url: hasArtefact
      ? `${base}/api/v1/downloads/${encodeURIComponent(row.product_id)}/${encodeURIComponent(row.id)}`
      : null,
    filename: row.filename || null,
    file_size: row.file_size ?? 0,
    sha256: row.sha256 || null,
    signature: row.signature_value || null,
    signature_status: row.signature_status || "pending",
    signature_format: row.signature_format || "pending",
    changelog: {
      summary_ms: row.summary_ms || "",
      summary_en: row.summary_en || "",
      new_features: parseJsonArray(row.new_features),
      improvements: parseJsonArray(row.improvements),
      bug_fixes: parseJsonArray(row.bug_fixes),
      security_updates: parseJsonArray(row.security_updates),
      known_issues: parseJsonArray(row.known_issues),
      compatibility_notes: row.compatibility_notes || ""
    }
  };
}

// GET /api/v1/updates/:productId/latest
app.get("/api/v1/updates/:productId/latest", async (c) => {
  const productId = c.req.param("productId");
  const os = (c.req.query("platform") || c.req.query("os") || "windows").toLowerCase();
  const arch = (c.req.query("arch") || "x64").toLowerCase();
  const channel = (c.req.query("channel") || "stable").toLowerCase();

  const row = await c.env.DB.prepare(
    `SELECT r.*, a.id AS artefact_id, a.filename, a.file_size, a.sha256,
            a.signature_status, a.signature_format, a.signature_value,
            ch.summary_ms, ch.summary_en, ch.new_features, ch.improvements,
            ch.bug_fixes, ch.security_updates, ch.known_issues, ch.compatibility_notes
     FROM releases r
     LEFT JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
     LEFT JOIN changelogs ch ON ch.release_id = r.id
     WHERE r.product_id = ? AND r.status = 'published' AND r.os = ? AND r.arch = ? AND r.channel = ?
     ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
     LIMIT 1`
  )
    .bind(productId, os, arch, channel)
    .first<any>();

  if (!row) {
    return c.json({ product: productId, release: null, available: false }, 200);
  }

  c.header("Cache-Control", "public, max-age=60");
  return c.json({
    product: productId,
    available: true,
    release: formatPublicRelease(row, c.env.PUBLIC_API_BASE || "")
  });
});

// GET /api/v1/updates/:productId/releases
app.get("/api/v1/updates/:productId/releases", async (c) => {
  const productId = c.req.param("productId");
  const channel = c.req.query("channel")?.toLowerCase();
  const os = (c.req.query("platform") || c.req.query("os"))?.toLowerCase();

  let sql = `
    SELECT r.*, a.id AS artefact_id, a.filename, a.file_size, a.sha256,
           a.signature_status, a.signature_format, a.signature_value,
           ch.summary_ms, ch.summary_en, ch.new_features, ch.improvements,
           ch.bug_fixes, ch.security_updates, ch.known_issues, ch.compatibility_notes
    FROM releases r
    LEFT JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
    LEFT JOIN changelogs ch ON ch.release_id = r.id
    WHERE r.product_id = ? AND r.status IN ('published', 'archived')
  `;
  const binds: any[] = [productId];

  if (channel) {
    sql += " AND r.channel = ?";
    binds.push(channel);
  }
  if (os) {
    sql += " AND r.os = ?";
    binds.push(os);
  }

  sql += " ORDER BY r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC";

  const { results } = await c.env.DB.prepare(sql).bind(...binds).all<any>();
  const apiBase = c.env.PUBLIC_API_BASE || "";

  c.header("Cache-Control", "public, max-age=60");
  return c.json({
    product: productId,
    total: results.length,
    releases: results.map((r) => formatPublicRelease(r, apiBase))
  });
});

// GET /api/v1/updates/:productId/releases/:version
app.get("/api/v1/updates/:productId/releases/:version", async (c) => {
  const productId = c.req.param("productId");
  const version = c.req.param("version");
  const os = (c.req.query("platform") || c.req.query("os") || "windows").toLowerCase();
  const arch = (c.req.query("arch") || "x64").toLowerCase();

  const row = await c.env.DB.prepare(
    `SELECT r.*, a.id AS artefact_id, a.filename, a.file_size, a.sha256,
            a.signature_status, a.signature_format, a.signature_value,
            ch.summary_ms, ch.summary_en, ch.new_features, ch.improvements,
            ch.bug_fixes, ch.security_updates, ch.known_issues, ch.compatibility_notes
     FROM releases r
     LEFT JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
     LEFT JOIN changelogs ch ON ch.release_id = r.id
     WHERE r.product_id = ? AND r.version = ? AND r.os = ? AND r.arch = ? AND r.status IN ('published', 'archived')
     LIMIT 1`
  )
    .bind(productId, version, os, arch)
    .first<any>();

  if (!row) {
    return c.json({ error: "RELEASE_NOT_FOUND" }, 404);
  }

  c.header("Cache-Control", "public, max-age=60");
  return c.json(formatPublicRelease(row, c.env.PUBLIC_API_BASE || ""));
});

// GET /api/v1/updates/:productId/check
app.get("/api/v1/updates/:productId/check", async (c) => {
  const ip = getClientIp(c);
  const limit = Number(await getSetting(c.env.DB, "api_rate_limit_per_minute", "120"));
  const rl = await checkRateLimit(c.env.DB, `check:${ip}`, limit, 60);
  if (!rl.allowed) {
    return c.json({ error: "RATE_LIMITED", message: "Too many update checks." }, 429);
  }

  const productId = c.req.param("productId");
  const currentVersion = c.req.query("version") || "0.0.0";
  const os = (c.req.query("platform") || c.req.query("os") || "windows").toLowerCase();
  const arch = (c.req.query("arch") || "x64").toLowerCase();
  const channel = (c.req.query("channel") || "stable").toLowerCase();

  if (!parseSemVer(currentVersion)) {
    return c.json({ error: "INVALID_VERSION", message: "Invalid semantic version parameter." }, 400);
  }

  const row = await c.env.DB.prepare(
    `SELECT r.*, a.id AS artefact_id, a.filename, a.file_size, a.sha256,
            a.signature_status, a.signature_format, a.signature_value,
            ch.summary_ms, ch.summary_en, ch.new_features, ch.improvements,
            ch.bug_fixes, ch.security_updates, ch.known_issues, ch.compatibility_notes
     FROM releases r
     LEFT JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
     LEFT JOIN changelogs ch ON ch.release_id = r.id
     WHERE r.product_id = ? AND r.status = 'published' AND r.os = ? AND r.arch = ? AND r.channel = ?
     ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
     LIMIT 1`
  )
    .bind(productId, os, arch, channel)
    .first<any>();

  if (!row) {
    return c.json({
      product: productId,
      current_version: currentVersion,
      latest_version: null,
      update_available: false,
      release_channel: channel,
      platform: os,
      architecture: arch,
      withdrawn: false
    });
  }

  const compatible = meetsMinVersion(currentVersion, row.min_compatible_version);
  const updateAvailable = compatible && isUpdateAvailable(currentVersion, row.version);
  const formatted = formatPublicRelease(row, c.env.PUBLIC_API_BASE || "");

  c.header("Cache-Control", "public, max-age=60");
  return c.json({
    product: productId,
    current_version: currentVersion,
    latest_version: row.version,
    update_available: updateAvailable,
    compatible,
    release_channel: row.channel,
    platform: row.os,
    architecture: row.arch,
    release_title: row.title,
    download_url: formatted.download_url,
    file_size: formatted.file_size,
    sha256: formatted.sha256,
    signature: formatted.signature,
    signature_status: formatted.signature_status,
    release_date: row.release_date,
    mandatory: formatted.mandatory,
    minimum_compatible_version: row.min_compatible_version,
    withdrawn: false,
    changelog: [
      ...formatted.changelog.new_features,
      ...formatted.changelog.improvements,
      ...formatted.changelog.bug_fixes,
      ...formatted.changelog.security_updates
    ]
  });
});

// GET /api/v1/downloads/:productId/:releaseId — Streams package from R2 & logs privacy-safe event
app.get("/api/v1/downloads/:productId/:releaseId", async (c) => {
  const productId = c.req.param("productId");
  const releaseId = c.req.param("releaseId");

  const row = await c.env.DB.prepare(
    `SELECT r.id, r.product_id, r.version, r.channel, r.os, r.arch, r.status,
            a.id AS artefact_id, a.storage_key, a.filename, a.file_size, a.sha256, a.content_type
     FROM releases r
     JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
     WHERE r.id = ? AND r.product_id = ?
     LIMIT 1`
  )
    .bind(releaseId, productId)
    .first<any>();

  if (!row || (row.status !== "published" && row.status !== "archived")) {
    return c.json(
      { error: "DOWNLOAD_UNAVAILABLE", message: "Versi ini tidak tersedia untuk muat turun." },
      404
    );
  }

  const obj = await c.env.STORAGE.get(row.storage_key);
  if (!obj) {
    await c.env.DB.prepare(
      `INSERT INTO download_events (id, product_id, release_id, artefact_id, version, channel, os, arch, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'failed')`
    )
      .bind(randomToken(12), row.product_id, row.id, row.artefact_id, row.version, row.channel, row.os, row.arch)
      .run();
    return c.json({ error: "FILE_MISSING", message: "Fail pakej tidak ditemui di storan." }, 404);
  }

  // Record initiated download (privacy-safe: no IP, no school name, no PII)
  await c.env.DB.prepare(
    `INSERT INTO download_events (id, product_id, release_id, artefact_id, version, channel, os, arch, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')`
  )
    .bind(randomToken(12), row.product_id, row.id, row.artefact_id, row.version, row.channel, row.os, row.arch)
    .run();

  const headers = new Headers();
  headers.set("Content-Type", row.content_type || "application/octet-stream");
  headers.set("Content-Disposition", `attachment; filename="${row.filename}"`);
  headers.set("Content-Length", String(obj.size));
  headers.set("ETag", obj.httpEtag);
  headers.set("X-Package-SHA256", row.sha256);

  return new Response(obj.body, { status: 200, headers });
});

// ===========================================================================
// 2. ADMIN AUTHENTICATION (/api/v1/admin/auth/...)
// ===========================================================================

// One-time first administrator setup (requires ADMIN_BOOTSTRAP_SECRET env var, disabled once an admin exists)
app.post("/api/v1/admin/auth/bootstrap", async (c) => {
  const existing = await c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM admin_users").first<{ cnt: number }>();
  if (existing && existing.cnt > 0) {
    return c.json({ error: "ALREADY_INITIALIZED", message: "Pentadbir telah pun didaftarkan." }, 403);
  }

  const secret = c.env.ADMIN_BOOTSTRAP_SECRET;
  if (!secret) {
    return c.json({ error: "BOOTSTRAP_DISABLED", message: "ADMIN_BOOTSTRAP_SECRET tidak ditetapkan pada pelayan." }, 503);
  }

  const body = await c.req.json().catch(() => null);
  if (!body || !timingSafeEqual(String(body.bootstrap_secret || ""), secret)) {
    return c.json({ error: "INVALID_SECRET", message: "Kunci bootstrap tidak sah." }, 403);
  }

  const username = String(body.username || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (username.length < 3 || !email.includes("@") || password.length < 10) {
    return c.json(
      { error: "VALIDATION_ERROR", message: "Nama pengguna (>=3), e-mel sah dan kata laluan (>=10 aksara) diperlukan." },
      400
    );
  }

  const adminId = randomToken(12);
  const pwHash = await hashPassword(password);

  await c.env.DB.prepare(
    `INSERT INTO admin_users (id, username, email, password_hash, role, is_active)
     VALUES (?, ?, ?, ?, 'super_admin', 1)`
  )
    .bind(adminId, username, email, pwHash)
    .run();

  await logActivity(c.env.DB, {
    adminId,
    adminUsername: username,
    action: "admin.bootstrap",
    targetType: "admin_user",
    targetId: adminId,
    details: "Akaun pentadbir pertama dicipta",
    result: "success"
  });

  return c.json({ success: true, username, email, role: "super_admin" }, 201);
});

app.post("/api/v1/admin/auth/login", async (c) => {
  const ip = getClientIp(c);
  const loginLimit = Number(await getSetting(c.env.DB, "login_rate_limit_per_15m", "10"));
  const rl = await checkRateLimit(c.env.DB, `login:${ip}`, loginLimit, 900);
  if (!rl.allowed) {
    await logActivity(c.env.DB, {
      action: "admin.login",
      details: "Terlalu banyak cubaan log masuk",
      result: "blocked"
    });
    return c.json(
      { error: "RATE_LIMITED", message: "Terlalu banyak cubaan log masuk. Sila cuba lagi selepas 15 minit." },
      429
    );
  }

  const body = await c.req.json().catch(() => null);
  const identifier = String(body?.username || body?.email || "").trim();
  const password = String(body?.password || "");

  if (!identifier || !password) {
    return c.json({ error: "INVALID_INPUT", message: "Sila masukkan nama pengguna/e-mel dan kata laluan." }, 400);
  }

  const user = await c.env.DB.prepare(
    "SELECT * FROM admin_users WHERE (username = ? OR email = ?) AND is_active = 1 LIMIT 1"
  )
    .bind(identifier, identifier.toLowerCase())
    .first<any>();

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    await logActivity(c.env.DB, {
      adminUsername: identifier,
      action: "admin.login",
      details: "Nama pengguna atau kata laluan tidak sah",
      result: "failure"
    });
    return c.json({ error: "INVALID_CREDENTIALS", message: "Nama pengguna atau kata laluan tidak sah." }, 401);
  }

  const sessionToken = randomToken(32);
  const tokenHash = await sha256Hex(sessionToken);
  const csrfToken = randomToken(24);
  const sessionId = randomToken(12);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await c.env.DB.prepare(
    "INSERT INTO admin_sessions (id, admin_id, token_hash, csrf_token, expires_at) VALUES (?, ?, ?, ?, ?)"
  )
    .bind(sessionId, user.id, tokenHash, csrfToken, expiresAt)
    .run();

  await c.env.DB.prepare("UPDATE admin_users SET last_login_at = datetime('now') WHERE id = ?")
    .bind(user.id)
    .run();

  await logActivity(c.env.DB, {
    adminId: user.id,
    adminUsername: user.username,
    action: "admin.login",
    targetType: "session",
    targetId: sessionId,
    details: "Log masuk pentadbir berjaya",
    result: "success"
  });

  const isHttps = c.req.url.startsWith("https://");
  setCookie(c, "cjr_admin_session", sessionToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? "None" : "Lax",
    path: "/",
    maxAge: 86400
  });

  return c.json({
    authenticated: true,
    csrf_token: csrfToken,
    admin: {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role
    }
  });
});

app.post("/api/v1/admin/auth/logout", requireAdmin, async (c) => {
  const admin = c.get("admin")!;
  await c.env.DB.prepare("DELETE FROM admin_sessions WHERE id = ?").bind(admin.sessionId).run();
  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "admin.logout",
    result: "success"
  });
  deleteCookie(c, "cjr_admin_session", { path: "/" });
  return c.json({ success: true });
});

app.get("/api/v1/admin/auth/me", requireAdmin, (c) => {
  const admin = c.get("admin")!;
  return c.json({
    authenticated: true,
    csrf_token: admin.csrfToken,
    admin: {
      id: admin.adminId,
      username: admin.username,
      email: admin.email,
      role: admin.role
    }
  });
});

// ===========================================================================
// 3. PROTECTED ADMIN DASHBOARD ENDPOINTS (/api/v1/admin/...)
// ===========================================================================

// Overview Statistics (zero fabricated numbers)
app.get("/api/v1/admin/overview", requireAdmin, async (c) => {
  const db = c.env.DB;
  const productsCount = await db.prepare("SELECT COUNT(*) AS cnt FROM software_products WHERE status = 'active'").first<{ cnt: number }>();
  const publishedCount = await db.prepare("SELECT COUNT(*) AS cnt FROM releases WHERE status = 'published'").first<{ cnt: number }>();
  const draftCount = await db.prepare("SELECT COUNT(*) AS cnt FROM releases WHERE status IN ('draft', 'ready')").first<{ cnt: number }>();
  const totalDownloads = await db.prepare("SELECT COUNT(*) AS cnt FROM download_events WHERE status = 'completed'").first<{ cnt: number }>();
  const todayDownloads = await db.prepare("SELECT COUNT(*) AS cnt FROM download_events WHERE status = 'completed' AND date(created_at) = date('now')").first<{ cnt: number }>();
  const monthDownloads = await db.prepare("SELECT COUNT(*) AS cnt FROM download_events WHERE status = 'completed' AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')").first<{ cnt: number }>();
  const storageBytes = await db.prepare("SELECT COALESCE(SUM(file_size), 0) AS total FROM release_artefacts WHERE upload_status = 'completed'").first<{ total: number }>();

  const latestRelease = await db
    .prepare(
      `SELECT id, product_id, version, title, channel, os, arch, release_date, published_at
       FROM releases WHERE status = 'published'
       ORDER BY published_at DESC LIMIT 1`
    )
    .first<any>();

  const { results: recentLogs } = await db
    .prepare("SELECT id, admin_username, action, target_type, target_id, details, result, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 8")
    .all<any>();

  return c.json({
    total_products: productsCount?.cnt ?? 0,
    published_releases: publishedCount?.cnt ?? 0,
    draft_releases: draftCount?.cnt ?? 0,
    total_downloads: totalDownloads?.cnt ?? 0,
    downloads_today: todayDownloads?.cnt ?? 0,
    downloads_month: monthDownloads?.cnt ?? 0,
    storage_bytes: storageBytes?.total ?? 0,
    latest_release: latestRelease || null,
    recent_activities: recentLogs
  });
});

// Products Management
app.get("/api/v1/admin/products", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.*,
      (SELECT version FROM releases r WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable' ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC LIMIT 1) AS current_stable_version,
      (SELECT COUNT(*) FROM releases r WHERE r.product_id = p.id AND r.status = 'published') AS published_count,
      (SELECT COUNT(*) FROM download_events d WHERE d.product_id = p.id AND d.status = 'completed') AS download_count
     FROM software_products p ORDER BY p.created_at ASC`
  ).all<any>();

  return c.json({
    products: results.map((p) => ({
      ...p,
      supported_os: parseJsonArray(p.supported_os),
      channels: parseJsonArray(p.channels)
    }))
  });
});

app.post("/api/v1/admin/products", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const body = await c.req.json().catch(() => null);
  const id = String(body?.id || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const name = String(body?.name || "").trim();

  if (!id || !name) {
    return c.json({ error: "VALIDATION_ERROR", message: "ID dan nama produk diperlukan." }, 400);
  }

  await c.env.DB.prepare(
    `INSERT INTO software_products (id, name, slug, logo_url, description_ms, description_en, supported_os, channels)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      name,
      id,
      String(body?.logo_url || "/assets/icons/favicon-192.png"),
      String(body?.description_ms || ""),
      String(body?.description_en || ""),
      JSON.stringify(Array.isArray(body?.supported_os) ? body.supported_os : ["windows"]),
      JSON.stringify(Array.isArray(body?.channels) ? body.channels : ["stable", "beta"])
    )
    .run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.create",
    targetType: "software_product",
    targetId: id,
    details: `Produk ${name} didaftarkan`,
    result: "success"
  });

  return c.json({ success: true, id }, 201);
});

// Releases List & Filtering
app.get("/api/v1/admin/releases", requireAdmin, async (c) => {
  const productId = c.req.query("product_id");
  const status = c.req.query("status");
  const channel = c.req.query("channel");
  const os = c.req.query("os");

  let sql = `
    SELECT r.*, a.id AS artefact_id, a.filename, a.file_size, a.sha256, a.signature_status, a.signature_format, a.uploaded_at,
           ch.summary_ms, ch.summary_en, ch.new_features, ch.improvements, ch.bug_fixes, ch.security_updates, ch.known_issues, ch.compatibility_notes,
           (SELECT COUNT(*) FROM download_events d WHERE d.release_id = r.id AND d.status = 'completed') AS download_count
    FROM releases r
    LEFT JOIN release_artefacts a ON a.release_id = r.id
    LEFT JOIN changelogs ch ON ch.release_id = r.id
    WHERE 1=1
  `;
  const binds: any[] = [];
  if (productId) { sql += " AND r.product_id = ?"; binds.push(productId); }
  if (status) { sql += " AND r.status = ?"; binds.push(status); }
  if (channel) { sql += " AND r.channel = ?"; binds.push(channel); }
  if (os) { sql += " AND r.os = ?"; binds.push(os); }

  sql += " ORDER BY r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.created_at DESC";
  const { results } = await c.env.DB.prepare(sql).bind(...binds).all<any>();

  return c.json({
    releases: results.map((r) => ({
      ...r,
      mandatory: r.mandatory === 1,
      is_recommended: r.is_recommended === 1,
      new_features: parseJsonArray(r.new_features),
      improvements: parseJsonArray(r.improvements),
      bug_fixes: parseJsonArray(r.bug_fixes),
      security_updates: parseJsonArray(r.security_updates),
      known_issues: parseJsonArray(r.known_issues)
    }))
  });
});

// Create Draft Release
app.post("/api/v1/admin/releases", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const body = await c.req.json().catch(() => null);

  const productId = String(body?.product_id || "stim-helper").trim();
  const parsedVer = parseSemVer(String(body?.version || ""));
  const title = String(body?.title || "").trim();
  const channel = String(body?.channel || "stable").toLowerCase();
  const os = String(body?.os || "windows").toLowerCase();
  const arch = String(body?.arch || "x64").toLowerCase();
  const classification = String(body?.classification || "minor").toLowerCase();
  const releaseDate = String(body?.release_date || new Date().toISOString().slice(0, 10));
  const minCompat = body?.min_compatible_version ? String(body.min_compatible_version).trim() : null;

  if (!parsedVer || !title) {
    return c.json({ error: "VALIDATION_ERROR", message: "Nombor versi semantik sah dan tajuk keluaran diperlukan." }, 400);
  }
  if (minCompat && !parseSemVer(minCompat)) {
    return c.json({ error: "VALIDATION_ERROR", message: "Versi minimum serasi mesti mengikut format SemVer." }, 400);
  }

  const dup = await c.env.DB.prepare(
    "SELECT id FROM releases WHERE product_id = ? AND version = ? AND os = ? AND arch = ? AND channel = ?"
  )
    .bind(productId, parsedVer.raw, os, arch, channel)
    .first();

  if (dup) {
    return c.json(
      { error: "DUPLICATE_RELEASE", message: `Versi ${parsedVer.raw} (${os}/${arch}/${channel}) sudah wujud.` },
      409
    );
  }

  const releaseId = randomToken(12);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO releases (
        id, product_id, version, semver_major, semver_minor, semver_patch, semver_prerelease,
        title, channel, os, arch, classification, min_compatible_version, release_date,
        mandatory, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`
    ).bind(
      releaseId,
      productId,
      parsedVer.raw,
      parsedVer.major,
      parsedVer.minor,
      parsedVer.patch,
      parsedVer.prerelease,
      title,
      channel,
      os,
      arch,
      classification,
      minCompat,
      releaseDate,
      body?.mandatory ? 1 : 0,
      admin.username
    ),
    c.env.DB.prepare(
      `INSERT INTO changelogs (
        release_id, summary_ms, summary_en, new_features, improvements, bug_fixes, security_updates, known_issues, compatibility_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      releaseId,
      String(body?.summary_ms || ""),
      String(body?.summary_en || ""),
      JSON.stringify(Array.isArray(body?.new_features) ? body.new_features : []),
      JSON.stringify(Array.isArray(body?.improvements) ? body.improvements : []),
      JSON.stringify(Array.isArray(body?.bug_fixes) ? body.bug_fixes : []),
      JSON.stringify(Array.isArray(body?.security_updates) ? body.security_updates : []),
      JSON.stringify(Array.isArray(body?.known_issues) ? body.known_issues : []),
      String(body?.compatibility_notes || "")
    )
  ]);

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "release.create_draft",
    targetType: "release",
    targetId: releaseId,
    details: `${productId} v${parsedVer.raw} (${os}/${arch}/${channel})`,
    result: "success"
  });

  return c.json({ success: true, id: releaseId, version: parsedVer.raw }, 201);
});

// Edit Release Metadata & Changelog (never silently replaces published package binary)
app.patch("/api/v1/admin/releases/:id", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);

  const existing = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(id).first<any>();
  if (!existing) return c.json({ error: "NOT_FOUND" }, 404);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE releases SET
        title = COALESCE(?, title),
        classification = COALESCE(?, classification),
        min_compatible_version = ?,
        mandatory = COALESCE(?, mandatory),
        updated_at = datetime('now')
       WHERE id = ?`
    ).bind(
      body?.title ?? null,
      body?.classification ?? null,
      body?.min_compatible_version !== undefined ? body.min_compatible_version : existing.min_compatible_version,
      body?.mandatory !== undefined ? (body.mandatory ? 1 : 0) : null,
      id
    ),
    c.env.DB.prepare(
      `UPDATE changelogs SET
        summary_ms = COALESCE(?, summary_ms),
        summary_en = COALESCE(?, summary_en),
        new_features = COALESCE(?, new_features),
        improvements = COALESCE(?, improvements),
        bug_fixes = COALESCE(?, bug_fixes),
        security_updates = COALESCE(?, security_updates),
        known_issues = COALESCE(?, known_issues),
        compatibility_notes = COALESCE(?, compatibility_notes),
        updated_at = datetime('now')
       WHERE release_id = ?`
    ).bind(
      body?.summary_ms ?? null,
      body?.summary_en ?? null,
      Array.isArray(body?.new_features) ? JSON.stringify(body.new_features) : null,
      Array.isArray(body?.improvements) ? JSON.stringify(body.improvements) : null,
      Array.isArray(body?.bug_fixes) ? JSON.stringify(body.bug_fixes) : null,
      Array.isArray(body?.security_updates) ? JSON.stringify(body.security_updates) : null,
      Array.isArray(body?.known_issues) ? JSON.stringify(body.known_issues) : null,
      body?.compatibility_notes ?? null,
      id
    )
  ]);

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "release.update_metadata",
    targetType: "release",
    targetId: id,
    details: `Kemas kini maklumat/changelog ${existing.product_id} v${existing.version}`,
    result: "success"
  });

  return c.json({ success: true });
});

// Upload Package Artefact to Immutable R2 Path
app.post("/api/v1/admin/releases/:id/artefacts", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const releaseId = c.req.param("id");

  const rel = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(releaseId).first<any>();
  if (!rel) return c.json({ error: "NOT_FOUND" }, 404);
  if (rel.status === "published") {
    return c.json(
      { error: "IMMUTABLE_RELEASE", message: "Keluaran yang sudah diterbitkan tidak boleh ditimpa. Sila cipta versi baharu." },
      409
    );
  }

  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ error: "FILE_REQUIRED", message: "Fail pakej perisian diperlukan." }, 400);
  }

  const maxBytes = Number(c.env.MAX_UPLOAD_BYTES || "524288000");
  if (file.size <= 0 || file.size > maxBytes) {
    return c.json({ error: "FILE_SIZE_INVALID", message: "Saiz fail melebihi had yang dibenarkan." }, 400);
  }

  const safe = sanitizeFilename(file.name);
  if (!safe) {
    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "artefact.upload",
      targetType: "release",
      targetId: releaseId,
      details: `Sambungan fail ditolak: ${file.name}`,
      result: "blocked"
    });
    return c.json({ error: "DISALLOWED_FILE_TYPE", message: "Jenis fail tidak dibenarkan dalam senarai putih." }, 400);
  }

  const storageKey = buildImmutableStorageKey(rel.product_id, rel.version, rel.os, rel.arch, rel.channel, safe.filename);
  const existingKey = await c.env.DB.prepare("SELECT id FROM release_artefacts WHERE storage_key = ?").bind(storageKey).first();
  if (existingKey) {
    return c.json({ error: "IMMUTABLE_CONFLICT", message: "Laluan storan versi ini sudah wujud." }, 409);
  }

  const buf = await file.arrayBuffer();
  const checksum = await sha256Hex(buf);

  await c.env.STORAGE.put(storageKey, buf, {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
    customMetadata: {
      product_id: rel.product_id,
      version: rel.version,
      sha256: checksum
    }
  });

  const artefactId = randomToken(12);
  const sigFormat = String(form?.get("signature_format") || "pending");
  const sigValue = form?.get("signature_value") ? String(form.get("signature_value")).trim() : null;
  const sigStatus = sigValue ? "verified" : "pending";

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO release_artefacts (
        id, release_id, storage_key, filename, file_ext, file_size, sha256, content_type,
        signature_format, signature_status, signature_value, upload_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`
    ).bind(
      artefactId,
      releaseId,
      storageKey,
      safe.filename,
      safe.ext,
      file.size,
      checksum,
      file.type || "application/octet-stream",
      sigFormat,
      sigStatus,
      sigValue
    ),
    c.env.DB.prepare("UPDATE releases SET status = 'ready', updated_at = datetime('now') WHERE id = ? AND status = 'draft'").bind(releaseId)
  ]);

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "artefact.upload",
    targetType: "release_artefact",
    targetId: artefactId,
    details: `${safe.filename} (${file.size} bytes, SHA-256: ${checksum.slice(0, 12)}...)`,
    result: "success"
  });

  return c.json(
    {
      success: true,
      artefact: {
        id: artefactId,
        filename: safe.filename,
        file_size: file.size,
        sha256: checksum,
        storage_key: storageKey,
        signature_status: sigStatus
      }
    },
    201
  );
});

// Controlled Lifecycle Transitions: publish, archive, withdraw, restore
app.post("/api/v1/admin/releases/:id/status", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const action = String(body?.action || "").toLowerCase();

  const rel = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(id).first<any>();
  if (!rel) return c.json({ error: "NOT_FOUND" }, 404);

  if (action === "publish") {
    const artefact = await c.env.DB.prepare(
      "SELECT id FROM release_artefacts WHERE release_id = ? AND upload_status = 'completed' LIMIT 1"
    )
      .bind(id)
      .first();

    if (!artefact) {
      return c.json(
        { error: "MISSING_ARTEFACT", message: "Tidak boleh terbit tanpa fail pakej perisian yang sah." },
        400
      );
    }

    await c.env.DB.batch([
      c.env.DB.prepare(
        "UPDATE releases SET is_recommended = 0 WHERE product_id = ? AND os = ? AND arch = ? AND channel = ?"
      ).bind(rel.product_id, rel.os, rel.arch, rel.channel),
      c.env.DB.prepare(
        "UPDATE releases SET status = 'published', is_recommended = 1, published_at = COALESCE(published_at, datetime('now')), updated_at = datetime('now') WHERE id = ?"
      ).bind(id)
    ]);
  } else if (action === "archive") {
    await c.env.DB.prepare(
      "UPDATE releases SET status = 'archived', is_recommended = 0, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(id)
      .run();
  } else if (action === "withdraw") {
    await c.env.DB.prepare(
      "UPDATE releases SET status = 'withdrawn', is_recommended = 0, withdrawn_reason = ?, advisory_message = ?, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(String(body?.reason || "Ditarik balik oleh pentadbir"), String(body?.advisory || ""), id)
      .run();
  } else if (action === "restore") {
    await c.env.DB.batch([
      c.env.DB.prepare(
        "UPDATE releases SET is_recommended = 0 WHERE product_id = ? AND os = ? AND arch = ? AND channel = ?"
      ).bind(rel.product_id, rel.os, rel.arch, rel.channel),
      c.env.DB.prepare(
        "UPDATE releases SET status = 'published', is_recommended = 1, withdrawn_reason = NULL, updated_at = datetime('now') WHERE id = ?"
      ).bind(id)
    ]);
  } else {
    return c.json({ error: "INVALID_ACTION" }, 400);
  }

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: `release.${action}`,
    targetType: "release",
    targetId: id,
    details: `${rel.product_id} v${rel.version} (${rel.os}/${rel.arch}/${rel.channel})`,
    result: "success"
  });

  return c.json({ success: true, action, id });
});

// Server-Side Release Rollback
app.post("/api/v1/admin/releases/:id/rollback", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const problematicId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const reason = String(body?.reason || "Isu keserasian atau ralat kritikal").trim();
  const advisory = String(body?.advisory || "").trim();

  const cur = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(problematicId).first<any>();
  if (!cur) return c.json({ error: "NOT_FOUND" }, 404);

  const prev = await c.env.DB.prepare(
    `SELECT * FROM releases
     WHERE product_id = ? AND os = ? AND arch = ? AND channel = ?
       AND id != ? AND status IN ('published', 'archived')
     ORDER BY semver_major DESC, semver_minor DESC, semver_patch DESC, published_at DESC
     LIMIT 1`
  )
    .bind(cur.product_id, cur.os, cur.arch, cur.channel, cur.id)
    .first<any>();

  const stmts = [
    c.env.DB.prepare(
      "UPDATE releases SET status = 'withdrawn', is_recommended = 0, withdrawn_reason = ?, advisory_message = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(reason, advisory || reason, cur.id)
  ];

  if (prev) {
    stmts.push(
      c.env.DB.prepare(
        "UPDATE releases SET status = 'published', is_recommended = 1, updated_at = datetime('now') WHERE id = ?"
      ).bind(prev.id)
    );
  }

  await c.env.DB.batch(stmts);

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "release.rollback",
    targetType: "release",
    targetId: cur.id,
    details: `Tarik balik v${cur.version}${prev ? ` & pulih v${prev.version}` : ""}. Sebab: ${reason}`,
    result: "success"
  });

  return c.json({
    success: true,
    withdrawn_version: cur.version,
    restored_version: prev ? prev.version : null
  });
});

// Delete Draft Release Only
app.delete("/api/v1/admin/releases/:id", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");

  const rel = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(id).first<any>();
  if (!rel) return c.json({ error: "NOT_FOUND" }, 404);
  if (rel.status !== "draft" && rel.status !== "ready") {
    return c.json({ error: "CANNOT_DELETE_PUBLISHED", message: "Hanya keluaran draf boleh dipadamkan." }, 409);
  }

  const { results: artefacts } = await c.env.DB.prepare("SELECT storage_key FROM release_artefacts WHERE release_id = ?").bind(id).all<{ storage_key: string }>();
  for (const a of artefacts) {
    await c.env.STORAGE.delete(a.storage_key);
  }

  await c.env.DB.prepare("DELETE FROM releases WHERE id = ?").bind(id).run();
  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "release.delete_draft",
    targetType: "release",
    targetId: id,
    details: `Padam draf ${rel.product_id} v${rel.version}`,
    result: "success"
  });

  return c.json({ success: true });
});

// Download Analytics & CSV Export
app.get("/api/v1/admin/analytics", requireAdmin, async (c) => {
  const db = c.env.DB;
  const days = Math.min(365, Math.max(1, Number(c.req.query("days") || "30")));
  const productId = c.req.query("product_id");

  let where = `WHERE created_at >= datetime('now', '-${days} days')`;
  const binds: any[] = [];
  if (productId) {
    where += " AND product_id = ?";
    binds.push(productId);
  }

  const byDay = await db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS count FROM download_events ${where} AND status = 'completed' GROUP BY date(created_at) ORDER BY day ASC`).bind(...binds).all();
  const byVersion = await db.prepare(`SELECT version, channel, os, COUNT(*) AS count FROM download_events ${where} AND status = 'completed' GROUP BY version, channel, os ORDER BY count DESC`).bind(...binds).all();
  const byOs = await db.prepare(`SELECT os, COUNT(*) AS count FROM download_events ${where} AND status = 'completed' GROUP BY os`).bind(...binds).all();
  const failedCount = await db.prepare(`SELECT COUNT(*) AS cnt FROM download_events ${where} AND status = 'failed'`).bind(...binds).first<{ cnt: number }>();

  return c.json({
    days,
    daily: byDay.results,
    by_version: byVersion.results,
    by_os: byOs.results,
    failed_downloads: failedCount?.cnt ?? 0
  });
});

app.get("/api/v1/admin/analytics/export.csv", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT product_id, version, channel, os, arch, status, COUNT(*) AS total, date(created_at) AS date FROM download_events GROUP BY product_id, version, channel, os, arch, status, date(created_at) ORDER BY date DESC"
  ).all<any>();

  const header = "product_id,version,channel,os,arch,status,total,date";
  const rows = results.map((r) => `${r.product_id},${r.version},${r.channel},${r.os},${r.arch},${r.status},${r.total},${r.date}`);
  const csv = [header, ...rows].join("\n");

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cjr-download-analytics.csv"'
    }
  });
});

// Storage Management
app.get("/api/v1/admin/storage", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT a.*, r.product_id, r.version, r.channel, r.os, r.arch, r.status AS release_status
     FROM release_artefacts a
     JOIN releases r ON r.id = a.release_id
     ORDER BY a.uploaded_at DESC`
  ).all<any>();

  const totalBytes = results.reduce((sum, r) => sum + (r.file_size || 0), 0);
  return c.json({
    total_packages: results.length,
    total_bytes: totalBytes,
    packages: results
  });
});

app.delete("/api/v1/admin/storage/:artefactId", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const artefactId = c.req.param("artefactId");

  const row = await c.env.DB.prepare(
    `SELECT a.*, r.status AS release_status, r.version FROM release_artefacts a JOIN releases r ON r.id = a.release_id WHERE a.id = ?`
  )
    .bind(artefactId)
    .first<any>();

  if (!row) return c.json({ error: "NOT_FOUND" }, 404);
  if (row.release_status === "published") {
    return c.json({ error: "PROTECTED_FILE", message: "Fail bagi keluaran yang sedang diterbitkan tidak boleh dipadam." }, 409);
  }

  await c.env.STORAGE.delete(row.storage_key);
  await c.env.DB.prepare("DELETE FROM release_artefacts WHERE id = ?").bind(artefactId).run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "storage.delete",
    targetType: "release_artefact",
    targetId: artefactId,
    details: `Padam fail ${row.filename} (v${row.version})`,
    result: "success"
  });

  return c.json({ success: true });
});

// Activity Logs
app.get("/api/v1/admin/logs", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, admin_username, action, target_type, target_id, details, result, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 100"
  ).all<any>();
  return c.json({ logs: results });
});

// Update Settings
app.get("/api/v1/admin/settings", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT key, value, updated_at FROM update_settings").all<any>();
  const settings: Record<string, string> = {};
  for (const r of results) settings[r.key] = r.value;
  return c.json({ settings });
});

app.patch("/api/v1/admin/settings", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== "object") return c.json({ error: "INVALID_BODY" }, 400);

  const allowedKeys = new Set([
    "require_signature_for_publish",
    "public_cache_ttl_seconds",
    "api_rate_limit_per_minute",
    "login_rate_limit_per_15m"
  ]);

  for (const [k, v] of Object.entries(body)) {
    if (!allowedKeys.has(k)) continue;
    await c.env.DB.prepare(
      "INSERT INTO update_settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')"
    )
      .bind(k, String(v))
      .run();
  }

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "settings.update",
    targetType: "update_settings",
    details: "Tetapan keselamatan & kemas kini dikemaskini",
    result: "success"
  });

  return c.json({ success: true });
});

export default app;
