/**
 * ============================================================================
 * CikguJayResources — SAM (STiM Across Malaysia) API Module
 * Public Billboard, Public School Directory, R2 Logo Streaming,
 * and Admin School Management + Billboard Settings.
 * ============================================================================
 */

import type { Hono } from "hono";
import { randomToken } from "./security";

const VALID_CATEGORIES = new Set(["SK", "SMK", "SJKC", "SJKT", "SRA", "Lain-lain"]);
const VALID_LOGO_EXTS = new Set(["png", "jpg", "jpeg", "webp", "svg"]);
const VALID_ORDERS = new Set(["alphabetical", "newest", "state", "featured_first", "custom"]);
const VALID_MODES = new Set(["logo_only", "logo_and_name"]);

export function normalizeSchoolName(name: string): string {
  return String(name || "")
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function normalizeCategory(raw: string): string {
  const s = String(raw || "").trim().toUpperCase();
  if (s === "SK" || s.startsWith("SEKOLAH KEBANGSAAN")) return "SK";
  if (s === "SMK" || s.startsWith("SEKOLAH MENENGAH")) return "SMK";
  if (s === "SJKC" || s === "SJK(C)") return "SJKC";
  if (s === "SJKT" || s === "SJK(T)") return "SJKT";
  if (s === "SRA" || s.includes("ISLAM") || s.includes("AGAMA") || s.includes("ARAB")) return "SRA";
  if (VALID_CATEGORIES.has(String(raw || "").trim())) return String(raw).trim();
  return "Lain-lain";
}

function guessCategoryFromName(name: string): string {
  const up = String(name || "").trim().toUpperCase();
  if (up.startsWith("SMK ") || up.startsWith("SEKOLAH MENENGAH")) return "SMK";
  if (up.startsWith("SJKC") || up.startsWith("SJK(C)")) return "SJKC";
  if (up.startsWith("SJKT") || up.startsWith("SJK(T)")) return "SJKT";
  if (up.startsWith("SRA ") || up.startsWith("SRII") || up.includes("ISLAM") || up.includes("AGAMA")) return "SRA";
  if (up.startsWith("SK ") || up.startsWith("SEKOLAH KEBANGSAAN")) return "SK";
  return "Lain-lain";
}

function sanitizeWebsiteUrl(raw: string): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s.startsWith("http://") || s.startsWith("https://") ? s : `https://${s}`);
    if (u.protocol === "http:" || u.protocol === "https:") return u.toString();
  } catch {
    return "";
  }
  return "";
}

function validateImageBytes(ext: string, buf: ArrayBuffer): boolean {
  const b = new Uint8Array(buf);
  if (b.length < 4) return false;
  if (ext === "png") return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (ext === "jpg" || ext === "jpeg") return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === "webp") {
    return (
      b.length >= 12 &&
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
    );
  }
  if (ext === "svg") {
    const head = new TextDecoder().decode(b.slice(0, 512)).toLowerCase();
    return head.includes("<svg") && !head.includes("<script") && !head.includes("javascript:");
  }
  return false;
}

function contentTypeForExt(ext: string): string {
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "svg") return "image/svg+xml";
  return "application/octet-stream";
}

function csvEscape(val: unknown): string {
  const str = String(val ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatSchoolPublic(row: any, apiBase: string) {
  const base = apiBase.replace(/\/$/, "");
  const logoUrl =
    row.logo_url && row.logo_url.startsWith("/api/") && base
      ? `${base}${row.logo_url}`
      : row.logo_url || "";
  return {
    id: row.id,
    full_name: row.full_name,
    school_code: row.school_code || "",
    category: row.category || "SK",
    state: row.state || "",
    district: row.district || "",
    logo_url: logoUrl,
    logo_verified: row.logo_verified === 1,
    website_url: row.website_url || "",
    is_featured: row.is_featured === 1
  };
}

function formatSchoolAdmin(row: any, apiBase: string) {
  return {
    ...formatSchoolPublic(row, apiBase),
    logo_key: row.logo_key || null,
    logo_source_note: row.logo_source_note || "",
    registration_date: row.registration_date || null,
    status: row.status || "published",
    sort_order: Number(row.sort_order ?? 0),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function formatSettings(row: any) {
  return {
    enabled: row ? row.enabled === 1 : true,
    speed_seconds: row ? Number(row.speed_seconds || 45) : 45,
    display_order: row?.display_order || "alphabetical",
    display_mode: row?.display_mode || "logo_and_name",
    show_state: row ? row.show_state === 1 : true,
    featured_only: row ? row.featured_only === 1 : false,
    section_title_ms: row?.section_title_ms || "SAM",
    section_title_en: row?.section_title_en || "SAM",
    section_subtitle_ms: row?.section_subtitle_ms || "Dipercayai warga pendidik di seluruh Malaysia.",
    section_subtitle_en: row?.section_subtitle_en || "Trusted by educators across Malaysia.",
    updated_at: row?.updated_at || null
  };
}

function orderSql(displayOrder: string): string {
  switch (displayOrder) {
    case "newest":
      return "created_at DESC, full_name ASC";
    case "state":
      return "state ASC, district ASC, full_name ASC";
    case "featured_first":
      return "is_featured DESC, sort_order ASC, full_name ASC";
    case "custom":
      return "sort_order ASC, full_name ASC";
    case "alphabetical":
    default:
      return "full_name COLLATE NOCASE ASC";
  }
}

export interface SamDeps {
  requireAdmin: any;
  requireWriteRole: (c: any) => Response | null;
  resolveAdminSession: (c: any) => Promise<any | null>;
  getEffectiveApiBase: (c: any) => string;
  logActivity: (db: D1Database, params: any) => Promise<void>;
}

export function registerSamRoutes(app: Hono<any>, deps: SamDeps) {
  const { requireAdmin, requireWriteRole, resolveAdminSession, getEffectiveApiBase, logActivity } = deps;

  // =========================================================================
  // 1. PUBLIC SAM ENDPOINTS (/api/v1/sam/...)
  // =========================================================================

  // GET /api/v1/sam/billboard — Homepage billboard payload + settings + live published count
  app.get("/api/v1/sam/billboard", async (c) => {
    const db = c.env.DB;
    const apiBase = getEffectiveApiBase(c);

    const settingsRow = await db.prepare("SELECT * FROM sam_settings WHERE id = 1").first<any>();
    const settings = formatSettings(settingsRow);

    const stats = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_published,
           COUNT(DISTINCT NULLIF(TRIM(state), '')) AS states_count
         FROM sam_schools
         WHERE status = 'published'`
      )
      .first<{ total_published: number; states_count: number }>();

    const where = settings.featured_only
      ? "WHERE status = 'published' AND is_featured = 1"
      : "WHERE status = 'published'";

    const { results } = await db
      .prepare(`SELECT * FROM sam_schools ${where} ORDER BY ${orderSql(settings.display_order)}`)
      .all<any>();

    c.header("Cache-Control", "public, max-age=30");
    return c.json({
      settings,
      total_published: Number(stats?.total_published ?? 0),
      states_count: Number(stats?.states_count ?? 0),
      schools: results.map((r: any) => formatSchoolPublic(r, apiBase))
    });
  });

  // GET /api/v1/sam/schools — Public directory with search, state/district/category filters & facets
  app.get("/api/v1/sam/schools", async (c) => {
    const db = c.env.DB;
    const apiBase = getEffectiveApiBase(c);
    const q = c.req.query("q")?.trim().toLowerCase() || "";
    const state = c.req.query("state")?.trim() || "";
    const district = c.req.query("district")?.trim() || "";
    const category = c.req.query("category")?.trim() || "";
    const sort = c.req.query("sort")?.trim() || "alpha_asc";

    // Always compute global published facets for filter dropdowns
    const { results: allPub } = await db
      .prepare("SELECT state, district, category FROM sam_schools WHERE status = 'published'")
      .all<any>();

    const statesSet = new Set<string>();
    const categoriesSet = new Set<string>();
    const districtsByState: Record<string, string[]> = {};
    const allDistrictsSet = new Set<string>();

    for (const row of allPub) {
      if (row.state) statesSet.add(row.state);
      if (row.category) categoriesSet.add(row.category);
      if (row.district) {
        allDistrictsSet.add(row.district);
        if (row.state) {
          if (!districtsByState[row.state]) districtsByState[row.state] = [];
          if (!districtsByState[row.state].includes(row.district)) {
            districtsByState[row.state].push(row.district);
          }
        }
      }
    }
    Object.keys(districtsByState).forEach((k) => districtsByState[k].sort((a, b) => a.localeCompare(b)));

    let sql = "SELECT * FROM sam_schools WHERE status = 'published'";
    const binds: any[] = [];
    if (q) {
      sql += " AND (LOWER(full_name) LIKE ? OR LOWER(school_code) LIKE ? OR LOWER(district) LIKE ? OR LOWER(state) LIKE ?)";
      binds.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (state) {
      sql += " AND state = ?";
      binds.push(state);
    }
    if (district) {
      sql += " AND district = ?";
      binds.push(district);
    }
    if (category) {
      sql += " AND category = ?";
      binds.push(category);
    }

    const orderClause =
      sort === "alpha_desc"
        ? "full_name COLLATE NOCASE DESC"
        : sort === "state_asc"
        ? "state ASC, district ASC, full_name COLLATE NOCASE ASC"
        : "full_name COLLATE NOCASE ASC";

    sql += ` ORDER BY ${orderClause}`;

    const { results } = await db.prepare(sql).bind(...binds).all<any>();

    c.header("Cache-Control", "public, max-age=30");
    return c.json({
      total_published: allPub.length,
      filtered_total: results.length,
      states_count: statesSet.size,
      districts_count: allDistrictsSet.size,
      facets: {
        states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
        districts: Array.from(allDistrictsSet).sort((a, b) => a.localeCompare(b)),
        districts_by_state: districtsByState,
        categories: Array.from(categoriesSet).sort((a, b) => a.localeCompare(b))
      },
      schools: results.map((r: any) => formatSchoolPublic(r, apiBase))
    });
  });

  // GET /api/v1/sam/logos/:id — Streams verified school logo from R2 (blocks hidden schools unless admin)
  app.get("/api/v1/sam/logos/:id", async (c) => {
    const id = c.req.param("id");
    const row = await c.env.DB.prepare("SELECT id, status, logo_key FROM sam_schools WHERE id = ?")
      .bind(id)
      .first<any>();

    if (!row || !row.logo_key) {
      return c.json({ error: "LOGO_NOT_FOUND" }, 404);
    }

    if (row.status !== "published") {
      const admin = await resolveAdminSession(c);
      if (!admin) {
        return c.json({ error: "LOGO_UNAVAILABLE" }, 404);
      }
    }

    const obj = await c.env.STORAGE.get(row.logo_key);
    if (!obj) {
      return c.json({ error: "LOGO_MISSING" }, 404);
    }

    const ext = (row.logo_key.split(".").pop() || "png").toLowerCase();
    const headers = new Headers();
    headers.set("Content-Type", obj.httpMetadata?.contentType || contentTypeForExt(ext));
    headers.set(
      "Cache-Control",
      row.status === "published" ? "public, max-age=31536000, immutable" : "private, no-store"
    );
    return new Response(obj.body, { status: 200, headers });
  });

  // =========================================================================
  // 2. ADMIN SAM ENDPOINTS (/api/v1/admin/sam/...)
  // =========================================================================

  app.get("/api/v1/admin/sam/overview", requireAdmin, async (c) => {
    const db = c.env.DB;
    const stats = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_schools,
           SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_schools,
           SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END) AS hidden_schools,
           SUM(CASE WHEN logo_verified = 0 OR logo_url = '' THEN 1 ELSE 0 END) AS unverified_logos,
           COUNT(DISTINCT NULLIF(TRIM(state), '')) AS states_represented
         FROM sam_schools`
      )
      .first<any>();

    const { results: byState } = await db
      .prepare(
        `SELECT state, COUNT(*) AS count
         FROM sam_schools
         WHERE TRIM(state) != ''
         GROUP BY state
         ORDER BY count DESC, state ASC`
      )
      .all<any>();

    return c.json({
      total_schools: Number(stats?.total_schools ?? 0),
      published_schools: Number(stats?.published_schools ?? 0),
      hidden_schools: Number(stats?.hidden_schools ?? 0),
      unverified_logos: Number(stats?.unverified_logos ?? 0),
      states_represented: Number(stats?.states_represented ?? 0),
      states_breakdown: byState
    });
  });

  app.get("/api/v1/admin/sam/schools", requireAdmin, async (c) => {
    const db = c.env.DB;
    const apiBase = getEffectiveApiBase(c);
    const q = c.req.query("q")?.trim().toLowerCase() || "";
    const state = c.req.query("state")?.trim() || "";
    const category = c.req.query("category")?.trim() || "";
    const status = c.req.query("status")?.trim() || "";
    const logoVerified = c.req.query("logo_verified")?.trim() || "";

    let sql = "SELECT * FROM sam_schools WHERE 1=1";
    const binds: any[] = [];
    if (q) {
      sql += " AND (LOWER(full_name) LIKE ? OR LOWER(school_code) LIKE ? OR LOWER(district) LIKE ? OR LOWER(state) LIKE ?)";
      binds.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (state) { sql += " AND state = ?"; binds.push(state); }
    if (category) { sql += " AND category = ?"; binds.push(category); }
    if (status) { sql += " AND status = ?"; binds.push(status); }
    if (logoVerified === "0") { sql += " AND (logo_verified = 0 OR logo_url = '')"; }
    if (logoVerified === "1") { sql += " AND logo_verified = 1 AND logo_url != ''"; }

    sql += " ORDER BY sort_order ASC, full_name COLLATE NOCASE ASC";
    const { results } = await db.prepare(sql).bind(...binds).all<any>();

    const overview = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_schools,
           SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_schools,
           SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END) AS hidden_schools,
           SUM(CASE WHEN logo_verified = 0 OR logo_url = '' THEN 1 ELSE 0 END) AS unverified_logos,
           COUNT(DISTINCT NULLIF(TRIM(state), '')) AS states_represented
         FROM sam_schools`
      )
      .first<any>();

    const settingsRow = await db.prepare("SELECT * FROM sam_settings WHERE id = 1").first<any>();

    return c.json({
      overview: {
        total_schools: Number(overview?.total_schools ?? 0),
        published_schools: Number(overview?.published_schools ?? 0),
        hidden_schools: Number(overview?.hidden_schools ?? 0),
        unverified_logos: Number(overview?.unverified_logos ?? 0),
        states_represented: Number(overview?.states_represented ?? 0)
      },
      settings: formatSettings(settingsRow),
      schools: results.map((r: any) => formatSchoolAdmin(r, apiBase))
    });
  });

  // Create School (with duplicate detection)
  app.post("/api/v1/admin/sam/schools", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => null);

    const fullName = String(body?.full_name || "").trim().replace(/\s+/g, " ");
    const state = String(body?.state || "").trim();
    const district = String(body?.district || "").trim();
    const schoolCode = String(body?.school_code || "").trim().toUpperCase();
    const category = body?.category ? normalizeCategory(body.category) : guessCategoryFromName(fullName);
    const websiteUrl = sanitizeWebsiteUrl(body?.website_url || "");
    const registrationDate = body?.registration_date ? String(body.registration_date).trim() : null;
    const status = body?.status === "hidden" ? "hidden" : "published";
    const isFeatured = body?.is_featured ? 1 : 0;

    if (fullName.length < 3 || !state) {
      return c.json({ error: "VALIDATION_ERROR", message: "Nama penuh sekolah (>=3 aksara) dan negeri diperlukan." }, 400);
    }

    const norm = normalizeSchoolName(fullName);
    const dup = await c.env.DB.prepare(
      `SELECT id, full_name FROM sam_schools
       WHERE (normalized_name = ? AND LOWER(state) = LOWER(?))
          OR (? != '' AND UPPER(school_code) = ?)`
    )
      .bind(norm, state, schoolCode, schoolCode)
      .first<any>();

    if (dup) {
      return c.json(
        { error: "DUPLICATE_SCHOOL", message: `Rekod sekolah '${dup.full_name}' sudah wujud dalam pangkalan data SAM.` },
        409
      );
    }

    const id = `sam-${randomToken(6)}`;
    const maxOrder = await c.env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM sam_schools").first<{ m: number }>();

    await c.env.DB.prepare(
      `INSERT INTO sam_schools (
        id, full_name, normalized_name, school_code, category, state, district,
        logo_key, logo_url, logo_verified, logo_source_note, website_url,
        registration_date, status, is_featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '', 0, 'Menunggu pengesahan logo rasmi', ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        fullName,
        norm,
        schoolCode,
        category,
        state,
        district,
        websiteUrl,
        registrationDate,
        status,
        isFeatured,
        Number(maxOrder?.m ?? 0) + 1
      )
      .run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.create",
      targetType: "sam_school",
      targetId: id,
      details: `${fullName} (${state}) [${status}]`,
      result: "success"
    });

    const created = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    return c.json({ success: true, school: formatSchoolAdmin(created, getEffectiveApiBase(c)) }, 201);
  });

  // Update School
  app.patch("/api/v1/admin/sam/schools/:id", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => null);

    const existing = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    if (!existing) return c.json({ error: "NOT_FOUND", message: "Sekolah tidak ditemui." }, 404);

    const fullName = body?.full_name !== undefined ? String(body.full_name).trim().replace(/\s+/g, " ") : existing.full_name;
    const state = body?.state !== undefined ? String(body.state).trim() : existing.state;
    const district = body?.district !== undefined ? String(body.district).trim() : existing.district;
    const schoolCode = body?.school_code !== undefined ? String(body.school_code).trim().toUpperCase() : existing.school_code;
    const category = body?.category !== undefined ? normalizeCategory(body.category) : existing.category;
    const websiteUrl = body?.website_url !== undefined ? sanitizeWebsiteUrl(body.website_url) : existing.website_url;
    const registrationDate = body?.registration_date !== undefined ? (body.registration_date ? String(body.registration_date).trim() : null) : existing.registration_date;
    const status = body?.status && ["published", "hidden"].includes(body.status) ? body.status : existing.status;
    const isFeatured = body?.is_featured !== undefined ? (body.is_featured ? 1 : 0) : existing.is_featured;
    const sortOrder = body?.sort_order !== undefined ? Number(body.sort_order) : existing.sort_order;
    const logoVerified = body?.logo_verified !== undefined ? (body.logo_verified ? 1 : 0) : existing.logo_verified;
    const logoNote = body?.logo_source_note !== undefined ? String(body.logo_source_note).trim() : existing.logo_source_note;

    if (fullName.length < 3 || !state) {
      return c.json({ error: "VALIDATION_ERROR", message: "Nama penuh sekolah dan negeri diperlukan." }, 400);
    }

    const norm = normalizeSchoolName(fullName);
    const dup = await c.env.DB.prepare(
      `SELECT id, full_name FROM sam_schools
       WHERE id != ? AND (
         (normalized_name = ? AND LOWER(state) = LOWER(?))
         OR (? != '' AND UPPER(school_code) = ?)
       )`
    )
      .bind(id, norm, state, schoolCode, schoolCode)
      .first<any>();

    if (dup) {
      return c.json({ error: "DUPLICATE_SCHOOL", message: `Bertindih dengan rekod sedia ada: ${dup.full_name}.` }, 409);
    }

    await c.env.DB.prepare(
      `UPDATE sam_schools SET
         full_name = ?, normalized_name = ?, school_code = ?, category = ?,
         state = ?, district = ?, website_url = ?, registration_date = ?,
         status = ?, is_featured = ?, sort_order = ?,
         logo_verified = ?, logo_source_note = ?,
         updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        fullName, norm, schoolCode, category,
        state, district, websiteUrl, registrationDate,
        status, isFeatured, sortOrder,
        logoVerified, logoNote,
        id
      )
      .run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.update",
      targetType: "sam_school",
      targetId: id,
      details: `Kemas kini ${fullName} (${state}) [${status}]`,
      result: "success"
    });

    const updated = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    return c.json({ success: true, school: formatSchoolAdmin(updated, getEffectiveApiBase(c)) });
  });

  // Upload or Replace School Logo to R2
  app.post("/api/v1/admin/sam/schools/:id/logo", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");

    const school = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    if (!school) return c.json({ error: "NOT_FOUND", message: "Sekolah tidak ditemui." }, 404);

    const form = await c.req.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || !(file instanceof File)) {
      return c.json({ error: "FILE_REQUIRED", message: "Fail imej logo sekolah diperlukan." }, 400);
    }
    if (file.size <= 0 || file.size > 2 * 1024 * 1024) {
      return c.json({ error: "FILE_TOO_LARGE", message: "Saiz fail logo maksimum ialah 2 MB." }, 400);
    }

    const baseName = (file.name.split(/[\\/]/).pop() || "logo.png").replace(/[^A-Za-z0-9._-]/g, "_");
    const ext = (baseName.split(".").pop() || "").toLowerCase();
    if (!VALID_LOGO_EXTS.has(ext)) {
      return c.json({ error: "INVALID_LOGO_TYPE", message: "Hanya PNG, JPG, JPEG, WEBP atau SVG dibenarkan." }, 400);
    }

    const buf = await file.arrayBuffer();
    if (!validateImageBytes(ext, buf)) {
      return c.json({ error: "INVALID_IMAGE_CONTENT", message: "Kandungan fail tidak sepadan dengan format imej yang sah." }, 400);
    }

    const newKey = `sam/logos/${id}/${baseName}`;
    if (school.logo_key && school.logo_key !== newKey) {
      await c.env.STORAGE.delete(school.logo_key);
    }

    await c.env.STORAGE.put(newKey, buf, {
      httpMetadata: { contentType: contentTypeForExt(ext) },
      customMetadata: { school_id: id, school_name: school.full_name }
    });

    const versionStamp = Date.now();
    const logoUrl = `/api/v1/sam/logos/${encodeURIComponent(id)}?v=${versionStamp}`;
    const note = form?.get("logo_source_note") ? String(form.get("logo_source_note")).trim() : "Dimuat naik oleh pentadbir";

    await c.env.DB.prepare(
      `UPDATE sam_schools
       SET logo_key = ?, logo_url = ?, logo_verified = 1, logo_source_note = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(newKey, logoUrl, note, id)
      .run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.upload_logo",
      targetType: "sam_school",
      targetId: id,
      details: `Muat naik logo rasmi ${school.full_name} (${baseName}, ${file.size} bytes)`,
      result: "success"
    });

    const apiBase = getEffectiveApiBase(c);
    return c.json({
      success: true,
      logo_url: `${apiBase}${logoUrl}`,
      logo_verified: true
    });
  });

  // Delete School (with R2 logo cleanup)
  app.delete("/api/v1/admin/sam/schools/:id", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");

    const school = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    if (!school) return c.json({ error: "NOT_FOUND" }, 404);

    if (school.logo_key) {
      await c.env.STORAGE.delete(school.logo_key);
    }
    await c.env.DB.prepare("DELETE FROM sam_schools WHERE id = ?").bind(id).run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.delete",
      targetType: "sam_school",
      targetId: id,
      details: `Padam rekod sekolah ${school.full_name}`,
      result: "success"
    });

    return c.json({ success: true });
  });

  // Bulk Manage Schools (publish, hide, feature, unfeature, delete)
  app.post("/api/v1/admin/sam/schools/bulk", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => null);
    const action = String(body?.action || "").toLowerCase();
    const ids = Array.isArray(body?.ids) ? body.ids.map(String).filter(Boolean).slice(0, 200) : [];

    if (!ids.length || !["publish", "hide", "feature", "unfeature", "delete"].includes(action)) {
      return c.json({ error: "VALIDATION_ERROR", message: "Tindakan pukal dan senarai ID sekolah diperlukan." }, 400);
    }

    const placeholders = ids.map(() => "?").join(",");

    if (action === "delete") {
      const { results: rows } = await c.env.DB.prepare(`SELECT id, logo_key FROM sam_schools WHERE id IN (${placeholders})`)
        .bind(...ids)
        .all<any>();
      for (const r of rows) {
        if (r.logo_key) await c.env.STORAGE.delete(r.logo_key);
      }
      await c.env.DB.prepare(`DELETE FROM sam_schools WHERE id IN (${placeholders})`).bind(...ids).run();
    } else if (action === "publish" || action === "hide") {
      const nextStatus = action === "publish" ? "published" : "hidden";
      await c.env.DB.prepare(`UPDATE sam_schools SET status = ?, updated_at = datetime('now') WHERE id IN (${placeholders})`)
        .bind(nextStatus, ...ids)
        .run();
    } else if (action === "feature" || action === "unfeature") {
      const feat = action === "feature" ? 1 : 0;
      await c.env.DB.prepare(`UPDATE sam_schools SET is_featured = ?, updated_at = datetime('now') WHERE id IN (${placeholders})`)
        .bind(feat, ...ids)
        .run();
    }

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: `sam.school.bulk_${action}`,
      targetType: "sam_school",
      details: `Tindakan pukal '${action}' ke atas ${ids.length} sekolah`,
      result: "success"
    });

    return c.json({ success: true, action, affected: ids.length });
  });

  // Bulk Import Schools (validated JSON rows parsed from CSV or Excel in Admin UI)
  app.post("/api/v1/admin/sam/schools/import", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => null);
    const rows = Array.isArray(body?.rows) ? body.rows.slice(0, 500) : [];

    if (!rows.length) {
      return c.json({ error: "VALIDATION_ERROR", message: "Tiada baris data sekolah ditemui dalam fail import." }, 400);
    }

    const { results: existing } = await c.env.DB.prepare("SELECT normalized_name, state, school_code FROM sam_schools").all<any>();
    const existingPair = new Set<string>(existing.map((r: any) => `${r.normalized_name}||${String(r.state || "").toLowerCase()}`));
    const existingCodes = new Set<string>(existing.map((r: any) => String(r.school_code || "").toUpperCase()).filter(Boolean));
    const maxOrderRow = await c.env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM sam_schools").first<{ m: number }>();
    let nextOrder = Number(maxOrderRow?.m ?? 0) + 1;

    let inserted = 0;
    let skippedDuplicates = 0;
    const errors: string[] = [];
    const stmts: D1PreparedStatement[] = [];

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] || {};
      const fullName = String(raw.full_name || raw.nama_sekolah || raw.name || "").trim().replace(/\s+/g, " ");
      const state = String(raw.state || raw.negeri || "").trim();
      const district = String(raw.district || raw.daerah || "").trim();
      const schoolCode = String(raw.school_code || raw.kod_sekolah || "").trim().toUpperCase();
      const category = raw.category || raw.kategori ? normalizeCategory(raw.category || raw.kategori) : guessCategoryFromName(fullName);
      const websiteUrl = sanitizeWebsiteUrl(raw.website_url || raw.laman_web || "");
      const status = String(raw.status || "published").toLowerCase() === "hidden" ? "hidden" : "published";
      const isFeatured = raw.is_featured === true || String(raw.is_featured || "").toLowerCase() === "true" || String(raw.is_featured || "") === "1" ? 1 : 0;

      if (fullName.length < 3 || !state) {
        errors.push(`Baris ${i + 1}: Nama sekolah dan negeri diperlukan.`);
        continue;
      }

      const norm = normalizeSchoolName(fullName);
      const pairKey = `${norm}||${state.toLowerCase()}`;
      if (existingPair.has(pairKey) || (schoolCode && existingCodes.has(schoolCode))) {
        skippedDuplicates++;
        continue;
      }

      existingPair.add(pairKey);
      if (schoolCode) existingCodes.add(schoolCode);

      const id = `sam-${randomToken(6)}`;
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO sam_schools (
            id, full_name, normalized_name, school_code, category, state, district,
            logo_key, logo_url, logo_verified, logo_source_note, website_url,
            status, is_featured, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '', 0, 'Diimport secara pukal — menunggu logo', ?, ?, ?, ?)`
        ).bind(id, fullName, norm, schoolCode, category, state, district, websiteUrl, status, isFeatured, nextOrder++)
      );
      inserted++;
    }

    // Batch execute in chunks of 50 to respect D1 batch limits cleanly
    for (let i = 0; i < stmts.length; i += 50) {
      await c.env.DB.batch(stmts.slice(i, i + 50));
    }

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.bulk_import",
      targetType: "sam_school",
      details: `Import pukal: ${inserted} ditambah, ${skippedDuplicates} pendua dilangkau, ${errors.length} tidak sah`,
      result: "success"
    });

    return c.json({
      success: true,
      inserted,
      skipped_duplicates: skippedDuplicates,
      invalid_rows: errors.length,
      errors: errors.slice(0, 20)
    });
  });

  // Export School Database as UTF-8 BOM CSV (Excel compatible)
  app.get("/api/v1/admin/sam/schools/export.csv", requireAdmin, async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT id, full_name, school_code, category, state, district, logo_verified, website_url, registration_date, status, is_featured, created_at, updated_at
       FROM sam_schools
       ORDER BY state ASC, full_name COLLATE NOCASE ASC`
    ).all<any>();

    const header = [
      "id",
      "full_name",
      "school_code",
      "category",
      "state",
      "district",
      "logo_verified",
      "website_url",
      "registration_date",
      "status",
      "is_featured",
      "created_at",
      "updated_at"
    ].join(",");

    const lines = results.map((r: any) =>
      [
        r.id,
        r.full_name,
        r.school_code,
        r.category,
        r.state,
        r.district,
        r.logo_verified ? "yes" : "no",
        r.website_url,
        r.registration_date || "",
        r.status,
        r.is_featured ? "yes" : "no",
        r.created_at,
        r.updated_at
      ]
        .map(csvEscape)
        .join(",")
    );

    const csv = "\uFEFF" + [header, ...lines].join("\r\n");
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="sam-stim-across-malaysia-schools.csv"'
      }
    });
  });

  // Billboard Display Settings (GET + PATCH, persisted in D1)
  app.get("/api/v1/admin/sam/settings", requireAdmin, async (c) => {
    const row = await c.env.DB.prepare("SELECT * FROM sam_settings WHERE id = 1").first<any>();
    return c.json({ settings: formatSettings(row) });
  });

  app.patch("/api/v1/admin/sam/settings", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return c.json({ error: "INVALID_BODY" }, 400);
    }

    const cur = formatSettings(await c.env.DB.prepare("SELECT * FROM sam_settings WHERE id = 1").first<any>());

    const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : cur.enabled ? 1 : 0;
    const speedSeconds =
      body.speed_seconds !== undefined
        ? Math.min(180, Math.max(15, Math.round(Number(body.speed_seconds) || 45)))
        : cur.speed_seconds;
    const displayOrder = VALID_ORDERS.has(String(body.display_order || ""))
      ? String(body.display_order)
      : cur.display_order;
    const displayMode = VALID_MODES.has(String(body.display_mode || ""))
      ? String(body.display_mode)
      : cur.display_mode;
    const showState = body.show_state !== undefined ? (body.show_state ? 1 : 0) : cur.show_state ? 1 : 0;
    const featuredOnly = body.featured_only !== undefined ? (body.featured_only ? 1 : 0) : cur.featured_only ? 1 : 0;
    const titleMs = body.section_title_ms !== undefined ? String(body.section_title_ms).trim() || "SAM" : cur.section_title_ms;
    const titleEn = body.section_title_en !== undefined ? String(body.section_title_en).trim() || "SAM" : cur.section_title_en;
    const subMs = body.section_subtitle_ms !== undefined ? String(body.section_subtitle_ms).trim() : cur.section_subtitle_ms;
    const subEn = body.section_subtitle_en !== undefined ? String(body.section_subtitle_en).trim() : cur.section_subtitle_en;

    await c.env.DB.prepare(
      `INSERT INTO sam_settings (
         id, enabled, speed_seconds, display_order, display_mode, show_state, featured_only,
         section_title_ms, section_title_en, section_subtitle_ms, section_subtitle_en, updated_at
       ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         enabled = excluded.enabled,
         speed_seconds = excluded.speed_seconds,
         display_order = excluded.display_order,
         display_mode = excluded.display_mode,
         show_state = excluded.show_state,
         featured_only = excluded.featured_only,
         section_title_ms = excluded.section_title_ms,
         section_title_en = excluded.section_title_en,
         section_subtitle_ms = excluded.section_subtitle_ms,
         section_subtitle_en = excluded.section_subtitle_en,
         updated_at = datetime('now')`
    )
      .bind(enabled, speedSeconds, displayOrder, displayMode, showState, featuredOnly, titleMs, titleEn, subMs, subEn)
      .run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.settings.update",
      targetType: "sam_settings",
      details: `Tetapan papan iklan SAM dikemaskini (enabled=${enabled}, speed=${speedSeconds}s, mode=${displayMode})`,
      result: "success"
    });

    const updated = await c.env.DB.prepare("SELECT * FROM sam_settings WHERE id = 1").first<any>();
    return c.json({ success: true, settings: formatSettings(updated) });
  });
}
