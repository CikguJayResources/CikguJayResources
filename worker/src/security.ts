/**
 * Security utilities for CikguJayResources Software Update Centre:
 * - PBKDF2-SHA256 password hashing (100,000 iterations + random 16-byte salt)
 * - Timing-safe string comparison
 * - SHA-256 checksum calculation
 * - Explicit file extension allowlist & path traversal prevention
 * - D1-backed rate limiting
 */

const ALLOWED_EXTENSIONS = new Set([
  "exe",
  "msi",
  "msix",
  "appinstaller",
  "zip",
  "dmg",
  "pkg",
  "appimage",
  "tar.gz",
  "sig",
  "asc",
  "json",
  "yml",
  "yaml",
  "blockmap"
]);

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function sha256Hex(data: ArrayBuffer | Uint8Array | string): Promise<string> {
  const bytes =
    typeof data === "string"
      ? new TextEncoder().encode(data)
      : data instanceof Uint8Array
      ? data
      : new Uint8Array(data);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return toHex(digest);
}

/**
 * Compute SHA-256 of an arbitrarily large ReadableStream (e.g. 75 MB - 500 MB R2 object)
 * in O(1) memory using Cloudflare Workers' native crypto.DigestStream.
 */
export async function sha256StreamHex(stream: ReadableStream<Uint8Array>): Promise<string> {
  const CryptoAny = crypto as unknown as {
    DigestStream?: new (algorithm: string) => WritableStream<Uint8Array> & { digest: Promise<ArrayBuffer> };
  };
  if (typeof CryptoAny.DigestStream === "function") {
    const digestStream = new CryptoAny.DigestStream("SHA-256");
    await stream.pipeTo(digestStream);
    const digest = await digestStream.digest;
    return toHex(digest);
  }
  // Fallback for non-Workers runtimes without DigestStream (small files only)
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const ch of chunks) {
    merged.set(ch, offset);
    offset += ch.byteLength;
  }
  return sha256Hex(merged);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return `pbkdf2$100000$${toHex(salt)}$${toHex(derived)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10000) return false;

  const salt = fromHex(parts[2]);
  const expectedHex = parts[3];

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derived = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return timingSafeEqual(toHex(derived), expectedHex);
}

export function sanitizeFilename(rawName: string): { filename: string; ext: string } | null {
  if (!rawName || typeof rawName !== "string") return null;
  // Strip any directory components & dangerous characters
  const base = rawName.split(/[\\/]/).pop() || "";
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, "_");
  if (!cleaned || cleaned.startsWith(".") || cleaned.includes("..")) return null;

  const lower = cleaned.toLowerCase();
  let matchedExt = "";
  if (lower.endsWith(".tar.gz")) {
    matchedExt = "tar.gz";
  } else {
    const idx = lower.lastIndexOf(".");
    if (idx <= 0 || idx === lower.length - 1) return null;
    matchedExt = lower.slice(idx + 1);
  }

  if (!ALLOWED_EXTENSIONS.has(matchedExt)) return null;
  return { filename: cleaned, ext: matchedExt };
}

export function buildImmutableStorageKey(
  productId: string,
  version: string,
  os: string,
  arch: string,
  channel: string,
  filename: string
): string {
  const safeSeg = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, "_");
  return `${safeSeg(productId)}/releases/${safeSeg(version)}/${safeSeg(os)}/${safeSeg(arch)}/${safeSeg(channel)}/${safeSeg(filename)}`;
}

export async function checkRateLimit(
  db: D1Database,
  bucketKey: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = Math.floor(Date.now() / 1000);
  const row = await db
    .prepare("SELECT count, reset_at FROM rate_limits WHERE bucket_key = ?")
    .bind(bucketKey)
    .first<{ count: number; reset_at: number }>();

  if (!row || row.reset_at <= now) {
    const resetAt = now + windowSeconds;
    await db
      .prepare(
        "INSERT INTO rate_limits (bucket_key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(bucket_key) DO UPDATE SET count = 1, reset_at = ?"
      )
      .bind(bucketKey, resetAt, resetAt)
      .run();
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (row.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: row.reset_at };
  }

  const nextCount = row.count + 1;
  await db
    .prepare("UPDATE rate_limits SET count = ? WHERE bucket_key = ?")
    .bind(nextCount, bucketKey)
    .run();

  return { allowed: true, remaining: Math.max(0, limit - nextCount), resetAt: row.reset_at };
}
