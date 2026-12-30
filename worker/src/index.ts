import { Hono } from "hono";
import { cors } from "hono/cors";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import {
  parseSemVer,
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
import { registerSamRoutes } from "./sam";
import { registerLicensingRoutes, verifyLicenceDownloadToken } from "./licensing";

export interface Env {
  DB: D1Database;
  STORAGE: R2Bucket;
  ALLOWED_ORIGIN: string;
  PUBLIC_API_BASE: string;
  MAX_UPLOAD_BYTES: string;
  SESSION_SECRET?: string;
  ADMIN_BOOTSTRAP_SECRET?: string;
  LICENCE_SIGNING_PRIVATE_KEY?: string;
  LICENCE_SIGNING_PUBLIC_KEY?: string;
  EMAIL_PROVIDER?: string;
  EMAIL_WEBHOOK_URL?: string;
  EMAIL_WEBHOOK_SECRET?: string;
  EMAIL_API_KEY?: string;
  EMAIL_FROM?: string;
  OTP_DEV_ECHO?: string;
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

const LOGO_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "svg"]);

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
        origin === "https://www.cikgujayresources.my" ||
        origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:")
      ) {
        return origin;
      }
      return allowedOrigin;
    },
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "X-CSRF-Token", "Authorization", "X-Download-Token", "X-License-Token", "X-Portal-Token", "X-Licence-Download-Token"],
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

function getEffectiveApiBase(c: any): string {
  const envBase = (c.env.PUBLIC_API_BASE || "").replace(/\/$/, "");
  try {
    const reqOrigin = new URL(c.req.url).origin;
    if (reqOrigin.startsWith("http://127.0.0.1:") || reqOrigin.startsWith("http://localhost:")) {
      return reqOrigin;
    }
  } catch {
    // fallback to envBase
  }
  return envBase;
}

function formatProductRow(p: any, apiBase = "") {
  const base = apiBase.replace(/\/$/, "");
  const logoUrl = p.logo_url && p.logo_url.startsWith("/api/") && base ? `${base}${p.logo_url}` : p.logo_url || "/assets/icons/favicon-192.png";
  return {
    id: p.id,
    name: p.name,
    full_name: p.full_name || p.name,
    slug: p.slug || p.id,
    publisher: p.publisher || "CikguJayResources",
    logo_url: logoUrl,
    description_ms: p.description_ms || "",
    description_en: p.description_en || "",
    supported_os: parseJsonArray(p.supported_os),
    supported_arch: parseJsonArray(p.supported_arch || '["x64"]'),
    channels: parseJsonArray(p.channels || '["stable","beta","internal"]'),
    allowed_package_types: parseJsonArray(p.allowed_package_types || '["exe","msi","zip","dmg","pkg"]'),
    download_policy: p.download_policy || "public",
    install_notes_ms: p.install_notes_ms || "",
    install_notes_en: p.install_notes_en || "",
    min_compatible_default: p.min_compatible_default || null,
    homepage_url: p.homepage_url || "",
    licensing_url: p.licensing_url || "",
    status: p.status || "active",
    current_stable_version: p.current_stable_version || null,
    latest_release_date: p.latest_release_date || null,
    published_count: Number(p.published_count ?? 0),
    draft_count: Number(p.draft_count ?? 0),
    download_count: Number(p.download_count ?? 0),
    storage_bytes: Number(p.storage_bytes ?? 0),
    active_tokens_count: Number(p.active_tokens_count ?? 0),
    created_at: p.created_at,
    updated_at: p.updated_at
  };
}

async function fetchArtefactsMap(db: D1Database, releaseIds: string[]): Promise<Map<string, any[]>> {
  const map = new Map<string, any[]>();
  if (!releaseIds.length) return map;
  const placeholders = releaseIds.map(() => "?").join(",");
  const { results } = await db
    .prepare(
      `SELECT * FROM release_artefacts
       WHERE release_id IN (${placeholders}) AND upload_status = 'completed'
       ORDER BY uploaded_at ASC`
    )
    .bind(...releaseIds)
    .all<any>();

  for (const a of results) {
    const list = map.get(a.release_id) || [];
    list.push(a);
    map.set(a.release_id, list);
  }
  return map;
}

async function resolveAdminSession(c: any): Promise<AdminSessionContext | null> {
  const cookieToken = getCookie(c, "cjr_admin_session");
  if (!cookieToken) return null;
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
    return null;
  }
  return {
    adminId: row.admin_id,
    username: row.username,
    email: row.email,
    role: row.role,
    csrfToken: row.csrf_token,
    sessionId: row.session_id
  };
}

async function verifyDownloadAccess(
  c: any,
  product: { id: string; download_policy?: string }
): Promise<{ allowed: boolean; mode?: "public" | "admin" | "token"; tokenId?: string; label?: string; expiresAt?: string | null; code?: string; message?: string }> {
  const policy = product.download_policy || "public";
  if (policy === "public") {
    return { allowed: true, mode: "public" };
  }

  // Authorised administrators can always access packages for testing/verification
  const admin = await resolveAdminSession(c);
  if (admin) {
    return { allowed: true, mode: "admin", label: admin.username };
  }

  const rawToken =
    c.req.header("X-License-Token") ||
    c.req.header("X-Download-Token") ||
    c.req.query("token") ||
    "";

  // First check Central Licensing time-limited protected download token (verifies active licence + package entitlement)
  const releaseIdForCheck = c.req.param("releaseId") || "";
  const licCheck = await verifyLicenceDownloadToken(c, product.id, releaseIdForCheck);
  if (licCheck.matched) {
    if (licCheck.allowed) {
      return {
        allowed: true,
        mode: "licence_token",
        label: licCheck.email || licCheck.licenceId
      };
    }
    return {
      allowed: false,
      code: licCheck.code || "ENTITLEMENT_DENIED",
      message: licCheck.message || "Pautan muat turun lesen tidak sah atau telah tamat tempoh."
    };
  }

  if (rawToken.trim()) {
    const tokenHash = await sha256Hex(rawToken.trim());
    const grant = await c.env.DB.prepare(
      `SELECT id, label, expires_at, max_uses, use_count, is_active
       FROM download_access_tokens
       WHERE product_id = ? AND token_hash = ? AND is_active = 1
       LIMIT 1`
    )
      .bind(product.id, tokenHash)
      .first<any>();

    if (grant) {
      const notExpired = !grant.expires_at || new Date(grant.expires_at) > new Date();
      const underLimit = grant.max_uses === null || grant.use_count < grant.max_uses;
      if (notExpired && underLimit) {
        return {
          allowed: true,
          mode: "token",
          tokenId: grant.id,
          label: grant.label,
          expiresAt: grant.expires_at
        };
      }
    }
  }

  if (policy === "licensed") {
    return {
      allowed: false,
      code: "LICENSE_REQUIRED",
      message: "Muat turun pakej rasmi produk ini memerlukan token lesen sekolah yang sah."
    };
  }

  return {
    allowed: false,
    code: "AUTH_REQUIRED",
    message: "Muat turun produk ini memerlukan pengesahan pelanggan yang dibenarkan."
  };
}

function formatArtefactPublic(
  a: any,
  productId: string,
  releaseId: string,
  fallbackOs: string,
  fallbackArch: string,
  apiBase: string,
  exposeDirectDownload: boolean
) {
  const base = apiBase.replace(/\/$/, "");
  const endpoint = `${base}/api/v1/downloads/${encodeURIComponent(productId)}/${encodeURIComponent(releaseId)}?artefact_id=${encodeURIComponent(a.id)}`;
  return {
    id: a.id,
    os: a.os || fallbackOs,
    arch: a.arch || fallbackArch,
    package_label: a.package_label || `${(a.os || fallbackOs).toUpperCase()} (${a.arch || fallbackArch})`,
    filename: a.filename,
    file_ext: a.file_ext,
    file_size: Number(a.file_size ?? 0),
    sha256: a.sha256,
    signature: a.signature_value || null,
    signature_status: a.signature_status || "pending",
    signature_format: a.signature_format || "pending",
    upload_status: a.upload_status || "completed",
    uploaded_at: a.uploaded_at,
    download_url: exposeDirectDownload ? endpoint : null,
    protected_download_endpoint: endpoint
  };
}

function formatPublicRelease(
  row: any,
  artefacts: any[],
  apiBase: string,
  productPolicy = "public",
  exposeDirectDownload = true,
  preferredOs?: string,
  preferredArch?: string
) {
  const base = apiBase.replace(/\/$/, "");
  const formattedArtefacts = artefacts.map((a) =>
    formatArtefactPublic(a, row.product_id, row.id, row.os, row.arch, base, exposeDirectDownload)
  );

  let primary = formattedArtefacts[0] || null;
  if (preferredOs) {
    const exact = formattedArtefacts.find(
      (a) => a.os === preferredOs && (!preferredArch || a.arch === preferredArch)
    );
    if (exact) primary = exact;
  }

  const legacyDownloadUrl =
    primary && exposeDirectDownload
      ? `${base}/api/v1/downloads/${encodeURIComponent(row.product_id)}/${encodeURIComponent(row.id)}${formattedArtefacts.length > 1 ? `?artefact_id=${encodeURIComponent(primary.id)}` : ""}`
      : null;

  return {
    id: row.id,
    product: row.product_id,
    version: row.version,
    release_title: row.title,
    release_channel: row.channel,
    platform: primary ? primary.os : row.os,
    architecture: primary ? primary.arch : row.arch,
    classification: row.classification,
    release_date: row.release_date,
    published_at: row.published_at,
    mandatory: row.mandatory === 1,
    is_recommended: row.is_recommended === 1,
    minimum_compatible_version: row.min_compatible_version,
    withdrawn: row.status === "withdrawn",
    status: row.status,
    advisory_message: row.advisory_message || null,
    download_policy: productPolicy,
    download_access_required: productPolicy !== "public",
    download_url: legacyDownloadUrl,
    filename: primary ? primary.filename : null,
    file_size: primary ? primary.file_size : 0,
    sha256: primary ? primary.sha256 : null,
    signature: primary ? primary.signature : null,
    signature_status: primary ? primary.signature_status : "pending",
    signature_format: primary ? primary.signature_format : "pending",
    artefacts: formattedArtefacts,
    changelog: {
      summary_ms: row.summary_ms || "",
      summary_en: row.summary_en || "",
      new_features: parseJsonArray(row.new_features),
      new_features_en: parseJsonArray(row.new_features_en),
      improvements: parseJsonArray(row.improvements),
      improvements_en: parseJsonArray(row.improvements_en),
      bug_fixes: parseJsonArray(row.bug_fixes),
      bug_fixes_en: parseJsonArray(row.bug_fixes_en),
      security_updates: parseJsonArray(row.security_updates),
      security_updates_en: parseJsonArray(row.security_updates_en),
      known_issues: parseJsonArray(row.known_issues),
      known_issues_en: parseJsonArray(row.known_issues_en),
      compatibility_notes: row.compatibility_notes || "",
      compatibility_notes_en: row.compatibility_notes_en || ""
    }
  };
}

// ---------------------------------------------------------------------------
// Admin Authentication Middleware
// ---------------------------------------------------------------------------
async function requireAdmin(c: any, next: () => Promise<void>) {
  const session = await resolveAdminSession(c);
  if (!session) {
    deleteCookie(c, "cjr_admin_session", { path: "/" });
    return c.json({ error: "UNAUTHORIZED", message: "Sila log masuk sebagai pentadbir." }, 401);
  }

  const method = c.req.method.toUpperCase();
  if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    const csrfHeader = c.req.header("X-CSRF-Token") || "";
    if (!csrfHeader || !timingSafeEqual(csrfHeader, session.csrfToken)) {
      return c.json({ error: "CSRF_INVALID", message: "Token keselamatan CSRF tidak sah." }, 403);
    }
  }

  c.set("admin", session);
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
// 1. PUBLIC HEALTH, PRODUCTS & MULTI-PRODUCT UPDATE API (/api/v1/...)
// ===========================================================================
app.get("/api/v1/health", (c) => {
  return c.json({
    status: "ok",
    service: "CikguJayResources Software Update Centre",
    phase: 1,
    multi_product: true,
    timestamp: new Date().toISOString()
  });
});

// Public Product Directory (Centralised Software Update Centre Hub)
app.get("/api/v1/products", async (c) => {
  const apiBase = getEffectiveApiBase(c);
  const { results } = await c.env.DB.prepare(
    `SELECT p.*,
      (SELECT version FROM releases r
       WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable'
       ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
       LIMIT 1) AS current_stable_version,
      (SELECT release_date FROM releases r
       WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable'
       ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
       LIMIT 1) AS latest_release_date,
      (SELECT COUNT(*) FROM releases r WHERE r.product_id = p.id AND r.status = 'published') AS published_count
     FROM software_products p
     WHERE p.status = 'active'
     ORDER BY CASE WHEN p.id = 'stim' THEN 0 WHEN p.id = 'stim-helper' THEN 1 ELSE 2 END, p.created_at ASC`
  ).all<any>();

  // Only advertise platforms that actually have published packages uploaded
  const { results: platRows } = await c.env.DB.prepare(
    `SELECT DISTINCT r.product_id, COALESCE(NULLIF(a.os, ''), r.os) AS os, COALESCE(NULLIF(a.arch, ''), r.arch) AS arch
     FROM releases r
     JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
     WHERE r.status = 'published'`
  ).all<any>();

  const platMap = new Map<string, Array<{ os: string; arch: string }>>();
  for (const row of platRows) {
    const arr = platMap.get(row.product_id) || [];
    arr.push({ os: row.os, arch: row.arch });
    platMap.set(row.product_id, arr);
  }

  c.header("Cache-Control", "public, max-age=60");
  return c.json({
    products: results.map((p) => ({
      ...formatProductRow(p, apiBase),
      available_platforms: platMap.get(p.id) || []
    }))
  });
});

// Public Product Metadata
app.get("/api/v1/products/:productId", async (c) => {
  const productId = c.req.param("productId");
  const apiBase = getEffectiveApiBase(c);
  const product = await c.env.DB.prepare(
    `SELECT p.*,
      (SELECT version FROM releases r
       WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable'
       ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
       LIMIT 1) AS current_stable_version,
      (SELECT release_date FROM releases r
       WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable'
       ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
       LIMIT 1) AS latest_release_date
     FROM software_products p
     WHERE p.id = ? AND p.status = 'active'`
  )
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND" }, 404);
  }

  const { results: platRows } = await c.env.DB.prepare(
    `SELECT DISTINCT COALESCE(NULLIF(a.os, ''), r.os) AS os, COALESCE(NULLIF(a.arch, ''), r.arch) AS arch
     FROM releases r
     JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
     WHERE r.product_id = ? AND r.status = 'published'`
  )
    .bind(productId)
    .all<any>();

  c.header("Cache-Control", "public, max-age=60");
  return c.json({
    ...formatProductRow(product, apiBase),
    available_platforms: platRows
  });
});

// Public Product Logo streamed from R2 (if uploaded via Admin)
app.get("/api/v1/products/:productId/logo", async (c) => {
  const productId = c.req.param("productId");
  const list = await c.env.STORAGE.list({ prefix: `logos/${productId}/`, limit: 1 });
  const key = list.objects?.[0]?.key;
  if (!key) return c.json({ error: "LOGO_NOT_FOUND" }, 404);
  const obj = await c.env.STORAGE.get(key);
  if (!obj) return c.json({ error: "LOGO_NOT_FOUND" }, 404);
  const headers = new Headers();
  headers.set("Content-Type", obj.httpMetadata?.contentType || "image/png");
  headers.set("Cache-Control", "public, max-age=3600");
  return new Response(obj.body, { status: 200, headers });
});

// Verify Customer License / Download Access Token (rate limited)
app.post("/api/v1/updates/:productId/verify-access", async (c) => {
  const ip = getClientIp(c);
  const rl = await checkRateLimit(c.env.DB, `verify-token:${ip}`, 30, 300);
  if (!rl.allowed) {
    return c.json({ error: "RATE_LIMITED", message: "Terlalu banyak cubaan pengesahan. Sila cuba sebentar lagi." }, 429);
  }

  const productId = c.req.param("productId");
  const product = await c.env.DB.prepare(
    "SELECT id, name, download_policy FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();

  if (!product) return c.json({ error: "PRODUCT_NOT_FOUND" }, 404);

  const body = await c.req.json().catch(() => null);
  const token = String(body?.token || "").trim();

  if (product.download_policy === "public") {
    return c.json({ authorized: true, policy: "public" });
  }

  if (!token) {
    return c.json({ authorized: false, error: "TOKEN_REQUIRED", message: "Sila masukkan token lesen yang sah." }, 400);
  }

  const tokenHash = await sha256Hex(token);
  const grant = await c.env.DB.prepare(
    `SELECT id, label, expires_at, max_uses, use_count
     FROM download_access_tokens
     WHERE product_id = ? AND token_hash = ? AND is_active = 1
     LIMIT 1`
  )
    .bind(productId, tokenHash)
    .first<any>();

  if (!grant) {
    return c.json({ authorized: false, error: "INVALID_TOKEN", message: "Token lesen tidak sah atau telah dinyahaktifkan." }, 403);
  }
  if (grant.expires_at && new Date(grant.expires_at) <= new Date()) {
    return c.json({ authorized: false, error: "TOKEN_EXPIRED", message: "Token muat turun telah tamat tempoh." }, 403);
  }
  if (grant.max_uses !== null && grant.use_count >= grant.max_uses) {
    return c.json({ authorized: false, error: "TOKEN_LIMIT_REACHED", message: "Had penggunaan token telah dicapai." }, 403);
  }

  return c.json({
    authorized: true,
    policy: product.download_policy,
    label: grant.label,
    expires_at: grant.expires_at
  });
});

// Helper: Find latest published release matching product + platform/arch + channel
async function findLatestPlatformRelease(
  db: D1Database,
  productId: string,
  os: string,
  arch: string,
  channel: string
) {
  return db
    .prepare(
      `SELECT DISTINCT r.*,
              ch.summary_ms, ch.summary_en, ch.new_features, ch.new_features_en,
              ch.improvements, ch.improvements_en, ch.bug_fixes, ch.bug_fixes_en,
              ch.security_updates, ch.security_updates_en, ch.known_issues, ch.known_issues_en,
              ch.compatibility_notes, ch.compatibility_notes_en
       FROM releases r
       JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
       LEFT JOIN changelogs ch ON ch.release_id = r.id
       WHERE r.product_id = ? AND r.status = 'published' AND r.channel = ?
         AND (
           (COALESCE(NULLIF(a.os, ''), r.os) = ? AND COALESCE(NULLIF(a.arch, ''), r.arch) = ?)
           OR (COALESCE(NULLIF(a.os, ''), r.os) = ? AND COALESCE(NULLIF(a.arch, ''), r.arch) = 'universal')
         )
       ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC
       LIMIT 1`
    )
    .bind(productId, channel, os, arch, os)
    .first<any>();
}

// GET /api/v1/updates/:productId/latest
app.get("/api/v1/updates/:productId/latest", async (c) => {
  const productId = c.req.param("productId");
  const product = await c.env.DB.prepare(
    "SELECT id, name, download_policy, licensing_url FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND", product: productId, available: false }, 404);
  }

  const os = (c.req.query("platform") || c.req.query("os") || "windows").toLowerCase();
  const arch = (c.req.query("arch") || "x64").toLowerCase();
  const channel = (c.req.query("channel") || "stable").toLowerCase();

  const row = await findLatestPlatformRelease(c.env.DB, productId, os, arch, channel);
  if (!row) {
    return c.json({
      product: productId,
      download_policy: product.download_policy,
      release: null,
      available: false
    }, 200);
  }

  const access = await verifyDownloadAccess(c, product);
  const artMap = await fetchArtefactsMap(c.env.DB, [row.id]);
  const apiBase = getEffectiveApiBase(c);

  if (product.download_policy === "public") {
    c.header("Cache-Control", "public, max-age=60");
  } else {
    c.header("Cache-Control", "private, no-store");
  }

  return c.json({
    product: productId,
    download_policy: product.download_policy,
    licensing_url: product.licensing_url || null,
    available: true,
    release: formatPublicRelease(
      row,
      artMap.get(row.id) || [],
      apiBase,
      product.download_policy,
      access.allowed,
      os,
      arch
    )
  });
});

// GET /api/v1/updates/:productId/releases
app.get("/api/v1/updates/:productId/releases", async (c) => {
  const productId = c.req.param("productId");
  const product = await c.env.DB.prepare(
    "SELECT id, name, full_name, download_policy, licensing_url, install_notes_ms, install_notes_en FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND", product: productId, releases: [] }, 404);
  }

  const channel = c.req.query("channel")?.toLowerCase();
  const os = (c.req.query("platform") || c.req.query("os"))?.toLowerCase();
  const arch = c.req.query("arch")?.toLowerCase();

  let sql = `
    SELECT DISTINCT r.*,
           ch.summary_ms, ch.summary_en, ch.new_features, ch.new_features_en,
           ch.improvements, ch.improvements_en, ch.bug_fixes, ch.bug_fixes_en,
           ch.security_updates, ch.security_updates_en, ch.known_issues, ch.known_issues_en,
           ch.compatibility_notes, ch.compatibility_notes_en
    FROM releases r
    JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
    LEFT JOIN changelogs ch ON ch.release_id = r.id
    WHERE r.product_id = ? AND r.status IN ('published', 'archived')
  `;
  const binds: any[] = [productId];

  if (channel) {
    sql += " AND r.channel = ?";
    binds.push(channel);
  }
  if (os) {
    sql += " AND COALESCE(NULLIF(a.os, ''), r.os) = ?";
    binds.push(os);
  }
  if (arch) {
    sql += " AND COALESCE(NULLIF(a.arch, ''), r.arch) = ?";
    binds.push(arch);
  }

  sql += " ORDER BY r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC";

  const { results } = await c.env.DB.prepare(sql).bind(...binds).all<any>();
  const artMap = await fetchArtefactsMap(c.env.DB, results.map((r) => r.id));
  const access = await verifyDownloadAccess(c, product);
  const apiBase = getEffectiveApiBase(c);

  if (product.download_policy === "public") {
    c.header("Cache-Control", "public, max-age=60");
  } else {
    c.header("Cache-Control", "private, no-store");
  }

  return c.json({
    product: productId,
    product_name: product.name,
    product_full_name: product.full_name || product.name,
    download_policy: product.download_policy,
    download_authorized: access.allowed,
    licensing_url: product.licensing_url || null,
    install_notes_ms: product.install_notes_ms || "",
    install_notes_en: product.install_notes_en || "",
    total: results.length,
    releases: results.map((r) =>
      formatPublicRelease(r, artMap.get(r.id) || [], apiBase, product.download_policy, access.allowed, os, arch)
    )
  });
});

// GET /api/v1/updates/:productId/releases/:version
app.get("/api/v1/updates/:productId/releases/:version", async (c) => {
  const productId = c.req.param("productId");
  const version = c.req.param("version");
  const os = (c.req.query("platform") || c.req.query("os"))?.toLowerCase();
  const arch = c.req.query("arch")?.toLowerCase();

  const product = await c.env.DB.prepare(
    "SELECT id, download_policy FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();
  if (!product) return c.json({ error: "PRODUCT_NOT_FOUND" }, 404);

  let sql = `
    SELECT DISTINCT r.*,
           ch.summary_ms, ch.summary_en, ch.new_features, ch.new_features_en,
           ch.improvements, ch.improvements_en, ch.bug_fixes, ch.bug_fixes_en,
           ch.security_updates, ch.security_updates_en, ch.known_issues, ch.known_issues_en,
           ch.compatibility_notes, ch.compatibility_notes_en
    FROM releases r
    JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
    LEFT JOIN changelogs ch ON ch.release_id = r.id
    WHERE r.product_id = ? AND r.version = ? AND r.status IN ('published', 'archived')
  `;
  const binds: any[] = [productId, version];
  if (os) { sql += " AND COALESCE(NULLIF(a.os, ''), r.os) = ?"; binds.push(os); }
  if (arch) { sql += " AND COALESCE(NULLIF(a.arch, ''), r.arch) = ?"; binds.push(arch); }
  sql += " LIMIT 1";

  const row = await c.env.DB.prepare(sql).bind(...binds).first<any>();
  if (!row) {
    return c.json({ error: "RELEASE_NOT_FOUND" }, 404);
  }

  const access = await verifyDownloadAccess(c, product);
  const artMap = await fetchArtefactsMap(c.env.DB, [row.id]);
  const apiBase = getEffectiveApiBase(c);

  c.header("Cache-Control", product.download_policy === "public" ? "public, max-age=60" : "private, no-store");
  return c.json(
    formatPublicRelease(row, artMap.get(row.id) || [], apiBase, product.download_policy, access.allowed, os, arch)
  );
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
  const product = await c.env.DB.prepare(
    "SELECT id, name, download_policy, licensing_url FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND", message: "Unknown or inactive product." }, 404);
  }

  const currentVersion = c.req.query("version") || "0.0.0";
  const os = (c.req.query("platform") || c.req.query("os") || "windows").toLowerCase();
  const arch = (c.req.query("arch") || "x64").toLowerCase();
  const channel = (c.req.query("channel") || "stable").toLowerCase();

  if (!parseSemVer(currentVersion)) {
    return c.json({ error: "INVALID_VERSION", message: "Invalid semantic version parameter." }, 400);
  }

  const row = await findLatestPlatformRelease(c.env.DB, productId, os, arch, channel);
  if (!row) {
    return c.json({
      product: productId,
      current_version: currentVersion,
      latest_version: null,
      update_available: false,
      release_channel: channel,
      platform: os,
      architecture: arch,
      download_policy: product.download_policy,
      withdrawn: false
    });
  }

  const access = await verifyDownloadAccess(c, product);
  const artMap = await fetchArtefactsMap(c.env.DB, [row.id]);
  const apiBase = getEffectiveApiBase(c);
  const compatible = meetsMinVersion(currentVersion, row.min_compatible_version);
  const updateAvailable = compatible && isUpdateAvailable(currentVersion, row.version);
  const formatted = formatPublicRelease(
    row,
    artMap.get(row.id) || [],
    apiBase,
    product.download_policy,
    access.allowed,
    os,
    arch
  );

  c.header("Cache-Control", product.download_policy === "public" ? "public, max-age=60" : "private, no-store");
  return c.json({
    product: productId,
    current_version: currentVersion,
    latest_version: row.version,
    update_available: updateAvailable,
    compatible,
    release_channel: row.channel,
    platform: formatted.platform,
    architecture: formatted.architecture,
    release_title: row.title,
    download_policy: product.download_policy,
    download_access_required: product.download_policy !== "public",
    download_authorized: access.allowed,
    download_url: formatted.download_url,
    filename: formatted.filename,
    file_size: formatted.file_size,
    sha256: formatted.sha256,
    signature: formatted.signature,
    signature_status: formatted.signature_status,
    release_date: row.release_date,
    mandatory: formatted.mandatory,
    minimum_compatible_version: row.min_compatible_version,
    withdrawn: false,
    artefacts: formatted.artefacts,
    changelog: [
      ...formatted.changelog.new_features,
      ...formatted.changelog.improvements,
      ...formatted.changelog.bug_fixes,
      ...formatted.changelog.security_updates
    ],
    changelog_bilingual: formatted.changelog
  });
});

// GET /api/v1/downloads/:productId/:releaseId — Streams package from R2, enforces policy & logs initiated/completed events
app.get("/api/v1/downloads/:productId/:releaseId", async (c) => {
  const productId = c.req.param("productId");
  const releaseId = c.req.param("releaseId");
  const artefactIdParam = c.req.query("artefact_id");
  const osParam = (c.req.query("platform") || c.req.query("os"))?.toLowerCase();
  const archParam = c.req.query("arch")?.toLowerCase();

  const product = await c.env.DB.prepare(
    "SELECT id, name, download_policy FROM software_products WHERE id = ? AND status = 'active'"
  )
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND", message: "Produk tidak ditemui atau tidak aktif." }, 404);
  }

  // Enforce per-product download access policy BEFORE touching R2
  const access = await verifyDownloadAccess(c, product);
  if (!access.allowed) {
    return c.json(
      {
        error: access.code || "ACCESS_DENIED",
        download_policy: product.download_policy,
        message: access.message || "Akses muat turun tidak dibenarkan."
      },
      access.code === "AUTH_REQUIRED" ? 401 : 403
    );
  }

  let sql = `
    SELECT r.id, r.product_id, r.version, r.channel, r.os AS rel_os, r.arch AS rel_arch, r.status,
           a.id AS artefact_id, a.storage_key, a.filename, a.file_size, a.sha256, a.content_type,
           COALESCE(NULLIF(a.os, ''), r.os) AS os,
           COALESCE(NULLIF(a.arch, ''), r.arch) AS arch
    FROM releases r
    JOIN release_artefacts a ON a.release_id = r.id AND a.upload_status = 'completed'
    WHERE r.id = ? AND r.product_id = ?
  `;
  const binds: any[] = [releaseId, productId];
  if (artefactIdParam) {
    sql += " AND a.id = ?";
    binds.push(artefactIdParam);
  } else if (osParam) {
    sql += " AND COALESCE(NULLIF(a.os, ''), r.os) = ?";
    binds.push(osParam);
    if (archParam) {
      sql += " AND COALESCE(NULLIF(a.arch, ''), r.arch) = ?";
      binds.push(archParam);
    }
  }
  sql += " LIMIT 1";

  const row = await c.env.DB.prepare(sql).bind(...binds).first<any>();

  if (!row || (row.status !== "published" && row.status !== "archived")) {
    return c.json(
      { error: "DOWNLOAD_UNAVAILABLE", message: "Versi atau pakej ini tidak tersedia untuk muat turun." },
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

  // Increment license token usage count if applicable
  if (access.mode === "token" && access.tokenId) {
    await c.env.DB.prepare("UPDATE download_access_tokens SET use_count = use_count + 1 WHERE id = ?")
      .bind(access.tokenId)
      .run();
  }

  // Record initiated event first, then mark completed once stream finishes
  const eventId = randomToken(12);
  await c.env.DB.prepare(
    `INSERT INTO download_events (id, product_id, release_id, artefact_id, version, channel, os, arch, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'initiated')`
  )
    .bind(eventId, row.product_id, row.id, row.artefact_id, row.version, row.channel, row.os, row.arch)
    .run();

  let bodyStream: ReadableStream = obj.body;
  try {
    const { readable, writable } = new TransformStream();
    const pipePromise = obj.body
      .pipeTo(writable)
      .then(async () => {
        await c.env.DB.prepare("UPDATE download_events SET status = 'completed' WHERE id = ?").bind(eventId).run();
      })
      .catch(async () => {
        await c.env.DB.prepare("UPDATE download_events SET status = 'failed' WHERE id = ?").bind(eventId).run();
      });
    if (c.executionCtx && typeof c.executionCtx.waitUntil === "function") {
      c.executionCtx.waitUntil(pipePromise);
    }
    bodyStream = readable;
  } catch {
    // Fallback if TransformStream piping isn't supported in a specific runtime
    await c.env.DB.prepare("UPDATE download_events SET status = 'completed' WHERE id = ?").bind(eventId).run();
  }

  const headers = new Headers();
  headers.set("Content-Type", row.content_type || "application/octet-stream");
  headers.set("Content-Disposition", `attachment; filename="${row.filename}"`);
  headers.set("Content-Length", String(obj.size));
  headers.set("ETag", obj.httpEtag);
  headers.set("X-Package-SHA256", row.sha256);
  headers.set("Cache-Control", product.download_policy === "public" ? "public, max-age=300" : "private, no-store");

  return new Response(bodyStream, { status: 200, headers });
});

// ===========================================================================
// 2. ADMIN AUTHENTICATION (/api/v1/admin/auth/...)
// ===========================================================================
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

// Overview Statistics — Consolidated & Product-Specific (zero fabricated numbers)
app.get("/api/v1/admin/overview", requireAdmin, async (c) => {
  const db = c.env.DB;
  const productFilter = c.req.query("product_id")?.trim() || "";

  const relWhere = productFilter ? "WHERE product_id = ?" : "";
  const relAnd = productFilter ? "AND product_id = ?" : "";
  const dlAnd = productFilter ? "AND product_id = ?" : "";
  const filterBind = productFilter ? [productFilter] : [];

  const productsCount = await db.prepare("SELECT COUNT(*) AS cnt FROM software_products WHERE status = 'active'").first<{ cnt: number }>();
  const publishedCount = await db.prepare(`SELECT COUNT(*) AS cnt FROM releases WHERE status = 'published' ${relAnd}`).bind(...filterBind).first<{ cnt: number }>();
  const draftCount = await db.prepare(`SELECT COUNT(*) AS cnt FROM releases WHERE status IN ('draft', 'ready') ${relAnd}`).bind(...filterBind).first<{ cnt: number }>();
  const completedDownloads = await db.prepare(`SELECT COUNT(*) AS cnt FROM download_events WHERE status = 'completed' ${dlAnd}`).bind(...filterBind).first<{ cnt: number }>();
  const initiatedDownloads = await db.prepare(`SELECT COUNT(*) AS cnt FROM download_events WHERE status IN ('initiated', 'completed') ${dlAnd}`).bind(...filterBind).first<{ cnt: number }>();
  const todayDownloads = await db.prepare(`SELECT COUNT(*) AS cnt FROM download_events WHERE status IN ('initiated', 'completed') AND date(created_at) = date('now') ${dlAnd}`).bind(...filterBind).first<{ cnt: number }>();
  const monthDownloads = await db.prepare(`SELECT COUNT(*) AS cnt FROM download_events WHERE status IN ('initiated', 'completed') AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now') ${dlAnd}`).bind(...filterBind).first<{ cnt: number }>();

  const storageBytes = productFilter
    ? await db
        .prepare(
          `SELECT COALESCE(SUM(a.file_size), 0) AS total
           FROM release_artefacts a
           JOIN releases r ON r.id = a.release_id
           WHERE a.upload_status = 'completed' AND r.product_id = ?`
        )
        .bind(productFilter)
        .first<{ total: number }>()
    : await db
        .prepare("SELECT COALESCE(SUM(file_size), 0) AS total FROM release_artefacts WHERE upload_status = 'completed'")
        .first<{ total: number }>();

  const { results: recentPublished } = await db
    .prepare(
      `SELECT r.id, r.product_id, p.name AS product_name, r.version, r.title, r.channel, r.os, r.arch, r.release_date, r.published_at
       FROM releases r
       JOIN software_products p ON p.id = r.product_id
       WHERE r.status = 'published' ${productFilter ? "AND r.product_id = ?" : ""}
       ORDER BY r.published_at DESC LIMIT 6`
    )
    .bind(...filterBind)
    .all<any>();

  const { results: productsSummary } = await db
    .prepare(
      `SELECT p.id, p.name, p.full_name, p.status, p.download_policy,
        (SELECT version FROM releases r WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable' ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC LIMIT 1) AS current_stable_version,
        (SELECT COUNT(*) FROM releases r WHERE r.product_id = p.id AND r.status = 'published') AS published_releases,
        (SELECT COUNT(*) FROM releases r WHERE r.product_id = p.id AND r.status IN ('draft', 'ready')) AS draft_releases,
        (SELECT COUNT(*) FROM download_events d WHERE d.product_id = p.id AND d.status IN ('initiated', 'completed')) AS total_downloads,
        (SELECT COUNT(*) FROM download_events d WHERE d.product_id = p.id AND d.status = 'completed') AS completed_downloads,
        (SELECT COALESCE(SUM(a.file_size), 0) FROM release_artefacts a JOIN releases r ON r.id = a.release_id WHERE r.product_id = p.id AND a.upload_status = 'completed') AS storage_bytes
       FROM software_products p
       ORDER BY CASE WHEN p.id = 'stim' THEN 0 WHEN p.id = 'stim-helper' THEN 1 ELSE 2 END, p.created_at ASC`
    )
    .all<any>();

  const { results: recentLogs } = await db
    .prepare("SELECT id, admin_username, action, target_type, target_id, details, result, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 10")
    .all<any>();

  return c.json({
    filter_product_id: productFilter || null,
    total_products: productsCount?.cnt ?? 0,
    published_releases: publishedCount?.cnt ?? 0,
    draft_releases: draftCount?.cnt ?? 0,
    total_downloads: initiatedDownloads?.cnt ?? 0,
    completed_downloads: completedDownloads?.cnt ?? 0,
    downloads_today: todayDownloads?.cnt ?? 0,
    downloads_month: monthDownloads?.cnt ?? 0,
    storage_bytes: storageBytes?.total ?? 0,
    latest_release: recentPublished[0] || null,
    recent_published: recentPublished,
    products_summary: productsSummary,
    recent_activities: recentLogs
  });
});

// Products Management (List, Create, Update, Archive/Deactivate, Logo Upload, License Tokens)
app.get("/api/v1/admin/products", requireAdmin, async (c) => {
  const apiBase = getEffectiveApiBase(c);
  const { results } = await c.env.DB.prepare(
    `SELECT p.*,
      (SELECT version FROM releases r WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable' ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC LIMIT 1) AS current_stable_version,
      (SELECT release_date FROM releases r WHERE r.product_id = p.id AND r.status = 'published' AND r.channel = 'stable' ORDER BY r.is_recommended DESC, r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.published_at DESC LIMIT 1) AS latest_release_date,
      (SELECT COUNT(*) FROM releases r WHERE r.product_id = p.id AND r.status = 'published') AS published_count,
      (SELECT COUNT(*) FROM releases r WHERE r.product_id = p.id AND r.status IN ('draft', 'ready')) AS draft_count,
      (SELECT COUNT(*) FROM download_events d WHERE d.product_id = p.id AND d.status IN ('initiated', 'completed')) AS download_count,
      (SELECT COALESCE(SUM(a.file_size), 0) FROM release_artefacts a JOIN releases r ON r.id = a.release_id WHERE r.product_id = p.id AND a.upload_status = 'completed') AS storage_bytes,
      (SELECT COUNT(*) FROM download_access_tokens t WHERE t.product_id = p.id AND t.is_active = 1) AS active_tokens_count
     FROM software_products p
     ORDER BY CASE WHEN p.id = 'stim' THEN 0 WHEN p.id = 'stim-helper' THEN 1 ELSE 2 END, p.created_at ASC`
  ).all<any>();

  return c.json({
    products: results.map((p) => formatProductRow(p, apiBase))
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

  const existing = await c.env.DB.prepare("SELECT id FROM software_products WHERE id = ?").bind(id).first();
  if (existing) {
    return c.json({ error: "DUPLICATE_PRODUCT", message: `Produk dengan ID '${id}' sudah wujud.` }, 409);
  }

  const policy = ["public", "authenticated", "licensed"].includes(String(body?.download_policy || ""))
    ? String(body.download_policy)
    : "public";

  await c.env.DB.prepare(
    `INSERT INTO software_products (
       id, name, full_name, slug, publisher, logo_url,
       description_ms, description_en,
       supported_os, supported_arch, channels, allowed_package_types,
       download_policy, install_notes_ms, install_notes_en,
       min_compatible_default, homepage_url, licensing_url, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
  )
    .bind(
      id,
      name,
      String(body?.full_name || name).trim(),
      id,
      String(body?.publisher || "CikguJayResources").trim(),
      String(body?.logo_url || "/assets/icons/favicon-192.png").trim(),
      String(body?.description_ms || "").trim(),
      String(body?.description_en || "").trim(),
      JSON.stringify(Array.isArray(body?.supported_os) && body.supported_os.length ? body.supported_os : ["windows"]),
      JSON.stringify(Array.isArray(body?.supported_arch) && body.supported_arch.length ? body.supported_arch : ["x64"]),
      JSON.stringify(Array.isArray(body?.channels) && body.channels.length ? body.channels : ["stable", "beta", "internal"]),
      JSON.stringify(Array.isArray(body?.allowed_package_types) && body.allowed_package_types.length ? body.allowed_package_types : ["exe", "msi", "zip", "dmg", "pkg"]),
      policy,
      String(body?.install_notes_ms || "").trim(),
      String(body?.install_notes_en || "").trim(),
      body?.min_compatible_default ? String(body.min_compatible_default).trim() : null,
      String(body?.homepage_url || "").trim(),
      String(body?.licensing_url || "").trim()
    )
    .run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.create",
    targetType: "software_product",
    targetId: id,
    details: `Produk ${name} (${id}) didaftarkan · dasar: ${policy}`,
    result: "success"
  });

  return c.json({ success: true, id }, 201);
});

app.patch("/api/v1/admin/products/:id", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);

  const existing = await c.env.DB.prepare("SELECT * FROM software_products WHERE id = ?").bind(id).first<any>();
  if (!existing) return c.json({ error: "NOT_FOUND", message: "Produk tidak ditemui." }, 404);

  const nextStatus = body?.status && ["active", "archived"].includes(body.status) ? body.status : existing.status;
  const nextPolicy =
    body?.download_policy && ["public", "authenticated", "licensed"].includes(body.download_policy)
      ? body.download_policy
      : existing.download_policy;

  await c.env.DB.prepare(
    `UPDATE software_products SET
       name = ?,
       full_name = ?,
       publisher = ?,
       logo_url = ?,
       description_ms = ?,
       description_en = ?,
       supported_os = ?,
       supported_arch = ?,
       channels = ?,
       allowed_package_types = ?,
       download_policy = ?,
       install_notes_ms = ?,
       install_notes_en = ?,
       min_compatible_default = ?,
       homepage_url = ?,
       licensing_url = ?,
       status = ?,
       updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      body?.name !== undefined ? String(body.name).trim() : existing.name,
      body?.full_name !== undefined ? String(body.full_name).trim() : existing.full_name,
      body?.publisher !== undefined ? String(body.publisher).trim() : existing.publisher,
      body?.logo_url !== undefined ? String(body.logo_url).trim() : existing.logo_url,
      body?.description_ms !== undefined ? String(body.description_ms).trim() : existing.description_ms,
      body?.description_en !== undefined ? String(body.description_en).trim() : existing.description_en,
      Array.isArray(body?.supported_os) && body.supported_os.length ? JSON.stringify(body.supported_os) : existing.supported_os,
      Array.isArray(body?.supported_arch) && body.supported_arch.length ? JSON.stringify(body.supported_arch) : existing.supported_arch,
      Array.isArray(body?.channels) && body.channels.length ? JSON.stringify(body.channels) : existing.channels,
      Array.isArray(body?.allowed_package_types) && body.allowed_package_types.length ? JSON.stringify(body.allowed_package_types) : existing.allowed_package_types,
      nextPolicy,
      body?.install_notes_ms !== undefined ? String(body.install_notes_ms).trim() : existing.install_notes_ms,
      body?.install_notes_en !== undefined ? String(body.install_notes_en).trim() : existing.install_notes_en,
      body?.min_compatible_default !== undefined ? (body.min_compatible_default ? String(body.min_compatible_default).trim() : null) : existing.min_compatible_default,
      body?.homepage_url !== undefined ? String(body.homepage_url).trim() : existing.homepage_url,
      body?.licensing_url !== undefined ? String(body.licensing_url).trim() : existing.licensing_url,
      nextStatus,
      id
    )
    .run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.update",
    targetType: "software_product",
    targetId: id,
    details: `Kemas kini produk ${id} (status: ${nextStatus}, dasar: ${nextPolicy})`,
    result: "success"
  });

  return c.json({ success: true, id });
});

// Prevent deleting products that already have releases
app.delete("/api/v1/admin/products/:id", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");

  const relCount = await c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM releases WHERE product_id = ?").bind(id).first<{ cnt: number }>();
  if (relCount && relCount.cnt > 0) {
    return c.json(
      {
        error: "PRODUCT_HAS_RELEASES",
        message: "Produk yang mempunyai keluaran tidak boleh dipadam. Sila arkib/nyahaktifkan produk ini."
      },
      409
    );
  }

  await c.env.DB.prepare("DELETE FROM software_products WHERE id = ?").bind(id).run();
  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.delete",
    targetType: "software_product",
    targetId: id,
    details: `Padam produk kosong ${id}`,
    result: "success"
  });
  return c.json({ success: true });
});

// Upload Product Logo to R2
app.post("/api/v1/admin/products/:id/logo", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");

  const prod = await c.env.DB.prepare("SELECT id FROM software_products WHERE id = ?").bind(id).first();
  if (!prod) return c.json({ error: "NOT_FOUND" }, 404);

  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ error: "FILE_REQUIRED", message: "Fail imej logo diperlukan." }, 400);
  }
  if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
    return c.json({ error: "FILE_TOO_LARGE", message: "Saiz logo maksimum ialah 2 MB." }, 400);
  }

  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!LOGO_EXTENSIONS.has(ext)) {
    return c.json({ error: "INVALID_LOGO_TYPE", message: "Hanya PNG, JPG, WEBP atau SVG dibenarkan." }, 400);
  }

  // Clear previous logos for this product
  const old = await c.env.STORAGE.list({ prefix: `logos/${id}/` });
  for (const obj of old.objects || []) {
    await c.env.STORAGE.delete(obj.key);
  }

  const key = `logos/${id}/logo.${ext}`;
  await c.env.STORAGE.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "image/png" }
  });

  const logoPath = `/api/v1/products/${encodeURIComponent(id)}/logo`;
  await c.env.DB.prepare("UPDATE software_products SET logo_url = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(logoPath, id)
    .run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.upload_logo",
    targetType: "software_product",
    targetId: id,
    details: `Muat naik logo baharu (${key})`,
    result: "success"
  });

  return c.json({ success: true, logo_url: `${getEffectiveApiBase(c)}${logoPath}` });
});

// Download Access / License Tokens per Product
app.get("/api/v1/admin/products/:id/tokens", requireAdmin, async (c) => {
  const productId = c.req.param("id");
  const { results } = await c.env.DB.prepare(
    `SELECT id, product_id, label, token_prefix, expires_at, max_uses, use_count, is_active, created_by, created_at
     FROM download_access_tokens
     WHERE product_id = ?
     ORDER BY created_at DESC`
  )
    .bind(productId)
    .all<any>();
  return c.json({ tokens: results });
});

app.post("/api/v1/admin/products/:id/tokens", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const productId = c.req.param("id");
  const body = await c.req.json().catch(() => null);

  const prod = await c.env.DB.prepare("SELECT id FROM software_products WHERE id = ?").bind(productId).first();
  if (!prod) return c.json({ error: "PRODUCT_NOT_FOUND" }, 404);

  const label = String(body?.label || "").trim();
  if (!label) return c.json({ error: "VALIDATION_ERROR", message: "Label rujukan lesen/sekolah diperlukan." }, 400);

  const rawToken = `CJR-${productId.toUpperCase()}-${randomToken(12).toUpperCase()}`;
  const tokenHash = await sha256Hex(rawToken);
  const tokenPrefix = rawToken.slice(0, 14) + "...";
  const tokenId = randomToken(12);
  const expiresAt = body?.expires_at ? String(body.expires_at).trim() : null;
  const maxUses = body?.max_uses ? Math.max(1, Number(body.max_uses)) : null;

  await c.env.DB.prepare(
    `INSERT INTO download_access_tokens (id, product_id, label, token_hash, token_prefix, expires_at, max_uses, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(tokenId, productId, label, tokenHash, tokenPrefix, expiresAt, maxUses, admin.username)
    .run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.create_access_token",
    targetType: "download_access_token",
    targetId: tokenId,
    details: `Token muat turun dicipta untuk ${productId} (${label})`,
    result: "success"
  });

  // Raw token is returned ONCE on creation; never stored in plaintext
  return c.json({ success: true, id: tokenId, token: rawToken, label, expires_at: expiresAt, max_uses: maxUses }, 201);
});

app.delete("/api/v1/admin/products/:id/tokens/:tokenId", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const productId = c.req.param("id");
  const tokenId = c.req.param("tokenId");

  await c.env.DB.prepare("UPDATE download_access_tokens SET is_active = 0 WHERE id = ? AND product_id = ?")
    .bind(tokenId, productId)
    .run();

  await logActivity(c.env.DB, {
    adminId: admin.adminId,
    adminUsername: admin.username,
    action: "product.revoke_access_token",
    targetType: "download_access_token",
    targetId: tokenId,
    details: `Nyahaktif token muat turun bagi ${productId}`,
    result: "success"
  });

  return c.json({ success: true });
});

// Releases List & Filtering (Multi-product aware + includes all platform artefacts)
app.get("/api/v1/admin/releases", requireAdmin, async (c) => {
  const productId = c.req.query("product_id");
  const status = c.req.query("status");
  const channel = c.req.query("channel");
  const os = c.req.query("os");
  const q = c.req.query("q")?.trim().toLowerCase();

  let sql = `
    SELECT r.*, p.name AS product_name, p.full_name AS product_full_name,
           ch.summary_ms, ch.summary_en, ch.new_features, ch.new_features_en,
           ch.improvements, ch.improvements_en, ch.bug_fixes, ch.bug_fixes_en,
           ch.security_updates, ch.security_updates_en, ch.known_issues, ch.known_issues_en,
           ch.compatibility_notes, ch.compatibility_notes_en,
           (SELECT COUNT(*) FROM download_events d WHERE d.release_id = r.id AND d.status IN ('initiated', 'completed')) AS download_count
    FROM releases r
    JOIN software_products p ON p.id = r.product_id
    LEFT JOIN changelogs ch ON ch.release_id = r.id
    WHERE 1=1
  `;
  const binds: any[] = [];
  if (productId) { sql += " AND r.product_id = ?"; binds.push(productId); }
  if (status) { sql += " AND r.status = ?"; binds.push(status); }
  if (channel) { sql += " AND r.channel = ?"; binds.push(channel); }
  if (os) { sql += " AND r.os = ?"; binds.push(os); }
  if (q) {
    sql += " AND (LOWER(r.version) LIKE ? OR LOWER(r.title) LIKE ? OR LOWER(p.name) LIKE ?)";
    binds.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  sql += " ORDER BY r.semver_major DESC, r.semver_minor DESC, r.semver_patch DESC, r.created_at DESC";
  const { results } = await c.env.DB.prepare(sql).bind(...binds).all<any>();
  const artMap = await fetchArtefactsMap(c.env.DB, results.map((r) => r.id));

  return c.json({
    releases: results.map((r) => {
      const arts = artMap.get(r.id) || [];
      const first = arts[0] || null;
      return {
        ...r,
        mandatory: r.mandatory === 1,
        is_recommended: r.is_recommended === 1,
        artefact_id: first ? first.id : null,
        filename: first ? first.filename : null,
        file_size: arts.reduce((s, a) => s + Number(a.file_size || 0), 0),
        sha256: first ? first.sha256 : null,
        signature_status: first ? first.signature_status : "pending",
        signature_format: first ? first.signature_format : "pending",
        artefacts: arts.map((a) => ({
          id: a.id,
          os: a.os || r.os,
          arch: a.arch || r.arch,
          package_label: a.package_label || `${(a.os || r.os).toUpperCase()} (${a.arch || r.arch})`,
          filename: a.filename,
          file_size: Number(a.file_size || 0),
          sha256: a.sha256,
          signature_status: a.signature_status,
          signature_format: a.signature_format,
          uploaded_at: a.uploaded_at
        })),
        new_features: parseJsonArray(r.new_features),
        new_features_en: parseJsonArray(r.new_features_en),
        improvements: parseJsonArray(r.improvements),
        improvements_en: parseJsonArray(r.improvements_en),
        bug_fixes: parseJsonArray(r.bug_fixes),
        bug_fixes_en: parseJsonArray(r.bug_fixes_en),
        security_updates: parseJsonArray(r.security_updates),
        security_updates_en: parseJsonArray(r.security_updates_en),
        known_issues: parseJsonArray(r.known_issues),
        known_issues_en: parseJsonArray(r.known_issues_en)
      };
    })
  });
});

// Create Draft Release (Validates product configuration server-side)
app.post("/api/v1/admin/releases", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const body = await c.req.json().catch(() => null);

  const productId = String(body?.product_id || "").trim();
  const product = await c.env.DB.prepare("SELECT * FROM software_products WHERE id = ?")
    .bind(productId)
    .first<any>();

  if (!product) {
    return c.json({ error: "PRODUCT_NOT_FOUND", message: "Produk perisian yang dipilih tidak sah." }, 400);
  }
  if (product.status !== "active") {
    return c.json({ error: "PRODUCT_INACTIVE", message: "Produk yang dinyahaktifkan tidak boleh mencipta keluaran baharu." }, 409);
  }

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

  const allowedOs = parseJsonArray(product.supported_os);
  const allowedArch = parseJsonArray(product.supported_arch || '["x64","arm64","universal"]');
  const allowedChannels = parseJsonArray(product.channels || '["stable","beta","internal"]');
  if (allowedOs.length && !allowedOs.includes(os)) {
    return c.json({ error: "UNSUPPORTED_OS", message: `OS '${os}' tidak dikonfigurasi untuk ${product.name}.` }, 400);
  }
  if (allowedArch.length && !allowedArch.includes(arch)) {
    return c.json({ error: "UNSUPPORTED_ARCH", message: `Arkitektur '${arch}' tidak dikonfigurasi untuk ${product.name}.` }, 400);
  }
  if (allowedChannels.length && !allowedChannels.includes(channel)) {
    return c.json({ error: "UNSUPPORTED_CHANNEL", message: `Saluran '${channel}' tidak dikonfigurasi untuk ${product.name}.` }, 400);
  }

  const dup = await c.env.DB.prepare(
    "SELECT id FROM releases WHERE product_id = ? AND version = ? AND os = ? AND arch = ? AND channel = ?"
  )
    .bind(productId, parsedVer.raw, os, arch, channel)
    .first();

  if (dup) {
    return c.json(
      { error: "DUPLICATE_RELEASE", message: `Versi ${product.name} v${parsedVer.raw} (${os}/${arch}/${channel}) sudah wujud.` },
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
        release_id, summary_ms, summary_en,
        new_features, new_features_en,
        improvements, improvements_en,
        bug_fixes, bug_fixes_en,
        security_updates, security_updates_en,
        known_issues, known_issues_en,
        compatibility_notes, compatibility_notes_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      releaseId,
      String(body?.summary_ms || ""),
      String(body?.summary_en || ""),
      JSON.stringify(Array.isArray(body?.new_features) ? body.new_features : []),
      JSON.stringify(Array.isArray(body?.new_features_en) ? body.new_features_en : []),
      JSON.stringify(Array.isArray(body?.improvements) ? body.improvements : []),
      JSON.stringify(Array.isArray(body?.improvements_en) ? body.improvements_en : []),
      JSON.stringify(Array.isArray(body?.bug_fixes) ? body.bug_fixes : []),
      JSON.stringify(Array.isArray(body?.bug_fixes_en) ? body.bug_fixes_en : []),
      JSON.stringify(Array.isArray(body?.security_updates) ? body.security_updates : []),
      JSON.stringify(Array.isArray(body?.security_updates_en) ? body.security_updates_en : []),
      JSON.stringify(Array.isArray(body?.known_issues) ? body.known_issues : []),
      JSON.stringify(Array.isArray(body?.known_issues_en) ? body.known_issues_en : []),
      String(body?.compatibility_notes || ""),
      String(body?.compatibility_notes_en || "")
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

  return c.json({ success: true, id: releaseId, product_id: productId, version: parsedVer.raw }, 201);
});

// Edit Release Metadata & Bilingual Changelog (with product ownership validation)
app.patch("/api/v1/admin/releases/:id", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);

  const existing = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(id).first<any>();
  if (!existing) return c.json({ error: "NOT_FOUND" }, 404);
  if (body?.product_id && body.product_id !== existing.product_id) {
    return c.json({ error: "PRODUCT_MISMATCH", message: "Tidak dibenarkan mengubah suai keluaran merentasi produk." }, 403);
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE releases SET
        title = COALESCE(?, title),
        classification = COALESCE(?, classification),
        min_compatible_version = ?,
        mandatory = COALESCE(?, mandatory),
        advisory_message = COALESCE(?, advisory_message),
        updated_at = datetime('now')
       WHERE id = ?`
    ).bind(
      body?.title ?? null,
      body?.classification ?? null,
      body?.min_compatible_version !== undefined ? body.min_compatible_version : existing.min_compatible_version,
      body?.mandatory !== undefined ? (body.mandatory ? 1 : 0) : null,
      body?.advisory_message !== undefined ? body.advisory_message : null,
      id
    ),
    c.env.DB.prepare(
      `UPDATE changelogs SET
        summary_ms = COALESCE(?, summary_ms),
        summary_en = COALESCE(?, summary_en),
        new_features = COALESCE(?, new_features),
        new_features_en = COALESCE(?, new_features_en),
        improvements = COALESCE(?, improvements),
        improvements_en = COALESCE(?, improvements_en),
        bug_fixes = COALESCE(?, bug_fixes),
        bug_fixes_en = COALESCE(?, bug_fixes_en),
        security_updates = COALESCE(?, security_updates),
        security_updates_en = COALESCE(?, security_updates_en),
        known_issues = COALESCE(?, known_issues),
        known_issues_en = COALESCE(?, known_issues_en),
        compatibility_notes = COALESCE(?, compatibility_notes),
        compatibility_notes_en = COALESCE(?, compatibility_notes_en),
        updated_at = datetime('now')
       WHERE release_id = ?`
    ).bind(
      body?.summary_ms ?? null,
      body?.summary_en ?? null,
      Array.isArray(body?.new_features) ? JSON.stringify(body.new_features) : null,
      Array.isArray(body?.new_features_en) ? JSON.stringify(body.new_features_en) : null,
      Array.isArray(body?.improvements) ? JSON.stringify(body.improvements) : null,
      Array.isArray(body?.improvements_en) ? JSON.stringify(body.improvements_en) : null,
      Array.isArray(body?.bug_fixes) ? JSON.stringify(body.bug_fixes) : null,
      Array.isArray(body?.bug_fixes_en) ? JSON.stringify(body.bug_fixes_en) : null,
      Array.isArray(body?.security_updates) ? JSON.stringify(body.security_updates) : null,
      Array.isArray(body?.security_updates_en) ? JSON.stringify(body.security_updates_en) : null,
      Array.isArray(body?.known_issues) ? JSON.stringify(body.known_issues) : null,
      Array.isArray(body?.known_issues_en) ? JSON.stringify(body.known_issues_en) : null,
      body?.compatibility_notes ?? null,
      body?.compatibility_notes_en ?? null,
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

// Upload Platform-Specific Package Artefact to Immutable R2 Path (Supports multiple packages per release)
app.post("/api/v1/admin/releases/:id/artefacts", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const releaseId = c.req.param("id");

  const rel = await c.env.DB.prepare(
    `SELECT r.*, p.allowed_package_types, p.supported_os, p.supported_arch
     FROM releases r
     JOIN software_products p ON p.id = r.product_id
     WHERE r.id = ?`
  )
    .bind(releaseId)
    .first<any>();

  if (!rel) return c.json({ error: "NOT_FOUND" }, 404);

  const form = await c.req.formData().catch(() => null);
  const assertedProduct = form?.get("product_id") ? String(form.get("product_id")).trim() : null;
  if (assertedProduct && assertedProduct !== rel.product_id) {
    return c.json({ error: "PRODUCT_MISMATCH", message: "Gagal: percubaan muat naik merentasi produk disekat." }, 403);
  }

  const file = form?.get("file");
  if (!file || !(file instanceof File)) {
    return c.json({ error: "FILE_REQUIRED", message: "Fail pakej perisian diperlukan." }, 400);
  }

  const artOs = String(form?.get("os") || rel.os).trim().toLowerCase();
  const artArch = String(form?.get("arch") || rel.arch).trim().toLowerCase();
  const packageLabel = String(form?.get("package_label") || "").trim();

  const allowedOs = parseJsonArray(rel.supported_os);
  const allowedArch = parseJsonArray(rel.supported_arch || '["x64","arm64","universal"]');
  if (allowedOs.length && !allowedOs.includes(artOs)) {
    return c.json({ error: "UNSUPPORTED_OS", message: `OS '${artOs}' tidak disokong untuk produk ini.` }, 400);
  }
  if (allowedArch.length && !allowedArch.includes(artArch)) {
    return c.json({ error: "UNSUPPORTED_ARCH", message: `Arkitektur '${artArch}' tidak disokong untuk produk ini.` }, 400);
  }

  // Prevent silently replacing an existing published package on the same (os, arch)
  if (rel.status === "published") {
    const existingForPlatform = await c.env.DB.prepare(
      `SELECT id FROM release_artefacts
       WHERE release_id = ? AND COALESCE(NULLIF(os, ''), ?) = ? AND COALESCE(NULLIF(arch, ''), ?) = ?
       LIMIT 1`
    )
      .bind(releaseId, rel.os, artOs, rel.arch, artArch)
      .first();
    if (existingForPlatform) {
      return c.json(
        {
          error: "IMMUTABLE_RELEASE",
          message: `Pakej untuk ${artOs}/${artArch} bagi keluaran yang sudah diterbitkan tidak boleh ditimpa. Sila cipta versi baharu.`
        },
        409
      );
    }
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

  const prodAllowedTypes = parseJsonArray(rel.allowed_package_types);
  if (prodAllowedTypes.length && !prodAllowedTypes.includes(safe.ext)) {
    return c.json(
      { error: "DISALLOWED_PRODUCT_FILE_TYPE", message: `Jenis fail .${safe.ext} tidak dibenarkan untuk produk ${rel.product_id}.` },
      400
    );
  }

  const storageKey = buildImmutableStorageKey(rel.product_id, rel.version, artOs, artArch, rel.channel, safe.filename);
  const existingKey = await c.env.DB.prepare("SELECT id FROM release_artefacts WHERE storage_key = ?").bind(storageKey).first();
  if (existingKey) {
    return c.json({ error: "IMMUTABLE_CONFLICT", message: "Laluan storan versi dan platform ini sudah wujud." }, 409);
  }

  const buf = await file.arrayBuffer();
  const checksum = await sha256Hex(buf);

  await c.env.STORAGE.put(storageKey, buf, {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
    customMetadata: {
      product_id: rel.product_id,
      version: rel.version,
      os: artOs,
      arch: artArch,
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
        os, arch, package_label, signature_format, signature_status, signature_value, upload_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`
    ).bind(
      artefactId,
      releaseId,
      storageKey,
      safe.filename,
      safe.ext,
      file.size,
      checksum,
      file.type || "application/octet-stream",
      artOs,
      artArch,
      packageLabel || `${artOs.toUpperCase()} (${artArch})`,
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
    details: `${rel.product_id} v${rel.version} [${artOs}/${artArch}] ${safe.filename} (${file.size} bytes, SHA-256: ${checksum.slice(0, 12)}...)`,
    result: "success"
  });

  return c.json(
    {
      success: true,
      artefact: {
        id: artefactId,
        os: artOs,
        arch: artArch,
        package_label: packageLabel || `${artOs.toUpperCase()} (${artArch})`,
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

// Controlled Lifecycle Transitions: publish, archive, withdraw, restore (Strictly scoped to product)
app.post("/api/v1/admin/releases/:id/status", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const action = String(body?.action || "").toLowerCase();

  const rel = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(id).first<any>();
  if (!rel) return c.json({ error: "NOT_FOUND" }, 404);
  if (body?.product_id && body.product_id !== rel.product_id) {
    return c.json({ error: "PRODUCT_MISMATCH", message: "Tindakan merentasi produk tidak dibenarkan." }, 403);
  }

  if (action === "publish") {
    const artefact = await c.env.DB.prepare(
      "SELECT id FROM release_artefacts WHERE release_id = ? AND upload_status = 'completed' LIMIT 1"
    )
      .bind(id)
      .first();

    if (!artefact) {
      return c.json(
        { error: "MISSING_ARTEFACT", message: "Tidak boleh terbit tanpa sekurang-kurangnya satu fail pakej perisian yang sah." },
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

  return c.json({ success: true, action, id, product_id: rel.product_id });
});

// Server-Side Independent Release Rollback (Never affects other products)
app.post("/api/v1/admin/releases/:id/rollback", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const problematicId = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const reason = String(body?.reason || "Isu keserasian atau ralat kritikal").trim();
  const advisory = String(body?.advisory || "").trim();
  const requestedRestoreId = body?.restore_release_id ? String(body.restore_release_id).trim() : null;

  const cur = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(problematicId).first<any>();
  if (!cur) return c.json({ error: "NOT_FOUND" }, 404);
  if (body?.product_id && body.product_id !== cur.product_id) {
    return c.json({ error: "PRODUCT_MISMATCH", message: "Rollback merentasi produk tidak dibenarkan." }, 403);
  }

  let prev: any = null;
  if (requestedRestoreId) {
    prev = await c.env.DB.prepare(
      `SELECT * FROM releases
       WHERE id = ? AND product_id = ? AND os = ? AND arch = ? AND channel = ?
         AND id != ? AND status IN ('published', 'archived')
       LIMIT 1`
    )
      .bind(requestedRestoreId, cur.product_id, cur.os, cur.arch, cur.channel, cur.id)
      .first<any>();
    if (!prev) {
      return c.json(
        { error: "INVALID_RESTORE_TARGET", message: "Versi sasaran pemulihan mestilah daripada produk, OS, arkitektur dan saluran yang sama." },
        400
      );
    }
  } else {
    prev = await c.env.DB.prepare(
      `SELECT * FROM releases
       WHERE product_id = ? AND os = ? AND arch = ? AND channel = ?
         AND id != ? AND status IN ('published', 'archived')
       ORDER BY semver_major DESC, semver_minor DESC, semver_patch DESC, published_at DESC
       LIMIT 1`
    )
      .bind(cur.product_id, cur.os, cur.arch, cur.channel, cur.id)
      .first<any>();
  }

  const stmts = [
    c.env.DB.prepare(
      "UPDATE releases SET is_recommended = 0 WHERE product_id = ? AND os = ? AND arch = ? AND channel = ?"
    ).bind(cur.product_id, cur.os, cur.arch, cur.channel),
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
    details: `[${cur.product_id}] Tarik balik v${cur.version}${prev ? ` & pulih v${prev.version}` : ""}. Sebab: ${reason}`,
    result: "success"
  });

  return c.json({
    success: true,
    product_id: cur.product_id,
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
  const expectedProduct = c.req.query("product_id");

  const rel = await c.env.DB.prepare("SELECT * FROM releases WHERE id = ?").bind(id).first<any>();
  if (!rel) return c.json({ error: "NOT_FOUND" }, 404);
  if (expectedProduct && expectedProduct !== rel.product_id) {
    return c.json({ error: "PRODUCT_MISMATCH" }, 403);
  }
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

// Product-Specific & Combined Download Analytics + CSV Export
app.get("/api/v1/admin/analytics", requireAdmin, async (c) => {
  const db = c.env.DB;
  const days = Math.min(365, Math.max(1, Number(c.req.query("days") || "30")));
  const productId = c.req.query("product_id")?.trim() || "";

  let where = `WHERE created_at >= datetime('now', '-${days} days')`;
  const binds: any[] = [];
  if (productId) {
    where += " AND product_id = ?";
    binds.push(productId);
  }

  const byProduct = await db
    .prepare(
      `SELECT d.product_id, COALESCE(p.name, d.product_id) AS product_name,
              SUM(CASE WHEN d.status IN ('initiated', 'completed') THEN 1 ELSE 0 END) AS total_requests,
              SUM(CASE WHEN d.status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
              SUM(CASE WHEN d.status = 'failed' THEN 1 ELSE 0 END) AS failed_count
       FROM download_events d
       LEFT JOIN software_products p ON p.id = d.product_id
       WHERE d.created_at >= datetime('now', '-${days} days')
       GROUP BY d.product_id
       ORDER BY total_requests DESC`
    )
    .all<any>();

  const byDay = await db
    .prepare(`SELECT date(created_at) AS day, COUNT(*) AS count FROM download_events ${where} AND status IN ('initiated', 'completed') GROUP BY date(created_at) ORDER BY day ASC`)
    .bind(...binds)
    .all();

  const byWeek = await db
    .prepare(`SELECT strftime('%Y-W%W', created_at) AS week, COUNT(*) AS count FROM download_events ${where} AND status IN ('initiated', 'completed') GROUP BY week ORDER BY week ASC`)
    .bind(...binds)
    .all();

  const byMonth = await db
    .prepare(`SELECT strftime('%Y-%m', created_at) AS month, COUNT(*) AS count FROM download_events ${where} AND status IN ('initiated', 'completed') GROUP BY month ORDER BY month ASC`)
    .bind(...binds)
    .all();

  const byVersion = await db
    .prepare(`SELECT product_id, version, channel, os, arch, COUNT(*) AS count FROM download_events ${where} AND status IN ('initiated', 'completed') GROUP BY product_id, version, channel, os, arch ORDER BY count DESC`)
    .bind(...binds)
    .all();

  const byOs = await db
    .prepare(`SELECT os, COUNT(*) AS count FROM download_events ${where} AND status IN ('initiated', 'completed') GROUP BY os ORDER BY count DESC`)
    .bind(...binds)
    .all();

  const byArch = await db
    .prepare(`SELECT arch, COUNT(*) AS count FROM download_events ${where} AND status IN ('initiated', 'completed') GROUP BY arch ORDER BY count DESC`)
    .bind(...binds)
    .all();

  const totals = await db
    .prepare(
      `SELECT
        SUM(CASE WHEN status IN ('initiated', 'completed') THEN 1 ELSE 0 END) AS initiated_total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_total,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_total
       FROM download_events ${where}`
    )
    .bind(...binds)
    .first<any>();

  return c.json({
    days,
    filter_product_id: productId || null,
    initiated_downloads: Number(totals?.initiated_total ?? 0),
    completed_downloads: Number(totals?.completed_total ?? 0),
    failed_downloads: Number(totals?.failed_total ?? 0),
    by_product: byProduct.results,
    daily: byDay.results,
    weekly: byWeek.results,
    monthly: byMonth.results,
    by_version: byVersion.results,
    by_os: byOs.results,
    by_arch: byArch.results
  });
});

app.get("/api/v1/admin/analytics/export.csv", requireAdmin, async (c) => {
  const productId = c.req.query("product_id")?.trim() || "";
  const sql = productId
    ? "SELECT product_id, version, channel, os, arch, status, COUNT(*) AS total, date(created_at) AS date FROM download_events WHERE product_id = ? GROUP BY product_id, version, channel, os, arch, status, date(created_at) ORDER BY date DESC"
    : "SELECT product_id, version, channel, os, arch, status, COUNT(*) AS total, date(created_at) AS date FROM download_events GROUP BY product_id, version, channel, os, arch, status, date(created_at) ORDER BY date DESC";

  const { results } = productId
    ? await c.env.DB.prepare(sql).bind(productId).all<any>()
    : await c.env.DB.prepare(sql).all<any>();

  const header = "product_id,version,channel,os,arch,status,total,date";
  const rows = results.map((r) => `${r.product_id},${r.version},${r.channel},${r.os},${r.arch},${r.status},${r.total},${r.date}`);
  const csv = [header, ...rows].join("\n");

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cjr-download-analytics${productId ? `-${productId}` : ""}.csv"`
    }
  });
});

// Storage Management (Multi-product breakdown)
app.get("/api/v1/admin/storage", requireAdmin, async (c) => {
  const productId = c.req.query("product_id")?.trim() || "";
  const sql = `
    SELECT a.*, r.product_id, p.name AS product_name, r.version, r.channel,
           COALESCE(NULLIF(a.os, ''), r.os) AS os,
           COALESCE(NULLIF(a.arch, ''), r.arch) AS arch,
           r.status AS release_status
    FROM release_artefacts a
    JOIN releases r ON r.id = a.release_id
    JOIN software_products p ON p.id = r.product_id
    ${productId ? "WHERE r.product_id = ?" : ""}
    ORDER BY a.uploaded_at DESC
  `;
  const { results } = productId
    ? await c.env.DB.prepare(sql).bind(productId).all<any>()
    : await c.env.DB.prepare(sql).all<any>();

  const byProductMap = new Map<string, { product_id: string; product_name: string; packages: number; bytes: number }>();
  let totalBytes = 0;
  for (const r of results) {
    const size = Number(r.file_size || 0);
    totalBytes += size;
    const cur = byProductMap.get(r.product_id) || {
      product_id: r.product_id,
      product_name: r.product_name,
      packages: 0,
      bytes: 0
    };
    cur.packages += 1;
    cur.bytes += size;
    byProductMap.set(r.product_id, cur);
  }

  return c.json({
    total_packages: results.length,
    total_bytes: totalBytes,
    by_product: Array.from(byProductMap.values()),
    packages: results
  });
});

app.delete("/api/v1/admin/storage/:artefactId", requireAdmin, async (c) => {
  const denied = requireWriteRole(c);
  if (denied) return denied;
  const admin = c.get("admin")!;
  const artefactId = c.req.param("artefactId");
  const expectedProduct = c.req.query("product_id");

  const row = await c.env.DB.prepare(
    `SELECT a.*, r.product_id, r.status AS release_status, r.version
     FROM release_artefacts a
     JOIN releases r ON r.id = a.release_id
     WHERE a.id = ?`
  )
    .bind(artefactId)
    .first<any>();

  if (!row) return c.json({ error: "NOT_FOUND" }, 404);
  if (expectedProduct && expectedProduct !== row.product_id) {
    return c.json({ error: "PRODUCT_MISMATCH" }, 403);
  }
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
    details: `[${row.product_id}] Padam fail ${row.filename} (v${row.version})`,
    result: "success"
  });

  return c.json({ success: true });
});

// Activity Logs
app.get("/api/v1/admin/logs", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, admin_username, action, target_type, target_id, details, result, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 120"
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

// Register SAM (STiM Across Malaysia) Public & Admin Routes
registerSamRoutes(app, {
  requireAdmin,
  requireWriteRole,
  resolveAdminSession,
  getEffectiveApiBase,
  logActivity
});

// Register STiM Central Licensing System Routes (Admin + /activate Portal + Desktop Offline API)
registerLicensingRoutes(app, {
  requireAdmin,
  requireWriteRole,
  getClientIp,
  getEffectiveApiBase,
  logActivity
});

export default app;
