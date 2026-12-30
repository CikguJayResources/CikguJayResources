/**
 * ============================================================================
 * Phase 10 Automated Security & Functional Test Suite — STiM Central Licensing
 * Spawns local `wrangler dev` against local D1 (with migration 0006 applied)
 * and verifies all 20+ licensing, OTP, RBAC, download entitlement, email-change,
 * suspicious-activity, and Ed25519 offline signature scenarios.
 * ============================================================================
 */

import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(__dirname, "..");
const WRANGLER_BIN = path.join(WORKER_DIR, "node_modules", "wrangler", "bin", "wrangler.js");
const PERSIST_DIR = path.join(WORKER_DIR, ".wrangler", "test-licensing-state");
const PORT = 8793;
const BASE = `http://127.0.0.1:${PORT}`;
const BOOTSTRAP_SECRET = "local-test-bootstrap-secret-2026";

let proc = null;

async function waitForHealth(timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/v1/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error("Local wrangler dev failed to start within timeout");
}

function pemToUint8(pem) {
  const clean = pem.replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "").replace(/\s+/g, "");
  return Uint8Array.from(Buffer.from(clean, "base64"));
}

function canonicalJson(obj) {
  const ordered = {};
  Object.keys(obj).sort().forEach((k) => { ordered[k] = obj[k]; });
  return JSON.stringify(ordered);
}

async function verifyEd25519Offline(publicKeyPem, licenceObj, signatureB64) {
  const pubKey = await crypto.subtle.importKey(
    "spki",
    pemToUint8(publicKeyPem),
    { name: "Ed25519" },
    false,
    ["verify"]
  );
  const sig = Uint8Array.from(Buffer.from(signatureB64, "base64"));
  const data = new TextEncoder().encode(canonicalJson(licenceObj));
  return crypto.subtle.verify({ name: "Ed25519" }, pubKey, sig, data);
}

test.before(async () => {
  fs.rmSync(PERSIST_DIR, { recursive: true, force: true });
  execFileSync(
    process.execPath,
    [WRANGLER_BIN, "d1", "migrations", "apply", "DB", "--local", "--persist-to", PERSIST_DIR],
    { cwd: WORKER_DIR, stdio: "ignore" }
  );
  proc = spawn(
    process.execPath,
    [
      WRANGLER_BIN,
      "dev",
      "--local",
      "--persist-to",
      PERSIST_DIR,
      "--port",
      String(PORT),
      "--var",
      `ADMIN_BOOTSTRAP_SECRET:${BOOTSTRAP_SECRET}`,
      "--var",
      "OTP_DEV_ECHO:true"
    ],
    { cwd: WORKER_DIR, stdio: ["ignore", "pipe", "inherit"] }
  );
  await waitForHealth();
});

test.after(() => {
  if (proc) proc.kill();
  setTimeout(() => fs.rmSync(PERSIST_DIR, { recursive: true, force: true }), 400);
});

test("STiM Central Licensing — Full End-to-End Security & Functional Suite", async () => {
  // 0. Bootstrap or login admin on local D1
  const adminUser = "lictest_admin";
  const adminPass = "TestAdminPass2026!";
  await fetch(`${BASE}/api/v1/admin/auth/bootstrap`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bootstrap_secret: BOOTSTRAP_SECRET,
      username: adminUser,
      email: "admin@cikgujayresources.my",
      password: adminPass
    })
  });

  const loginRes = await fetch(`${BASE}/api/v1/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: adminUser, password: adminPass })
  });
  assert.equal(loginRes.status, 200, "Admin login should succeed");
  const setCookieHeader = loginRes.headers.get("set-cookie") || "";
  const cookie = setCookieHeader.split(";")[0];
  const loginJson = await loginRes.json();
  const csrf = loginJson.csrf_token;

  async function adminApi(p, method = "GET", body = null) {
    const res = await fetch(`${BASE}${p}`, {
      method,
      headers: {
        Cookie: cookie,
        "X-CSRF-Token": csrf,
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  }

  // 1. LICENCE GENERATION TESTS
  const invalidEmailRes = await adminApi("/api/v1/admin/licences", "POST", {
    email_1: "not-an-email",
    package_id: "stim_only"
  });
  assert.equal(invalidEmailRes.status, 400, "Invalid email must be rejected");

  const dupEmailRes = await adminApi("/api/v1/admin/licences", "POST", {
    email_1: "same@school.edu.my",
    email_2: "SAME@school.edu.my",
    package_id: "stim_only"
  });
  assert.equal(dupEmailRes.status, 400, "Duplicate email 1 & 2 must be rejected");

  const idemKey = `idem-${Date.now()}`;
  const genSingle = await adminApi("/api/v1/admin/licences", "POST", {
    email_1: "Cikgu1@School.edu.my",
    package_id: "stim_only",
    customer_name: "SK Harmoni",
    purchase_ref: "BCL-TEST-001",
    idempotency_key: idemKey
  });
  assert.equal(genSingle.status, 201, "STiM-only key with 1 email should be generated");
  assert.match(genSingle.data.activation_key, /^STIM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const stimOnlyKey = genSingle.data.activation_key;
  const stimOnlyId = genSingle.data.licence.id;

  // Duplicate submission prevention
  const dupSubmit = await adminApi("/api/v1/admin/licences", "POST", {
    email_1: "cikgu1@school.edu.my",
    package_id: "stim_only",
    idempotency_key: idemKey
  });
  assert.equal(dupSubmit.status, 409, "Duplicate idempotency_key submission must be blocked");

  // Generate bundle key with 2 emails
  const genBundle = await adminApi("/api/v1/admin/licences", "POST", {
    email_1: "teacher1@gmail.com",
    email_2: "teacher2@gmail.com",
    package_id: "stim_bundle",
    customer_name: "SMK Contoh",
    purchase_ref: "BCL-TEST-002"
  });
  assert.equal(genBundle.status, 201, "Bundle key with 2 emails should be generated");
  assert.notEqual(genBundle.data.activation_key, stimOnlyKey, "Keys must be unique");
  const bundleKey = genBundle.data.activation_key;
  const bundleId = genBundle.data.licence.id;

  // 2. ACTIVATION & SUSPICIOUS 3RD-EMAIL DETECTION
  const badKeyRes = await fetch(`${BASE}/api/v1/activate/request-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "teacher1@gmail.com", activation_key: "STIM-AAAA-BBBB-CCCC" })
  });
  assert.equal(badKeyRes.status, 401, "Incorrect key must be rejected");

  // Third unauthorised email on 2-email bundle licence -> rejected, flagged suspicious, NOT auto-revoked!
  const thirdEmailRes = await fetch(`${BASE}/api/v1/activate/request-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "teacher3@gmail.com", activation_key: bundleKey })
  });
  assert.equal(thirdEmailRes.status, 403, "3rd unauthorised email must be rejected");

  const bundleDetailAfterSusp = await adminApi(`/api/v1/admin/licences/${bundleId}`);
  assert.equal(bundleDetailAfterSusp.data.licence.status, "active", "Suspicious attempt must NOT auto-revoke licence");
  assert.equal(bundleDetailAfterSusp.data.licence.suspicious_flag, true, "Licence must be flagged as suspicious");

  // Authorised Email 2 activation on bundle
  const reqOtp2 = await fetch(`${BASE}/api/v1/activate/request-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "TEACHER2@GMAIL.COM", activation_key: bundleKey })
  });
  const otp2Data = await reqOtp2.json();
  assert.equal(reqOtp2.status, 200, "Authorised Email 2 should receive OTP");
  assert.ok(otp2Data._dev_code, "Local dev OTP should be present for automated test");

  const ver2 = await fetch(`${BASE}/api/v1/activate/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "teacher2@gmail.com", activation_key: bundleKey, code: otp2Data._dev_code })
  });
  const ver2Data = await ver2.json();
  assert.equal(ver2.status, 200, "Email 2 OTP verification should succeed");
  const bundlePortalToken = ver2Data.portal_token;

  // 3. DOWNLOAD PERMISSIONS (STiM-Only vs Bundle)
  const reqOtp1 = await fetch(`${BASE}/api/v1/activate/request-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu1@school.edu.my", activation_key: stimOnlyKey })
  });
  const otp1Data = await reqOtp1.json();
  const ver1 = await fetch(`${BASE}/api/v1/activate/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu1@school.edu.my", activation_key: stimOnlyKey, code: otp1Data._dev_code })
  });
  const stimOnlyPortalToken = (await ver1.json()).portal_token;

  const stimOnlyAllow = await fetch(`${BASE}/api/v1/activate/download-link`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({ product_id: "stim", release_id: "rel-test" })
  });
  assert.equal(stimOnlyAllow.status, 200, "STiM-only customer can request STiM download link");

  const stimOnlyDenyHelper = await fetch(`${BASE}/api/v1/activate/download-link`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({ product_id: "stim-helper", release_id: "rel-test" })
  });
  assert.equal(stimOnlyDenyHelper.status, 403, "STiM-only customer MUST be blocked from STiM Helper download");

  const bundleAllowHelper = await fetch(`${BASE}/api/v1/activate/download-link`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${bundlePortalToken}` },
    body: JSON.stringify({ product_id: "stim-helper", release_id: "rel-test" })
  });
  assert.equal(bundleAllowHelper.status, 200, "Bundle customer can request STiM Helper download link");

  const unauthDl = await fetch(`${BASE}/api/v1/activate/download-link`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ product_id: "stim", release_id: "rel-test" })
  });
  assert.equal(unauthDl.status, 401, "Unauthenticated download link request must be rejected");

  // 4. SECOND EMAIL REGISTRATION + MAX 2 ENFORCEMENT
  const e2Req = await fetch(`${BASE}/api/v1/activate/second-email/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({ second_email: "cikgu2@school.edu.my" })
  });
  const e2ReqData = await e2Req.json();
  assert.equal(e2Req.status, 200, "Second email OTP request on 1-email licence should succeed");

  const e2Ver = await fetch(`${BASE}/api/v1/activate/second-email/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({ second_email: "cikgu2@school.edu.my", code: e2ReqData._dev_code })
  });
  assert.equal(e2Ver.status, 200, "Second email registration should succeed");

  const e3Req = await fetch(`${BASE}/api/v1/activate/second-email/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({ second_email: "cikgu3@school.edu.my" })
  });
  assert.equal(e3Req.status, 409, "Third email registration MUST be rejected (max 2)");

  // 5. EMAIL CHANGE REQUEST (Old email stays authorised until admin approval)
  const ecReq = await fetch(`${BASE}/api/v1/activate/email-change/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({
      current_email: "cikgu2@school.edu.my",
      replacement_email: "cikgu2.new@school.edu.my",
      reason: "Tukar emel rasmi sekolah"
    })
  });
  const ecReqData = await ecReq.json();
  assert.equal(ecReq.status, 200);

  const ecVer = await fetch(`${BASE}/api/v1/activate/email-change/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${stimOnlyPortalToken}` },
    body: JSON.stringify({ replacement_email: "cikgu2.new@school.edu.my", code: ecReqData._dev_code })
  });
  const ecVerData = await ecVer.json();
  assert.equal(ecVer.status, 200);
  assert.equal(ecVerData.status, "pending");

  // Confirm old email STILL works before admin approval
  const oldStillWorks = await fetch(`${BASE}/api/v1/activate/request-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu2@school.edu.my", activation_key: stimOnlyKey })
  });
  assert.equal(oldStillWorks.status, 200, "Old email MUST remain authorised until admin approves");

  // Admin approves email change
  const approveRes = await adminApi(`/api/v1/admin/licences/email-changes/${ecVerData.request_id}/review`, "POST", {
    decision: "approved",
    review_note: "Disahkan"
  });
  assert.equal(approveRes.status, 200, "Admin email-change approval should succeed");

  // New email now works
  const newNowWorks = await fetch(`${BASE}/api/v1/activate/request-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu2.new@school.edu.my", activation_key: stimOnlyKey })
  });
  assert.equal(newNowWorks.status, 200, "Replacement email should be authorised after admin approval");

  // 6. ED25519 OFFLINE LICENCE SIGNING & TAMPER REJECTION
  const devStimOnlyHelper = await fetch(`${BASE}/api/v1/licence/activate-device`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu1@school.edu.my", activation_key: stimOnlyKey, product_id: "stim-helper" })
  });
  assert.equal(devStimOnlyHelper.status, 403, "STiM-only key MUST NOT activate STiM Helper desktop app");

  const devStimOk = await fetch(`${BASE}/api/v1/licence/activate-device`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu1@school.edu.my", activation_key: stimOnlyKey, product_id: "stim" })
  });
  const devData = await devStimOk.json();
  assert.equal(devStimOk.status, 200, "Valid desktop activation should return Ed25519-signed offline licence");

  const validSig = await verifyEd25519Offline(
    devData.public_key_pem,
    devData.offline_licence.licence,
    devData.offline_licence.signature
  );
  assert.equal(validSig, true, "Offline Ed25519 signature must verify cleanly");

  const tamperedLicence = { ...devData.offline_licence.licence, package_id: "stim_bundle" };
  const tamperedSig = await verifyEd25519Offline(
    devData.public_key_pem,
    tamperedLicence,
    devData.offline_licence.signature
  );
  assert.equal(tamperedSig, false, "Tampered offline licence file MUST fail Ed25519 verification");

  // 7. UPGRADE STiM-ONLY -> BUNDLE, SUSPEND/REACTIVATE & PERMANENT REVOKE
  const upgRes = await adminApi(`/api/v1/admin/licences/${stimOnlyId}/upgrade`, "POST", {
    package_id: "stim_bundle",
    purchase_ref: "UPG-001"
  });
  assert.equal(upgRes.status, 200, "Admin upgrade to bundle should succeed");

  const devHelperAfterUpgrade = await fetch(`${BASE}/api/v1/licence/activate-device`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu1@school.edu.my", activation_key: stimOnlyKey, product_id: "stim-helper" })
  });
  assert.equal(devHelperAfterUpgrade.status, 200, "Upgraded licence should now activate STiM Helper");

  const suspRes = await adminApi(`/api/v1/admin/licences/${stimOnlyId}/status`, "POST", { action: "suspend", reason: "Check" });
  assert.equal(suspRes.status, 200);
  const blockedSusp = await fetch(`${BASE}/api/v1/licence/activate-device`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "cikgu1@school.edu.my", activation_key: stimOnlyKey, product_id: "stim" })
  });
  assert.equal(blockedSusp.status, 403, "Suspended licence must be rejected");

  const reactRes = await adminApi(`/api/v1/admin/licences/${stimOnlyId}/status`, "POST", { action: "reactivate" });
  assert.equal(reactRes.status, 200, "Suspended licence must be reactivable");

  const revNoConfirm = await adminApi(`/api/v1/admin/licences/${stimOnlyId}/status`, "POST", { action: "revoke" });
  assert.equal(revNoConfirm.status, 400, "Revoke without confirm_permanent must be rejected");

  const revOk = await adminApi(`/api/v1/admin/licences/${stimOnlyId}/status`, "POST", {
    action: "revoke",
    confirm_permanent: true,
    reason: "Test permanent revoke"
  });
  assert.equal(revOk.status, 200);

  const reactAfterRev = await adminApi(`/api/v1/admin/licences/${stimOnlyId}/status`, "POST", { action: "reactivate" });
  assert.equal(reactAfterRev.status, 409, "Permanently revoked licence MUST NOT be reactivated");
});
