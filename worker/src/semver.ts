/**
 * Strict Semantic Versioning (SemVer 2.0.0) parser & comparator.
 * Supports: 1.0.0, 1.2.0, 2.0.0-beta.1, etc.
 * Never uses ordinary alphabetical string comparison.
 */

export interface ParsedSemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
  raw: string;
}

const SEMVER_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseSemVer(input: string): ParsedSemVer | null {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  const match = SEMVER_RE.exec(trimmed);
  if (!match) return null;

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  const prerelease = match[4] ? match[4] : null;

  return {
    major,
    minor,
    patch,
    prerelease,
    raw: `${major}.${minor}.${patch}${prerelease ? `-${prerelease}` : ""}`
  };
}

function compareIdentifiers(a: string, b: string): number {
  const aNum = /^\d+$/.test(a);
  const bNum = /^\d+$/.test(b);
  if (aNum && bNum) {
    const na = Number(a);
    const nb = Number(b);
    return na === nb ? 0 : na > nb ? 1 : -1;
  }
  if (aNum && !bNum) return -1; // Numeric identifiers always have lower precedence
  if (!aNum && bNum) return 1;
  return a === b ? 0 : a > b ? 1 : -1;
}

/**
 * Returns:
 *  1 if a > b
 * -1 if a < b
 *  0 if a == b
 */
export function compareSemVer(a: ParsedSemVer, b: ParsedSemVer): number {
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;

  // Normal version has higher precedence than pre-release
  if (!a.prerelease && !b.prerelease) return 0;
  if (!a.prerelease && b.prerelease) return 1;
  if (a.prerelease && !b.prerelease) return -1;

  const aParts = (a.prerelease || "").split(".");
  const bParts = (b.prerelease || "").split(".");
  const len = Math.max(aParts.length, bParts.length);

  for (let i = 0; i < len; i++) {
    if (i >= aParts.length) return -1;
    if (i >= bParts.length) return 1;
    const cmp = compareIdentifiers(aParts[i], bParts[i]);
    if (cmp !== 0) return cmp;
  }
  return 0;
}

export function isUpdateAvailable(currentStr: string, latestStr: string): boolean {
  const cur = parseSemVer(currentStr);
  const lat = parseSemVer(latestStr);
  if (!cur || !lat) return false;
  return compareSemVer(lat, cur) > 0;
}

export function meetsMinVersion(currentStr: string, minStr: string | null): boolean {
  if (!minStr) return true;
  const cur = parseSemVer(currentStr);
  const min = parseSemVer(minStr);
  if (!cur || !min) return false;
  return compareSemVer(cur, min) >= 0;
}
