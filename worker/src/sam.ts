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
const VALID_LOC_STATUS = new Set(["missing", "pending", "verified", "ambiguous", "failed"]);
const VALID_LOGO_STATUS = new Set(["verified", "pending_school_asset", "candidate_review", "missing"]);

function parseSourceUrls(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((u) => sanitizeWebsiteUrl(String(u || ""))).filter(Boolean).slice(0, 20);
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => sanitizeWebsiteUrl(String(u || ""))).filter(Boolean).slice(0, 20);
      }
    } catch {
      return raw
        .split(/[\n,;]+/)
        .map((u) => sanitizeWebsiteUrl(u))
        .filter(Boolean)
        .slice(0, 20);
    }
  }
  return [];
}

// Malaysia bounding box (Peninsular Malaysia, Sabah, Sarawak & W.P. Labuan)
const MY_LAT_MIN = 0.8;
const MY_LAT_MAX = 7.6;
const MY_LNG_MIN = 99.5;
const MY_LNG_MAX = 119.5;

export function parseCoord(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? Number(n.toFixed(6)) : null;
}

export function isValidMalaysiaCoords(lat: number | null, lng: number | null): boolean {
  if (lat === null || lng === null) return false;
  return lat >= MY_LAT_MIN && lat <= MY_LAT_MAX && lng >= MY_LNG_MIN && lng <= MY_LNG_MAX;
}

function expandMalaysianSchoolName(name: string): string {
  const s = String(name || "").trim();
  if (/^SMK\s+/i.test(s)) return s.replace(/^SMK\s+/i, "Sekolah Menengah Kebangsaan ");
  if (/^SJK\s*\(?C\)?\s+/i.test(s)) return s.replace(/^SJK\s*\(?C\)?\s+/i, "Sekolah Jenis Kebangsaan Cina ");
  if (/^SJK\s*\(?T\)?\s+/i.test(s)) return s.replace(/^SJK\s*\(?T\)?\s+/i, "Sekolah Jenis Kebangsaan Tamil ");
  if (/^SRA\s+/i.test(s)) return s.replace(/^SRA\s+/i, "Sekolah Rendah Agama ");
  if (/^SK\s+/i.test(s)) return s.replace(/^SK\s+/i, "Sekolah Kebangsaan ");
  return s;
}

export interface GeocodeCandidate {
  latitude: number;
  longitude: number;
  display_name: string;
  category: string;
  type: string;
  importance: number;
}

export interface GeocodeResult {
  status: "pending" | "ambiguous" | "failed";
  latitude: number | null;
  longitude: number | null;
  display_name: string;
  note: string;
  candidates: GeocodeCandidate[];
  from_cache: boolean;
}

function normalizeStateForMatch(state: string): string {
  return String(state || "")
    .toLowerCase()
    .replace(/^w\.?p\.?\s*/i, "")
    .replace(/pulau pinang/i, "penang")
    .trim();
}

async function queryNominatimRaw(q: string): Promise<GeocodeCandidate[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=my&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "CikguJayResources-SAM/1.0 (+https://cikgujayresources.my)",
      "Accept-Language": "ms,en"
    }
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => [])) as any[];
  if (!Array.isArray(data)) return [];
  const out: GeocodeCandidate[] = [];
  for (const item of data) {
    const lat = parseCoord(item?.lat);
    const lng = parseCoord(item?.lon);
    if (!isValidMalaysiaCoords(lat, lng)) continue;
    out.push({
      latitude: lat!,
      longitude: lng!,
      display_name: String(item?.display_name || ""),
      category: String(item?.category || item?.class || ""),
      type: String(item?.type || ""),
      importance: Number(item?.importance || 0)
    });
  }
  return out;
}

function classifyGeocodeCandidates(
  candidates: GeocodeCandidate[],
  schoolName: string,
  district: string,
  state: string
): Omit<GeocodeResult, "from_cache"> {
  if (!candidates.length) {
    return {
      status: "failed",
      latitude: null,
      longitude: null,
      display_name: "",
      note: "Tiada padanan ditemui di OpenStreetMap Nominatim. Sila letakkan pin secara manual.",
      candidates: []
    };
  }

  const stateNeedle = normalizeStateForMatch(state);
  const districtNeedle = String(district || "").toLowerCase().trim();
  const nameTokens = normalizeSchoolName(schoolName)
    .replace(/\b(sk|smk|sjkc|sjkt|sra|sekolah|kebangsaan|menengah|rendah|jenis|cina|tamil|agama|islam|integrasi)\b/g, "")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const scored = candidates.map((cand) => {
    const disp = cand.display_name.toLowerCase();
    const isSchoolAmenity = cand.type === "school" || cand.category === "amenity" || disp.includes("sekolah");
    const stateMatch = !stateNeedle || disp.includes(stateNeedle) || disp.includes(state.toLowerCase());
    const districtMatch = Boolean(districtNeedle && disp.includes(districtNeedle));
    const tokenHits = nameTokens.filter((t) => disp.includes(t)).length;
    const tokenRatio = nameTokens.length ? tokenHits / nameTokens.length : 0;
    const score =
      (isSchoolAmenity ? 40 : 0) +
      (stateMatch ? 25 : -20) +
      (districtMatch ? 15 : 0) +
      Math.round(tokenRatio * 30);
    return { cand, isSchoolAmenity, stateMatch, tokenRatio, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const second = scored[1];

  // High-confidence single school match inside the expected state -> pending admin verification
  const isClearWinner =
    best.isSchoolAmenity &&
    best.stateMatch &&
    best.tokenRatio >= 0.5 &&
    (!second || best.score - second.score >= 12 ||
      (Math.abs(best.cand.latitude - second.cand.latitude) < 0.015 &&
        Math.abs(best.cand.longitude - second.cand.longitude) < 0.015));

  if (isClearWinner) {
    return {
      status: "pending",
      latitude: best.cand.latitude,
      longitude: best.cand.longitude,
      display_name: best.cand.display_name,
      note: "Lokasi sekolah dikesan — menunggu pengesahan pentadbir.",
      candidates: scored.map((s) => s.cand)
    };
  }

  return {
    status: "ambiguous",
    latitude: best.cand.latitude,
    longitude: best.cand.longitude,
    display_name: best.cand.display_name,
    note:
      scored.length > 1
        ? `${scored.length} calon lokasi ditemui — sila pilih atau laraskan pin peta secara manual.`
        : "Padanan tidak pasti (tahap daerah/kawasan) — sila sahkan atau gerakkan pin peta.",
    candidates: scored.map((s) => s.cand)
  };
}

export async function geocodeSchoolWithCache(
  db: D1Database,
  params: { full_name: string; district?: string; state?: string; forceRefresh?: boolean }
): Promise<GeocodeResult> {
  const fullName = String(params.full_name || "").trim();
  const district = String(params.district || "").trim();
  const state = String(params.state || "").trim();
  const queryKey = `${normalizeSchoolName(fullName)}|${district.toLowerCase()}|${state.toLowerCase()}`;

  if (!params.forceRefresh) {
    const cached = await db
      .prepare("SELECT * FROM sam_geocode_cache WHERE query_key = ? AND cached_at >= datetime('now', '-30 days')")
      .bind(queryKey)
      .first<any>()
      .catch(() => null);
    if (cached) {
      let candidates: GeocodeCandidate[] = [];
      try {
        candidates = JSON.parse(cached.candidates_json || "[]");
      } catch {
        candidates = [];
      }
      return {
        status: (cached.status === "pending" || cached.status === "ambiguous" ? cached.status : "failed") as any,
        latitude: parseCoord(cached.latitude),
        longitude: parseCoord(cached.longitude),
        display_name: String(cached.display_name || ""),
        note: cached.status === "pending"
          ? "Lokasi sekolah dikesan (cache) — menunggu pengesahan pentadbir."
          : cached.status === "ambiguous"
          ? "Padanan lokasi memerlukan semakan pentadbir (cache)."
          : "Tiada padanan ditemui (cache). Sila laraskan pin secara manual.",
        candidates,
        from_cache: true
      };
    }
  }

  const expanded = expandMalaysianSchoolName(fullName);
  const queries: string[] = [];
  const qPrimary = [expanded, district, state, "Malaysia"].filter(Boolean).join(", ");
  queries.push(qPrimary);
  if (expanded.toLowerCase() !== fullName.toLowerCase()) {
    queries.push([fullName, district, state, "Malaysia"].filter(Boolean).join(", "));
  }
  if (district) {
    queries.push([expanded, state, "Malaysia"].filter(Boolean).join(", "));
  }

  let candidates: GeocodeCandidate[] = [];
  for (let i = 0; i < queries.length; i++) {
    try {
      const found = await queryNominatimRaw(queries[i]);
      if (found.length) {
        candidates = found;
        break;
      }
    } catch {
      // Continue to fallback query
    }
  }

  const classified = classifyGeocodeCandidates(candidates, fullName, district, state);

  await db
    .prepare(
      `INSERT INTO sam_geocode_cache (query_key, status, latitude, longitude, display_name, candidates_json, cached_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(query_key) DO UPDATE SET
         status = excluded.status,
         latitude = excluded.latitude,
         longitude = excluded.longitude,
         display_name = excluded.display_name,
         candidates_json = excluded.candidates_json,
         cached_at = datetime('now')`
    )
    .bind(
      queryKey,
      classified.status,
      classified.latitude,
      classified.longitude,
      classified.display_name,
      JSON.stringify(classified.candidates)
    )
    .run()
    .catch(() => null);

  return { ...classified, from_cache: false };
}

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
  const lat = parseCoord(row.latitude);
  const lng = parseCoord(row.longitude);
  const locationVerified = row.location_status === "verified" && isValidMalaysiaCoords(lat, lng);
  return {
    id: row.id,
    full_name: row.full_name,
    display_name: row.display_name || row.full_name,
    school_code: row.school_code || "",
    category: row.category || "SK",
    school_type: row.school_type || "",
    state: row.state || "",
    district: row.district || "",
    ppd_agency: row.ppd_agency || "",
    postcode: row.postcode || "",
    logo_url: logoUrl,
    logo_verified: row.logo_verified === 1,
    logo_status: row.logo_status || (row.logo_verified === 1 && logoUrl ? "verified" : "pending_school_asset"),
    website_url: row.website_url || "",
    is_featured: row.is_featured === 1,
    latitude: locationVerified ? lat : null,
    longitude: locationVerified ? lng : null,
    full_address: locationVerified ? row.full_address || "" : "",
    location_verified: locationVerified
  };
}

function formatSchoolAdmin(row: any, apiBase: string) {
  const pub = formatSchoolPublic(row, apiBase);
  return {
    ...pub,
    alternate_school_code: row.alternate_school_code || "",
    logo_source_url: row.logo_source_url || "",
    source_urls: parseSourceUrls(row.source_urls_json),
    review_required: row.review_required === 1,
    review_notes: row.review_notes || "",
    latitude: parseCoord(row.latitude),
    longitude: parseCoord(row.longitude),
    full_address: row.full_address || "",
    location_status: row.location_status || "missing",
    geocode_source: row.geocode_source || "",
    geocode_note: row.geocode_note || "",
    last_geocoded_at: row.last_geocoded_at || null,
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

  // GET /api/v1/sam/map — Public verified Malaysia map markers (published + verified coordinates ONLY)
  app.get("/api/v1/sam/map", async (c) => {
    const db = c.env.DB;
    const apiBase = getEffectiveApiBase(c);
    const q = c.req.query("q")?.trim().toLowerCase() || "";
    const state = c.req.query("state")?.trim() || "";
    const category = c.req.query("category")?.trim() || "";

    const stats = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_published,
           SUM(CASE WHEN location_status = 'verified' AND latitude IS NOT NULL AND longitude IS NOT NULL THEN 1 ELSE 0 END) AS mapped_count,
           COUNT(DISTINCT NULLIF(TRIM(state), '')) AS states_count
         FROM sam_schools
         WHERE status = 'published'`
      )
      .first<any>();

    const { results: allMapped } = await db
      .prepare(
        `SELECT * FROM sam_schools
         WHERE status = 'published'
           AND location_status = 'verified'
           AND latitude IS NOT NULL
           AND longitude IS NOT NULL
         ORDER BY state ASC, full_name COLLATE NOCASE ASC`
      )
      .all<any>();

    const statesSet = new Set<string>();
    const categoriesSet = new Set<string>();
    const filtered: any[] = [];

    for (const row of allMapped) {
      const lat = parseCoord(row.latitude);
      const lng = parseCoord(row.longitude);
      if (!isValidMalaysiaCoords(lat, lng)) continue;
      if (row.state) statesSet.add(row.state);
      if (row.category) categoriesSet.add(row.category);

      if (state && row.state !== state) continue;
      if (category && row.category !== category) continue;
      if (q) {
        const hay = `${row.full_name} ${row.school_code} ${row.district} ${row.state} ${row.category}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      filtered.push(formatSchoolPublic(row, apiBase));
    }

    c.header("Cache-Control", "public, max-age=30");
    return c.json({
      total_published: Number(stats?.total_published ?? 0),
      mapped_count: Number(stats?.mapped_count ?? 0),
      filtered_count: filtered.length,
      states_count: Number(stats?.states_count ?? 0),
      facets: {
        states: Array.from(statesSet).sort((a, b) => a.localeCompare(b)),
        categories: Array.from(categoriesSet).sort((a, b) => a.localeCompare(b))
      },
      schools: filtered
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
    const locationStatus = c.req.query("location_status")?.trim() || "";
    const reviewRequired = c.req.query("review_required")?.trim() || "";

    let sql = "SELECT * FROM sam_schools WHERE 1=1";
    const binds: any[] = [];
    if (q) {
      sql += " AND (LOWER(full_name) LIKE ? OR LOWER(display_name) LIKE ? OR LOWER(school_code) LIKE ? OR LOWER(district) LIKE ? OR LOWER(state) LIKE ? OR LOWER(ppd_agency) LIKE ?)";
      binds.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (state) { sql += " AND state = ?"; binds.push(state); }
    if (category) { sql += " AND category = ?"; binds.push(category); }
    if (status) { sql += " AND status = ?"; binds.push(status); }
    if (logoVerified === "0") { sql += " AND (logo_verified = 0 OR logo_url = '')"; }
    if (logoVerified === "1") { sql += " AND logo_verified = 1 AND logo_url != ''"; }
    if (reviewRequired === "1") { sql += " AND review_required = 1"; }
    if (locationStatus === "needs_review") {
      sql += " AND location_status IN ('missing', 'pending', 'ambiguous', 'failed')";
    } else if (locationStatus === "issues") {
      sql += " AND location_status IN ('ambiguous', 'failed')";
    } else if (VALID_LOC_STATUS.has(locationStatus)) {
      sql += " AND location_status = ?";
      binds.push(locationStatus);
    }

    sql += " ORDER BY sort_order ASC, full_name COLLATE NOCASE ASC";
    const { results } = await db.prepare(sql).bind(...binds).all<any>();

    const overview = await db
      .prepare(
        `SELECT
           COUNT(*) AS total_schools,
           SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_schools,
           SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END) AS hidden_schools,
           SUM(CASE WHEN logo_verified = 0 OR logo_url = '' THEN 1 ELSE 0 END) AS unverified_logos,
           COUNT(DISTINCT NULLIF(TRIM(state), '')) AS states_represented,
           SUM(CASE WHEN location_status = 'verified' AND latitude IS NOT NULL AND longitude IS NOT NULL THEN 1 ELSE 0 END) AS verified_locations,
           SUM(CASE WHEN location_status = 'pending' THEN 1 ELSE 0 END) AS pending_locations,
           SUM(CASE WHEN location_status = 'missing' OR location_status IS NULL THEN 1 ELSE 0 END) AS missing_locations,
           SUM(CASE WHEN location_status IN ('ambiguous', 'failed') THEN 1 ELSE 0 END) AS issue_locations,
           SUM(CASE WHEN review_required = 1 THEN 1 ELSE 0 END) AS review_required_count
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
        states_represented: Number(overview?.states_represented ?? 0),
        verified_locations: Number(overview?.verified_locations ?? 0),
        pending_locations: Number(overview?.pending_locations ?? 0),
        missing_locations: Number(overview?.missing_locations ?? 0),
        issue_locations: Number(overview?.issue_locations ?? 0),
        review_required_count: Number(overview?.review_required_count ?? 0)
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

    const fullName = String(body?.full_name || body?.official_name || "").trim().replace(/\s+/g, " ");
    const displayName = String(body?.display_name || fullName).trim().replace(/\s+/g, " ");
    const state = String(body?.state || "").trim();
    const district = String(body?.district || "").trim();
    const ppdAgency = String(body?.ppd_agency || "").trim();
    const postcode = String(body?.postcode || "").trim();
    const schoolCode = String(body?.school_code || "").trim().toUpperCase();
    const altCode = String(body?.alternate_school_code || "").trim().toUpperCase();
    const category = body?.category ? normalizeCategory(body.category) : guessCategoryFromName(fullName);
    const schoolType = String(body?.school_type || "").trim();
    const websiteUrl = sanitizeWebsiteUrl(body?.website_url || "");
    const logoSourceUrl = sanitizeWebsiteUrl(body?.logo_source_url || "");
    const sourceUrlsJson = JSON.stringify(parseSourceUrls(body?.source_urls ?? body?.source_urls_json));
    const reviewRequired = body?.review_required ? 1 : 0;
    const reviewNotes = String(body?.review_notes || "").trim();
    const registrationDate = body?.registration_date ? String(body.registration_date).trim() : null;
    const status = body?.status === "hidden" ? "hidden" : "published";
    const isFeatured = body?.is_featured ? 1 : 0;
    const lat = parseCoord(body?.latitude);
    const lng = parseCoord(body?.longitude);
    const fullAddress = String(body?.full_address || "").trim();
    const hasValidCoords = isValidMalaysiaCoords(lat, lng);
    if ((lat !== null || lng !== null) && !hasValidCoords) {
      return c.json(
        { error: "INVALID_COORDINATES", message: "Koordinat GPS mestilah berada dalam lingkungan Malaysia (lat 0.8–7.6, lng 99.5–119.5)." },
        400
      );
    }
    const reqLocStatus = String(body?.location_status || "").trim();
    const locationStatus = hasValidCoords
      ? (VALID_LOC_STATUS.has(reqLocStatus) && reqLocStatus !== "missing" ? reqLocStatus : "verified")
      : "missing";
    const geocodeSource = String(body?.geocode_source || (hasValidCoords ? "manual" : "")).trim();
    const geocodeNote = String(body?.geocode_note || "").trim();
    const lastGeocodedAt = hasValidCoords ? new Date().toISOString() : null;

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
        id, full_name, display_name, normalized_name, school_code, alternate_school_code,
        category, school_type, state, district, ppd_agency, postcode,
        logo_key, logo_url, logo_verified, logo_status, logo_source_url, logo_source_note,
        website_url, source_urls_json, review_required, review_notes,
        registration_date, status, is_featured, sort_order,
        latitude, longitude, full_address, location_status, geocode_source, geocode_note, last_geocoded_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '', 0, 'pending_school_asset', ?, 'Menunggu pengesahan logo rasmi', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        fullName,
        displayName,
        norm,
        schoolCode,
        altCode,
        category,
        schoolType,
        state,
        district,
        ppdAgency,
        postcode,
        logoSourceUrl,
        websiteUrl,
        sourceUrlsJson,
        reviewRequired,
        reviewNotes,
        registrationDate,
        status,
        isFeatured,
        Number(maxOrder?.m ?? 0) + 1,
        hasValidCoords ? lat : null,
        hasValidCoords ? lng : null,
        fullAddress,
        locationStatus,
        geocodeSource,
        geocodeNote,
        lastGeocodedAt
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
    const displayName = body?.display_name !== undefined ? String(body.display_name).trim().replace(/\s+/g, " ") : existing.display_name || fullName;
    const state = body?.state !== undefined ? String(body.state).trim() : existing.state;
    const district = body?.district !== undefined ? String(body.district).trim() : existing.district;
    const ppdAgency = body?.ppd_agency !== undefined ? String(body.ppd_agency).trim() : existing.ppd_agency || "";
    const postcode = body?.postcode !== undefined ? String(body.postcode).trim() : existing.postcode || "";
    const schoolCode = body?.school_code !== undefined ? String(body.school_code).trim().toUpperCase() : existing.school_code;
    const altCode = body?.alternate_school_code !== undefined ? String(body.alternate_school_code).trim().toUpperCase() : existing.alternate_school_code || "";
    const category = body?.category !== undefined ? normalizeCategory(body.category) : existing.category;
    const schoolType = body?.school_type !== undefined ? String(body.school_type).trim() : existing.school_type || "";
    const websiteUrl = body?.website_url !== undefined ? sanitizeWebsiteUrl(body.website_url) : existing.website_url;
    const logoSourceUrl = body?.logo_source_url !== undefined ? sanitizeWebsiteUrl(body.logo_source_url) : existing.logo_source_url || "";
    const sourceUrlsJson =
      body?.source_urls !== undefined || body?.source_urls_json !== undefined
        ? JSON.stringify(parseSourceUrls(body?.source_urls ?? body?.source_urls_json))
        : existing.source_urls_json || "[]";
    const reviewRequired = body?.review_required !== undefined ? (body.review_required ? 1 : 0) : Number(existing.review_required ?? 0);
    const reviewNotes = body?.review_notes !== undefined ? String(body.review_notes).trim() : existing.review_notes || "";
    const logoStatus =
      body?.logo_status && VALID_LOGO_STATUS.has(String(body.logo_status))
        ? String(body.logo_status)
        : existing.logo_status || (existing.logo_verified === 1 ? "verified" : "pending_school_asset");
    const registrationDate = body?.registration_date !== undefined ? (body.registration_date ? String(body.registration_date).trim() : null) : existing.registration_date;
    const status = body?.status && ["published", "hidden"].includes(body.status) ? body.status : existing.status;
    const isFeatured = body?.is_featured !== undefined ? (body.is_featured ? 1 : 0) : existing.is_featured;
    const sortOrder = body?.sort_order !== undefined ? Number(body.sort_order) : existing.sort_order;
    const logoVerified = body?.logo_verified !== undefined ? (body.logo_verified ? 1 : 0) : existing.logo_verified;
    const logoNote = body?.logo_source_note !== undefined ? String(body.logo_source_note).trim() : existing.logo_source_note;

    const latProvided = body?.latitude !== undefined || body?.longitude !== undefined;
    const nextLat = body?.latitude !== undefined ? parseCoord(body.latitude) : parseCoord(existing.latitude);
    const nextLng = body?.longitude !== undefined ? parseCoord(body.longitude) : parseCoord(existing.longitude);
    if ((nextLat !== null || nextLng !== null) && !isValidMalaysiaCoords(nextLat, nextLng)) {
      return c.json(
        { error: "INVALID_COORDINATES", message: "Koordinat GPS mestilah berada dalam lingkungan Malaysia (lat 0.8–7.6, lng 99.5–119.5)." },
        400
      );
    }
    const nextAddress = body?.full_address !== undefined ? String(body.full_address).trim() : existing.full_address || "";
    const reqLocStatus = body?.location_status !== undefined ? String(body.location_status).trim() : existing.location_status || "missing";
    let nextLocStatus = VALID_LOC_STATUS.has(reqLocStatus) ? reqLocStatus : existing.location_status || "missing";
    if (!isValidMalaysiaCoords(nextLat, nextLng) && nextLocStatus === "verified") {
      nextLocStatus = "missing";
    }
    const nextGeocodeSource = body?.geocode_source !== undefined ? String(body.geocode_source).trim() : existing.geocode_source || "";
    const nextGeocodeNote = body?.geocode_note !== undefined ? String(body.geocode_note).trim() : existing.geocode_note || "";
    const nextLastGeocodedAt = latProvided ? new Date().toISOString() : existing.last_geocoded_at || null;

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
         full_name = ?, display_name = ?, normalized_name = ?, school_code = ?, alternate_school_code = ?,
         category = ?, school_type = ?, state = ?, district = ?, ppd_agency = ?, postcode = ?,
         website_url = ?, registration_date = ?,
         status = ?, is_featured = ?, sort_order = ?,
         logo_verified = ?, logo_status = ?, logo_source_url = ?, logo_source_note = ?,
         source_urls_json = ?, review_required = ?, review_notes = ?,
         latitude = ?, longitude = ?, full_address = ?,
         location_status = ?, geocode_source = ?, geocode_note = ?, last_geocoded_at = ?,
         updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        fullName, displayName, norm, schoolCode, altCode,
        category, schoolType, state, district, ppdAgency, postcode,
        websiteUrl, registrationDate,
        status, isFeatured, sortOrder,
        logoVerified, logoStatus, logoSourceUrl, logoNote,
        sourceUrlsJson, reviewRequired, reviewNotes,
        nextLat, nextLng, nextAddress,
        nextLocStatus, nextGeocodeSource, nextGeocodeNote, nextLastGeocodedAt,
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
       SET logo_key = ?, logo_url = ?, logo_verified = 1, logo_status = 'verified',
           logo_source_note = ?, updated_at = datetime('now')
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

  // Ad-hoc Geocode Lookup (for Add/Edit School modal before saving)
  app.post("/api/v1/admin/sam/geocode", requireAdmin, async (c) => {
    const body = await c.req.json().catch(() => null);
    const fullName = String(body?.full_name || "").trim();
    const district = String(body?.district || "").trim();
    const state = String(body?.state || "").trim();
    if (fullName.length < 2) {
      return c.json({ error: "VALIDATION_ERROR", message: "Nama sekolah diperlukan untuk carian lokasi." }, 400);
    }
    const result = await geocodeSchoolWithCache(c.env.DB, {
      full_name: fullName,
      district,
      state,
      forceRefresh: Boolean(body?.force_refresh)
    });
    return c.json({ success: true, result });
  });

  // Detect or Re-run Location Detection for an existing school
  app.post("/api/v1/admin/sam/schools/:id/geocode", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => ({}));

    const school = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    if (!school) return c.json({ error: "NOT_FOUND", message: "Sekolah tidak ditemui." }, 404);

    const result = await geocodeSchoolWithCache(c.env.DB, {
      full_name: school.full_name,
      district: school.district,
      state: school.state,
      forceRefresh: Boolean(body?.force_refresh)
    });

    await c.env.DB.prepare(
      `UPDATE sam_schools
       SET latitude = ?, longitude = ?,
           full_address = CASE WHEN ? != '' THEN ? ELSE full_address END,
           location_status = ?, geocode_source = 'nominatim', geocode_note = ?,
           last_geocoded_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(
        result.latitude,
        result.longitude,
        result.display_name,
        result.display_name,
        result.status,
        result.note,
        id
      )
      .run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.geocode",
      targetType: "sam_school",
      targetId: id,
      details: `Kesan lokasi ${school.full_name}: ${result.status} (${result.latitude ?? "—"}, ${result.longitude ?? "—"})`,
      result: "success"
    });

    const updated = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    return c.json({
      success: true,
      result,
      school: formatSchoolAdmin(updated, getEffectiveApiBase(c))
    });
  });

  // Confirm or Manually Adjust School Geographical Coordinates
  app.post("/api/v1/admin/sam/schools/:id/verify-location", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const id = c.req.param("id");
    const body = await c.req.json().catch(() => null);

    const school = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    if (!school) return c.json({ error: "NOT_FOUND", message: "Sekolah tidak ditemui." }, 404);

    const lat = body?.latitude !== undefined ? parseCoord(body.latitude) : parseCoord(school.latitude);
    const lng = body?.longitude !== undefined ? parseCoord(body.longitude) : parseCoord(school.longitude);
    if (!isValidMalaysiaCoords(lat, lng)) {
      return c.json(
        { error: "INVALID_COORDINATES", message: "Koordinat GPS yang sah di Malaysia diperlukan sebelum pengesahan." },
        400
      );
    }

    const fullAddress =
      body?.full_address !== undefined ? String(body.full_address).trim() : school.full_address || "";
    const source = body?.manual ? "manual" : school.geocode_source || "nominatim";
    const note = body?.manual
      ? "Disahkan & dilaraskan secara manual oleh pentadbir."
      : "Koordinat disahkan oleh pentadbir.";

    await c.env.DB.prepare(
      `UPDATE sam_schools
       SET latitude = ?, longitude = ?, full_address = ?,
           location_status = 'verified', geocode_source = ?, geocode_note = ?,
           last_geocoded_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(lat, lng, fullAddress, source, note, id)
      .run();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.verify_location",
      targetType: "sam_school",
      targetId: id,
      details: `Sahkan lokasi ${school.full_name} (${lat}, ${lng}) [${source}]`,
      result: "success"
    });

    const updated = await c.env.DB.prepare("SELECT * FROM sam_schools WHERE id = ?").bind(id).first<any>();
    return c.json({
      success: true,
      school: formatSchoolAdmin(updated, getEffectiveApiBase(c))
    });
  });

  // Batch Geocode Unmapped / Failed / Selected Schools (respects Nominatim 1 req/sec policy)
  app.post("/api/v1/admin/sam/schools/geocode-batch", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => ({}));
    const requestedIds = Array.isArray(body?.ids) ? body.ids.map(String).filter(Boolean).slice(0, 10) : [];
    const limit = Math.min(10, Math.max(1, Number(body?.limit || 8)));

    let targets: any[] = [];
    if (requestedIds.length) {
      const ph = requestedIds.map(() => "?").join(",");
      const { results } = await c.env.DB.prepare(`SELECT * FROM sam_schools WHERE id IN (${ph})`)
        .bind(...requestedIds)
        .all<any>();
      targets = results;
    } else {
      const { results } = await c.env.DB.prepare(
        `SELECT * FROM sam_schools
         WHERE location_status IN ('missing', 'failed')
            OR (location_status IS NULL)
         ORDER BY sort_order ASC, full_name COLLATE NOCASE ASC
         LIMIT ?`
      )
        .bind(limit)
        .all<any>();
      targets = results;
    }

    let identifiedPending = 0;
    let ambiguous = 0;
    let failed = 0;
    const items: any[] = [];

    for (let i = 0; i < targets.length; i++) {
      const s = targets[i];
      const res = await geocodeSchoolWithCache(c.env.DB, {
        full_name: s.full_name,
        district: s.district,
        state: s.state,
        forceRefresh: Boolean(body?.force_refresh)
      });

      await c.env.DB.prepare(
        `UPDATE sam_schools
         SET latitude = ?, longitude = ?,
             full_address = CASE WHEN ? != '' THEN ? ELSE full_address END,
             location_status = ?, geocode_source = 'nominatim', geocode_note = ?,
             last_geocoded_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
        .bind(
          res.latitude,
          res.longitude,
          res.display_name,
          res.display_name,
          res.status,
          res.note,
          s.id
        )
        .run();

      if (res.status === "pending") identifiedPending++;
      else if (res.status === "ambiguous") ambiguous++;
      else failed++;

      items.push({
        id: s.id,
        full_name: s.full_name,
        status: res.status,
        latitude: res.latitude,
        longitude: res.longitude,
        display_name: res.display_name,
        from_cache: res.from_cache
      });

      // Respect OpenStreetMap Nominatim 1 req/sec usage policy for uncached calls
      if (!res.from_cache && i < targets.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1050));
      }
    }

    const remainingRow = await c.env.DB.prepare(
      "SELECT COUNT(*) AS cnt FROM sam_schools WHERE location_status IN ('missing', 'failed') OR location_status IS NULL"
    ).first<{ cnt: number }>();

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.geocode_batch",
      targetType: "sam_school",
      details: `Geokod pukal ${targets.length} sekolah: ${identifiedPending} dikesan, ${ambiguous} ambiguous, ${failed} gagal`,
      result: "success"
    });

    return c.json({
      success: true,
      processed: targets.length,
      identified_pending: identifiedPending,
      ambiguous,
      failed,
      remaining_unmapped: Number(remainingRow?.cnt ?? 0),
      items
    });
  });

  // Bulk Import Schools (idempotent JSON / CSV / Excel rows)
  app.post("/api/v1/admin/sam/schools/import", requireAdmin, async (c) => {
    const denied = requireWriteRole(c);
    if (denied) return denied;
    const admin = c.get("admin")!;
    const body = await c.req.json().catch(() => null);
    const rows = Array.isArray(body?.rows) ? body.rows.slice(0, 500) : [];
    const autoGeocode = body?.auto_geocode !== false;
    const upsertMode = body?.mode === "upsert" || body?.update_existing === true;

    if (!rows.length) {
      return c.json({ error: "VALIDATION_ERROR", message: "Tiada baris data sekolah ditemui dalam fail import." }, 400);
    }

    const { results: existing } = await c.env.DB.prepare(
      "SELECT id, full_name, normalized_name, state, school_code, latitude, longitude, location_status, logo_verified, logo_url FROM sam_schools"
    ).all<any>();
    const existingPair = new Map<string, any>(
      existing.map((r: any) => [`${r.normalized_name}||${String(r.state || "").toLowerCase()}`, r])
    );
    const existingCodes = new Map<string, any>(
      existing.filter((r: any) => r.school_code).map((r: any) => [String(r.school_code).toUpperCase(), r])
    );
    const maxOrderRow = await c.env.DB.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM sam_schools").first<{ m: number }>();
    let nextOrder = Number(maxOrderRow?.m ?? 0) + 1;

    let inserted = 0;
    let updatedExisting = 0;
    let skippedDuplicates = 0;
    let identifiedLocations = 0;
    let awaitingVerification = 0;
    let failedSearches = 0;
    let inlineGeocoded = 0;
    const errors: string[] = [];
    const importedIds: string[] = [];
    const stmts: D1PreparedStatement[] = [];

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] || {};
      const fullName = String(raw.official_name || raw.full_name || raw.nama_sekolah || raw.name || "").trim().replace(/\s+/g, " ");
      const displayName = String(raw.display_name || fullName).trim().replace(/\s+/g, " ");
      const state = String(raw.state || raw.negeri || "").trim();
      const district = String(raw.district || raw.daerah || "").trim();
      const ppdAgency = String(raw.ppd_agency || raw.ppd || "").trim();
      const postcode = String(raw.postcode || raw.poskod || "").trim();
      const schoolCode = String(raw.school_code || raw.kod_sekolah || "").trim().toUpperCase();
      const altCode = String(raw.alternate_school_code || "").trim().toUpperCase();
      const category = raw.category || raw.kategori ? normalizeCategory(raw.category || raw.kategori) : guessCategoryFromName(fullName);
      const schoolType = String(raw.school_type || raw.jenis_sekolah || "").trim();
      const websiteUrl = sanitizeWebsiteUrl(raw.website_url || raw.laman_web || "");
      const fullAddress = String(raw.full_address || raw.alamat || "").trim();
      const logoSourceUrl = sanitizeWebsiteUrl(raw.logo_source_url || "");
      const logoSourceNote = String(raw.logo_source_note || "Diimport secara pukal — menunggu logo").trim();
      const sourceUrlsJson = JSON.stringify(parseSourceUrls(raw.source_urls ?? raw.source_urls_json));
      const reviewRequired = raw.review_required === true || String(raw.review_required || "") === "1" ? 1 : 0;
      const reviewNotes = String(raw.review_notes || "").trim();
      const status = String(raw.status || "published").toLowerCase() === "hidden" ? "hidden" : "published";
      const isFeatured = raw.is_featured === true || String(raw.is_featured || "").toLowerCase() === "true" || String(raw.is_featured || "") === "1" ? 1 : 0;

      if (fullName.length < 3 || !state) {
        errors.push(`Baris ${i + 1}: Nama sekolah dan negeri diperlukan.`);
        continue;
      }

      const norm = normalizeSchoolName(fullName);
      const dispNorm = normalizeSchoolName(displayName);
      const stateLow = state.toLowerCase();
      const aliases: string[] = Array.isArray(raw.match_aliases)
        ? raw.match_aliases.map((a: any) => normalizeSchoolName(String(a || ""))).filter(Boolean)
        : [];

      // Idempotent match: 1) school_code first, 2) normalized full/display/alias + state
      let matched: any = null;
      if (schoolCode && existingCodes.has(schoolCode)) {
        matched = existingCodes.get(schoolCode);
      } else if (existingPair.has(`${norm}||${stateLow}`)) {
        matched = existingPair.get(`${norm}||${stateLow}`);
      } else if (existingPair.has(`${dispNorm}||${stateLow}`)) {
        matched = existingPair.get(`${dispNorm}||${stateLow}`);
      } else {
        for (const al of aliases) {
          if (existingPair.has(`${al}||${stateLow}`)) {
            matched = existingPair.get(`${al}||${stateLow}`);
            break;
          }
        }
      }

      if (matched) {
        if (!upsertMode) {
          skippedDuplicates++;
          continue;
        }
        // Upsert metadata without overwriting already-verified logos or already-verified GPS coordinates
        let lat = parseCoord(raw.latitude ?? raw.lat);
        let lng = parseCoord(raw.longitude ?? raw.lng ?? raw.lon);
        const keepVerifiedCoords = matched.location_status === "verified" && isValidMalaysiaCoords(parseCoord(matched.latitude), parseCoord(matched.longitude));
        const nextLat = keepVerifiedCoords ? matched.latitude : (isValidMalaysiaCoords(lat, lng) ? lat : matched.latitude);
        const nextLng = keepVerifiedCoords ? matched.longitude : (isValidMalaysiaCoords(lat, lng) ? lng : matched.longitude);
        const nextLocStatus = keepVerifiedCoords
          ? "verified"
          : (VALID_LOC_STATUS.has(String(raw.location_status || "")) && raw.location_status !== "verified"
              ? String(raw.location_status)
              : (isValidMalaysiaCoords(lat, lng) ? "pending" : matched.location_status || "missing"));

        stmts.push(
          c.env.DB.prepare(
            `UPDATE sam_schools SET
               full_name = ?, display_name = ?, normalized_name = ?,
               school_code = CASE WHEN ? != '' THEN ? ELSE school_code END,
               alternate_school_code = CASE WHEN ? != '' THEN ? ELSE alternate_school_code END,
               category = ?, school_type = CASE WHEN ? != '' THEN ? ELSE school_type END,
               district = CASE WHEN ? != '' THEN ? ELSE district END,
               ppd_agency = CASE WHEN ? != '' THEN ? ELSE ppd_agency END,
               postcode = CASE WHEN ? != '' THEN ? ELSE postcode END,
               full_address = CASE WHEN ? != '' THEN ? ELSE full_address END,
               logo_source_url = CASE WHEN ? != '' THEN ? ELSE logo_source_url END,
               source_urls_json = CASE WHEN ? != '[]' THEN ? ELSE source_urls_json END,
               review_required = ?, review_notes = CASE WHEN ? != '' THEN ? ELSE review_notes END,
               latitude = ?, longitude = ?, location_status = ?,
               geocode_note = CASE WHEN ? != '' THEN ? ELSE geocode_note END,
               updated_at = datetime('now')
             WHERE id = ?`
          ).bind(
            fullName, displayName, norm,
            schoolCode, schoolCode,
            altCode, altCode,
            category, schoolType, schoolType,
            district, district,
            ppdAgency, ppdAgency,
            postcode, postcode,
            fullAddress, fullAddress,
            logoSourceUrl, logoSourceUrl,
            sourceUrlsJson, sourceUrlsJson,
            reviewRequired, reviewNotes, reviewNotes,
            nextLat, nextLng, nextLocStatus,
            String(raw.location_note || ""), String(raw.location_note || ""),
            matched.id
          )
        );
        updatedExisting++;
        importedIds.push(matched.id);
        continue;
      }

      let lat = parseCoord(raw.latitude ?? raw.lat);
      let lng = parseCoord(raw.longitude ?? raw.lng ?? raw.lon);
      let locStatus = "missing";
      let geoSource = "";
      let geoNote = String(raw.location_note || "");
      let addrOut = fullAddress;
      let lastGeoAt: string | null = null;

      if (isValidMalaysiaCoords(lat, lng)) {
        locStatus = raw.location_status === "ambiguous" ? "ambiguous" : "pending";
        geoSource = "import";
        if (!geoNote) geoNote = "Koordinat daripada fail import — menunggu pengesahan pentadbir.";
        lastGeoAt = new Date().toISOString();
        identifiedLocations++;
        awaitingVerification++;
      } else {
        lat = null;
        lng = null;
        if (autoGeocode && inlineGeocoded < 6) {
          const geo = await geocodeSchoolWithCache(c.env.DB, { full_name: fullName, district, state });
          lat = geo.latitude;
          lng = geo.longitude;
          locStatus = geo.status;
          geoSource = "nominatim";
          geoNote = geoNote || geo.note;
          if (!addrOut && geo.display_name) addrOut = geo.display_name;
          lastGeoAt = new Date().toISOString();
          if (geo.status === "pending") {
            identifiedLocations++;
            awaitingVerification++;
          } else if (geo.status === "ambiguous") {
            awaitingVerification++;
          } else {
            failedSearches++;
          }
          inlineGeocoded++;
          if (!geo.from_cache && inlineGeocoded < 6) {
            await new Promise((resolve) => setTimeout(resolve, 1050));
          }
        }
      }

      const id = `sam-${randomToken(6)}`;
      existingPair.set(`${norm}||${stateLow}`, { id });
      if (schoolCode) existingCodes.set(schoolCode, { id });
      importedIds.push(id);

      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO sam_schools (
            id, full_name, display_name, normalized_name, school_code, alternate_school_code,
            category, school_type, state, district, ppd_agency, postcode,
            logo_key, logo_url, logo_verified, logo_status, logo_source_url, logo_source_note,
            website_url, source_urls_json, review_required, review_notes,
            status, is_featured, sort_order,
            latitude, longitude, full_address, location_status, geocode_source, geocode_note, last_geocoded_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '', 0, 'pending_school_asset', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          id, fullName, displayName, norm, schoolCode, altCode,
          category, schoolType, state, district, ppdAgency, postcode,
          logoSourceUrl, logoSourceNote,
          websiteUrl, sourceUrlsJson, reviewRequired, reviewNotes,
          status, isFeatured, nextOrder++,
          lat, lng, addrOut, locStatus, geoSource, geoNote, lastGeoAt
        )
      );
      inserted++;
    }

    for (let i = 0; i < stmts.length; i += 50) {
      await c.env.DB.batch(stmts.slice(i, i + 50));
    }

    await logActivity(c.env.DB, {
      adminId: admin.adminId,
      adminUsername: admin.username,
      action: "sam.school.bulk_import",
      targetType: "sam_school",
      details: `Import pukal: ${inserted} baharu, ${updatedExisting} dikemas kini, ${skippedDuplicates} pendua dilangkau`,
      result: "success"
    });

    return c.json({
      success: true,
      inserted,
      updated_existing: updatedExisting,
      total_imported: inserted + updatedExisting,
      identified_locations: identifiedLocations,
      awaiting_verification: awaitingVerification,
      failed_searches: failedSearches,
      remaining_to_geocode: Math.max(0, inserted - inlineGeocoded),
      skipped_duplicates: skippedDuplicates,
      invalid_rows: errors.length,
      imported_ids: importedIds,
      errors: errors.slice(0, 20)
    });
  });

  // Export School Database as UTF-8 BOM CSV (Excel compatible)
  app.get("/api/v1/admin/sam/schools/export.csv", requireAdmin, async (c) => {
    const { results } = await c.env.DB.prepare(
      `SELECT id, full_name, school_code, category, state, district, latitude, longitude, full_address, location_status, last_geocoded_at, logo_verified, website_url, registration_date, status, is_featured, created_at, updated_at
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
      "latitude",
      "longitude",
      "full_address",
      "location_status",
      "last_geocoded_at",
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
        r.latitude ?? "",
        r.longitude ?? "",
        r.full_address || "",
        r.location_status || "missing",
        r.last_geocoded_at || "",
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
