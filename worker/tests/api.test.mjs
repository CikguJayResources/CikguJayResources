import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const BASE = 'http://127.0.0.1:8787';

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function run() {
  console.log('1. Health check...');
  const health = await req('/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(health.json?.status, 'ok');

  console.log('2. Unauthorized access blocked (401)...');
  const unauth = await req('/api/v1/admin/overview');
  assert.equal(unauth.status, 401);

  console.log('3. Bootstrap admin (idempotent if already bootstrapped)...');
  const boot = await req('/api/v1/admin/auth/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bootstrap_secret: 'local-dev-bootstrap-secret',
      username: 'admin',
      email: 'admin@cikgujayresources.my',
      name: 'Cikgu Jay Admin',
      password: 'TestPassword123!'
    })
  });
  assert.ok([200, 201, 403, 409].includes(boot.status), `Unexpected bootstrap status: ${boot.status} ${boot.text}`);

  console.log('4. Admin login + cookie + CSRF token...');
  const login = await req('/api/v1/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@cikgujayresources.my',
      password: 'TestPassword123!'
    })
  });
  assert.equal(login.status, 200, `Login failed: ${login.text}`);
  assert.equal(login.json?.authenticated, true);
  const setCookie = login.headers.get('set-cookie');
  assert.ok(setCookie && setCookie.includes('cjr_admin_session='), 'Missing session cookie');
  const cookie = setCookie.split(';')[0];
  const csrf = login.json.csrf_token;
  assert.ok(csrf, 'Missing CSRF token');

  console.log('5. CSRF protection check (403 without X-CSRF-Token)...');
  const noCsrf = await req('/api/v1/admin/releases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ product_id: 'stim-helper', version: '0.0.1' })
  });
  assert.equal(noCsrf.status, 403);

  const authHeaders = {
    Cookie: cookie,
    'X-CSRF-Token': csrf
  };

  // Helper to create, upload, and publish a release
  async function createAndPublish(version, title, os = 'windows', arch = 'x64', channel = 'stable') {
    const createRes = await req('/api/v1/admin/releases', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: 'stim-helper',
        version,
        title,
        channel,
        os,
        arch,
        release_type: 'minor',
        min_compatible_version: '1.0.0',
        summary: `Summary for ${version}`,
        known_issues: '',
        compatibility_notes: 'Windows 10/11 64-bit',
        is_mandatory: false,
        changelog_items: [
          { category: 'new_features', description_ms: `Ciri baharu ${version}`, description_en: `New feature ${version}` }
        ]
      })
    });
    assert.equal(createRes.status, 201, `Create release ${version} failed: ${createRes.text}`);
    const releaseId = createRes.json.release?.id ?? createRes.json.id;

    const payload = Buffer.from(`STiM-Helper-Installer-${version}-dummy-binary-payload`);
    const expectedSha = crypto.createHash('sha256').update(payload).digest('hex');

    const form = new FormData();
    form.append('file', new Blob([payload], { type: 'application/octet-stream' }), `STiM-Helper-Setup-${version}.exe`);

    const uploadRes = await req(`/api/v1/admin/releases/${releaseId}/artefacts`, {
      method: 'POST',
      headers: authHeaders,
      body: form
    });
    assert.equal(uploadRes.status, 201, `Upload artefact ${version} failed: ${uploadRes.text}`);
    assert.equal(uploadRes.json.artefact.sha256, expectedSha, 'SHA-256 mismatch');

    const pubRes = await req(`/api/v1/admin/releases/${releaseId}/status`, {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'publish' })
    });
    assert.equal(pubRes.status, 200, `Publish ${version} failed: ${pubRes.text}`);
    return { releaseId, expectedSha, size: payload.length };
  }

  const suffix = Date.now() % 100000;
  const v1 = `1.0.${suffix}`;
  const v2 = `1.1.${suffix}`;

  console.log(`6. Creating & publishing ${v1} and ${v2}...`);
  const r1 = await createAndPublish(v1, 'Initial Test Release');
  const r2 = await createAndPublish(v2, 'Second Test Release');

  console.log('7. SemVer check: /api/v1/updates/stim-helper/check...');
  const checkUpdate = await req(`/api/v1/updates/stim-helper/check?version=${v1}&platform=windows&arch=x64&channel=stable`);
  assert.equal(checkUpdate.status, 200, `Check failed: ${checkUpdate.text}`);
  assert.equal(checkUpdate.json.update_available, true);
  assert.equal(checkUpdate.json.latest_version, v2);
  assert.equal(checkUpdate.json.sha256, r2.expectedSha);

  const checkUpToDate = await req(`/api/v1/updates/stim-helper/check?version=${v2}&platform=windows&arch=x64&channel=stable`);
  assert.equal(checkUpToDate.status, 200);
  assert.equal(checkUpToDate.json.update_available, false);

  console.log('8. Latest endpoint & Download endpoint + download_events increment...');
  const latest = await req('/api/v1/updates/stim-helper/latest?platform=windows&arch=x64&channel=stable');
  assert.equal(latest.status, 200);
  assert.equal(latest.json.release?.version ?? latest.json.latest_version ?? latest.json.version, v2);

  const dlRes = await fetch(`${BASE}/api/v1/downloads/stim-helper/${r2.releaseId}`);
  assert.equal(dlRes.status, 200);
  const dlBuf = Buffer.from(await dlRes.arrayBuffer());
  assert.equal(crypto.createHash('sha256').update(dlBuf).digest('hex'), r2.expectedSha);

  const analyticsRes = await req('/api/v1/admin/analytics?days=30', { headers: { Cookie: cookie } });
  assert.equal(analyticsRes.status, 200);
  const totalDl = (analyticsRes.json.daily || []).reduce((s, d) => s + (d.count || 0), 0);
  assert.ok(totalDl >= 1, `Expected total downloads >= 1, got ${JSON.stringify(analyticsRes.json)}`);

  console.log('9. Server-side rollback from v2 -> v1...');
  const rbRes = await req(`/api/v1/admin/releases/${r2.releaseId}/rollback`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reason: 'Automated integration test rollback',
      restore_release_id: r1.releaseId
    })
  });
  assert.equal(rbRes.status, 200, `Rollback failed: ${rbRes.text}`);

  const latestAfterRb = await req('/api/v1/updates/stim-helper/latest?platform=windows&arch=x64&channel=stable');
  assert.equal(latestAfterRb.status, 200);
  assert.notEqual(latestAfterRb.json.release?.version ?? latestAfterRb.json.latest_version ?? latestAfterRb.json.version, v2);

  console.log('ALL_API_TESTS_PASSED');
}

run().catch((err) => {
  console.error('TEST_FAILED:', err);
  process.exit(1);
});
