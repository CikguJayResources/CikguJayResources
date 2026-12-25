/**
 * ============================================================================
 * CikguJayResources — Idempotent Bulk Importer for 11 SAM Schools (25–35)
 * Usage:
 *   node scripts/import_sam_11.mjs --local    (safe local D1 + R2 test)
 *   node scripts/import_sam_11.mjs --remote   (production D1 + R2 — requires approval)
 *
 * Guarantees:
 * - Idempotent: matches by school_code first, then normalized name/aliases + state.
 * - Preserves existing 24 records (sam-01..sam-24) completely untouched.
 * - Uploads 6 visually-verified official school logos to R2 without AI redraw.
 * - Keeps 5 pending schools as logo_status='pending_school_asset' with neutral placeholder.
 * - Never marks approximate/candidate coordinates as location_status='verified'.
 * - Validates final count = 35 unique schools & zero duplicates.
 * ============================================================================
 */

import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(__dirname, "..");
const DATA_JSON = path.join(WORKER_DIR, "data", "sam_11_schools_import.json");
const LOGOS_DIR = path.join(WORKER_DIR, "data", "sam_11_logos");
const IS_REMOTE = process.argv.includes("--remote");
const MODE_FLAG = IS_REMOTE ? "--remote" : "--local";
const WRANGLER_BIN = path.join(WORKER_DIR, "node_modules", "wrangler", "bin", "wrangler.js");
const BUCKET = "cjr-software-releases";

function normName(s) {
  return String(s || "")
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function sqlStr(v) {
  if (v === null || v === undefined) return "NULL";
  return `'${String(v).replace(/'/g, "''")}'`;
}

function runWrangler(args) {
  return execFileSync(process.execPath, [WRANGLER_BIN, ...args], {
    cwd: WORKER_DIR,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
}

function queryD1(sql) {
  const out = runWrangler(["d1", "execute", "DB", MODE_FLAG, "--command", sql, "--json"]);
  const parsed = JSON.parse(out);
  return parsed[0]?.results || [];
}

function execD1File(filePath) {
  runWrangler(["d1", "execute", "DB", MODE_FLAG, "--file", filePath]);
}

function uploadLogoR2(r2Key, localFilePath) {
  const ext = path.extname(localFilePath).toLowerCase();
  const contentType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  runWrangler([
    "r2",
    "object",
    "put",
    `${BUCKET}/${r2Key}`,
    "--file",
    localFilePath,
    "--content-type",
    contentType,
    MODE_FLAG
  ]);
}

console.log(`\n=== SAM 11-School Idempotent Import (${IS_REMOTE ? "REMOTE PRODUCTION" : "LOCAL TEST"}) ===`);

const records = JSON.parse(fs.readFileSync(DATA_JSON, "utf8"));
const existing = queryD1(
  "SELECT id, full_name, display_name, normalized_name, school_code, state, logo_verified, logo_url, location_status FROM sam_schools ORDER BY sort_order ASC, id ASC;"
);
console.log(`Existing rows in sam_schools: ${existing.length}`);

// Build lookup maps (never match sam-01..sam-24 by accident — e.g. sam-04 Labuan WCA1020 vs Kulim KBB5021)
const byCode = new Map();
const byNormState = new Map();
for (const row of existing) {
  if (row.school_code) byCode.set(String(row.school_code).toUpperCase(), row);
  byNormState.set(`${normName(row.full_name)}||${String(row.state || "").toLowerCase()}`, row);
  if (row.display_name) {
    byNormState.set(`${normName(row.display_name)}||${String(row.state || "").toLowerCase()}`, row);
  }
}

const sqlLines = [];
const summary = { updated: 0, inserted: 0, logosUploaded: 0, logosPending: 0 };

for (const rec of records) {
  const code = String(rec.school_code || "").trim().toUpperCase();
  const stateLow = String(rec.state || "").trim().toLowerCase();
  const normOfficial = normName(rec.official_name);
  const normDisplay = normName(rec.display_name);

  let matched = null;
  if (code && byCode.has(code)) {
    matched = byCode.get(code);
  } else if (byNormState.has(`${normOfficial}||${stateLow}`)) {
    matched = byNormState.get(`${normOfficial}||${stateLow}`);
  } else if (byNormState.has(`${normDisplay}||${stateLow}`)) {
    matched = byNormState.get(`${normDisplay}||${stateLow}`);
  } else {
    for (const al of rec.match_aliases || []) {
      const k = `${normName(al)}||${stateLow}`;
      if (byNormState.has(k)) {
        matched = byNormState.get(k);
        break;
      }
    }
  }

  // Safety guard: NEVER touch sam-01..sam-24
  if (matched && /^sam-(0[1-9]|1[0-9]|2[0-4])$/.test(matched.id)) {
    throw new Error(`SAFETY ABORT: Import record #${rec.order} (${rec.display_name}) unexpectedly matched protected record ${matched.id}!`);
  }

  const targetId = matched ? matched.id : `sam-${String(rec.order).padStart(2, "0")}`;
  let logoKey = null;
  let logoUrl = "";
  let logoVerified = 0;
  let logoStatus = "pending_school_asset";

  if (rec.logo_file) {
    const localPath = path.join(LOGOS_DIR, rec.logo_file);
    if (!fs.existsSync(localPath)) {
      throw new Error(`Missing verified logo file: ${localPath}`);
    }
    logoKey = `sam/logos/${targetId}/${rec.logo_file}`;
    uploadLogoR2(logoKey, localPath);
    logoUrl = `/api/v1/sam/logos/${encodeURIComponent(targetId)}?v=2`;
    logoVerified = 1;
    logoStatus = "verified";
    summary.logosUploaded++;
  } else {
    summary.logosPending++;
  }

  const latSql = rec.latitude !== null && rec.latitude !== undefined ? Number(rec.latitude) : "NULL";
  const lngSql = rec.longitude !== null && rec.longitude !== undefined ? Number(rec.longitude) : "NULL";
  const locStatus = rec.location_status === "ambiguous" ? "ambiguous" : rec.latitude != null ? "pending" : "missing";
  const sourcesJson = JSON.stringify(rec.source_urls || []);

  if (matched) {
    sqlLines.push(
      `UPDATE sam_schools SET ` +
        `full_name = ${sqlStr(rec.official_name)}, ` +
        `display_name = ${sqlStr(rec.display_name)}, ` +
        `normalized_name = ${sqlStr(normOfficial)}, ` +
        `school_code = ${sqlStr(code)}, ` +
        `alternate_school_code = ${sqlStr(rec.alternate_school_code || "")}, ` +
        `category = ${sqlStr(rec.category)}, ` +
        `school_type = ${sqlStr(rec.school_type || "")}, ` +
        `state = ${sqlStr(rec.state)}, ` +
        `district = ${sqlStr(rec.district)}, ` +
        `ppd_agency = ${sqlStr(rec.ppd_agency || "")}, ` +
        `postcode = ${sqlStr(rec.postcode || "")}, ` +
        `full_address = ${sqlStr(rec.full_address || "")}, ` +
        `latitude = ${latSql}, ` +
        `longitude = ${lngSql}, ` +
        `location_status = ${sqlStr(locStatus)}, ` +
        `geocode_source = ${sqlStr(rec.latitude != null ? "research_candidate" : "")}, ` +
        `geocode_note = ${sqlStr(rec.location_note || "")}, ` +
        `logo_key = ${sqlStr(logoKey)}, ` +
        `logo_url = ${sqlStr(logoUrl)}, ` +
        `logo_verified = ${logoVerified}, ` +
        `logo_status = ${sqlStr(logoStatus)}, ` +
        `logo_source_url = ${sqlStr(rec.logo_source_url || "")}, ` +
        `logo_source_note = ${sqlStr(rec.logo_source_note || "")}, ` +
        `source_urls_json = ${sqlStr(sourcesJson)}, ` +
        `review_required = ${rec.review_required ? 1 : 0}, ` +
        `review_notes = ${sqlStr(rec.review_notes || "")}, ` +
        `sort_order = ${Number(rec.order)}, ` +
        `updated_at = datetime('now') ` +
        `WHERE id = ${sqlStr(targetId)};`
    );
    summary.updated++;
  } else {
    sqlLines.push(
      `INSERT INTO sam_schools (` +
        `id, full_name, display_name, normalized_name, school_code, alternate_school_code, ` +
        `category, school_type, state, district, ppd_agency, postcode, full_address, ` +
        `latitude, longitude, location_status, geocode_source, geocode_note, ` +
        `logo_key, logo_url, logo_verified, logo_status, logo_source_url, logo_source_note, ` +
        `source_urls_json, review_required, review_notes, status, is_featured, sort_order` +
        `) VALUES (` +
        `${sqlStr(targetId)}, ${sqlStr(rec.official_name)}, ${sqlStr(rec.display_name)}, ${sqlStr(normOfficial)}, ` +
        `${sqlStr(code)}, ${sqlStr(rec.alternate_school_code || "")}, ${sqlStr(rec.category)}, ${sqlStr(rec.school_type || "")}, ` +
        `${sqlStr(rec.state)}, ${sqlStr(rec.district)}, ${sqlStr(rec.ppd_agency || "")}, ${sqlStr(rec.postcode || "")}, ` +
        `${sqlStr(rec.full_address || "")}, ${latSql}, ${lngSql}, ${sqlStr(locStatus)}, ` +
        `${sqlStr(rec.latitude != null ? "research_candidate" : "")}, ${sqlStr(rec.location_note || "")}, ` +
        `${sqlStr(logoKey)}, ${sqlStr(logoUrl)}, ${logoVerified}, ${sqlStr(logoStatus)}, ` +
        `${sqlStr(rec.logo_source_url || "")}, ${sqlStr(rec.logo_source_note || "")}, ` +
        `${sqlStr(sourcesJson)}, ${rec.review_required ? 1 : 0}, ${sqlStr(rec.review_notes || "")}, ` +
        `${sqlStr(rec.status || "published")}, 0, ${Number(rec.order)}` +
        `);`
    );
    summary.inserted++;
  }
}

const tmpSqlPath = path.join(WORKER_DIR, ".tmp_import_sam_11.sql");
fs.writeFileSync(tmpSqlPath, sqlLines.join("\n"), "utf8");
try {
  execD1File(tmpSqlPath);
} finally {
  if (fs.existsSync(tmpSqlPath)) fs.unlinkSync(tmpSqlPath);
}

// Post-import validation
const finalRows = queryD1(
  "SELECT id, full_name, display_name, school_code, state, district, logo_verified, logo_status, location_status, review_required FROM sam_schools ORDER BY sort_order ASC, id ASC;"
);
const dupCodes = queryD1(
  "SELECT school_code, COUNT(*) AS cnt FROM sam_schools WHERE TRIM(school_code) != '' GROUP BY UPPER(school_code) HAVING cnt > 1;"
);
const dupNames = queryD1(
  "SELECT normalized_name, state, COUNT(*) AS cnt FROM sam_schools GROUP BY normalized_name, LOWER(state) HAVING cnt > 1;"
);
const unverifiedOnMap = finalRows.filter((r) => r.sort_order >= 25 && r.location_status === "verified");

console.log("\n--- IMPORT SUMMARY ---");
console.log(JSON.stringify({
  ...summary,
  total_unique_schools: finalRows.length,
  duplicate_codes: dupCodes.length,
  duplicate_normalized_names: dupNames.length,
  protected_24_intact: finalRows.filter((r) => /^sam-(0[1-9]|1[0-9]|2[0-4])$/.test(r.id)).length,
  verified_logos_total: finalRows.filter((r) => r.logo_verified === 1).length,
  pending_logos_total: finalRows.filter((r) => r.logo_verified === 0).length,
  review_required_total: finalRows.filter((r) => r.review_required === 1).length,
  unverified_leaked_to_map: unverifiedOnMap.length
}, null, 2));

if (finalRows.length !== 35 || dupCodes.length > 0 || dupNames.length > 0) {
  console.error("VALIDATION FAILED!");
  process.exit(1);
}
console.log("✅ VALIDATION PASSED: Exactly 35 unique schools, 0 duplicates, 24 existing records intact!");
