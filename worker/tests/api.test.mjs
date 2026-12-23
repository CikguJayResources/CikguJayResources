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
  console.log('1. Health check & multi-product flag...');
  const health = await req('/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(health.json?.status, 'ok');
  assert.equal(health.json?.multi_product, true);

  console.log('2. Public products directory contains STiM (licensed) & STiM Helper (public)...');
  const pubProds = await req('/api/v1/products');
  assert.equal(pubProds.status, 200);
  const stimProd = pubProds.json.products.find((p) => p.id === 'stim');
  const helperProd = pubProds.json.products.find((p) => p.id === 'stim-helper');
  assert.ok(stimProd, 'STiM missing from /api/v1/products');
  assert.ok(helperProd, 'STiM Helper missing from /api/v1/products');
  assert.equal(stimProd.download_policy, 'licensed');
  assert.equal(helperProd.download_policy, 'public');

  console.log('3. Unauthorized admin access blocked (401)...');
  const unauth = await req('/api/v1/admin/overview');
  assert.equal(unauth.status, 401);

  console.log('4. Admin bootstrap + login + CSRF protection...');
  const boot = await req('/api/v1/admin/auth/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bootstrap_secret: 'local-dev-bootstrap-secret',
      username: 'admin',
      email: 'admin@cikgujayresources.my',
      password: 'TestPassword123!'
    })
  });
  assert.ok([200, 201, 403, 409].includes(boot.status), `Unexpected bootstrap: ${boot.status} ${boot.text}`);

  const login = await req('/api/v1/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@cikgujayresources.my',
      password: 'TestPassword123!'
    })
  });
  assert.equal(login.status, 200, `Login failed: ${login.text}`);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const csrf = login.json.csrf_token;
  const authHeaders = { Cookie: cookie, 'X-CSRF-Token': csrf };

  const noCsrf = await req('/api/v1/admin/releases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ product_id: 'stim', version: '2.0.0', title: 'Test' })
  });
  assert.equal(noCsrf.status, 403);

  const suffix = Date.now() % 100000;
  const stimV1 = `2.0.${suffix}`;
  const stimV2 = `2.1.${suffix}`;
  const helperV1 = `1.3.${suffix}`;

  async function createRelease(productId, version, title, os = 'windows', arch = 'x64') {
    const r = await req('/api/v1/admin/releases', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_id: productId,
        version,
        title,
        channel: 'stable',
        os,
        arch,
        classification: 'minor',
        summary_ms: `Ringkasan BM ${productId} ${version}`,
        summary_en: `English summary ${productId} ${version}`,
        new_features: [`Ciri ${productId} ${version}`],
        new_features_en: [`Feature ${productId} ${version}`]
      })
    });
    assert.equal(r.status, 201, `Create ${productId} ${version} failed: ${r.text}`);
    return r.json.id;
  }

  async function uploadPkg(releaseId, productId, os, arch, filename, contentStr) {
    const payload = Buffer.from(contentStr);
    const expectedSha = crypto.createHash('sha256').update(payload).digest('hex');
    const fd = new FormData();
    fd.append('product_id', productId);
    fd.append('os', os);
    fd.append('arch', arch);
    fd.append('package_label', `${os.toUpperCase()} ${arch}`);
    fd.append('file', new Blob([payload], { type: 'application/octet-stream' }), filename);
    const u = await req(`/api/v1/admin/releases/${releaseId}/artefacts`, {
      method: 'POST',
      headers: authHeaders,
      body: fd
    });
    assert.equal(u.status, 201, `Upload ${filename} failed: ${u.text}`);
    assert.equal(u.json.artefact.sha256, expectedSha);
    return { artefactId: u.json.artefact.id, expectedSha };
  }

  console.log(`5. Multi-product releases: STiM ${stimV1} (Win x64 + macOS arm64) & STiM Helper ${helperV1}...`);
  const stimRel1 = await createRelease('stim', stimV1, 'STiM Multi-Platform Test', 'windows', 'x64');
  const stimWinArt = await uploadPkg(stimRel1, 'stim', 'windows', 'x64', `STiM-Setup-${stimV1}.exe`, `STIM-WIN-${stimV1}`);
  const stimMacArt = await uploadPkg(stimRel1, 'stim', 'macos', 'arm64', `STiM-${stimV1}-arm64.dmg`, `STIM-MAC-${stimV1}`);
  const pubStim1 = await req(`/api/v1/admin/releases/${stimRel1}/status`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'publish', product_id: 'stim' })
  });
  assert.equal(pubStim1.status, 200);

  const helperRel1 = await createRelease('stim-helper', helperV1, 'STiM Helper Test', 'windows', 'x64');
  const helperWinArt = await uploadPkg(helperRel1, 'stim-helper', 'windows', 'x64', `STiM-Helper-${helperV1}.exe`, `HELPER-WIN-${helperV1}`);
  const pubHelper1 = await req(`/api/v1/admin/releases/${helperRel1}/status`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'publish', product_id: 'stim-helper' })
  });
  assert.equal(pubHelper1.status, 200);

  console.log('6. Product deletion blocked when releases exist (409)...');
  const delStim = await req('/api/v1/admin/products/stim', { method: 'DELETE', headers: authHeaders });
  assert.equal(delStim.status, 409);

  console.log('7. Cross-product ownership violation blocked (403 PRODUCT_MISMATCH)...');
  const crossPatch = await req(`/api/v1/admin/releases/${stimRel1}`, {
    method: 'PATCH',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ product_id: 'stim-helper', title: 'Hijacked' })
  });
  assert.equal(crossPatch.status, 403);

  console.log('8. Strict product isolation on /check (STiM macOS vs STiM Helper Windows)...');
  const checkStimMac = await req('/api/v1/updates/stim/check?version=2.0.0&platform=macos&arch=arm64&channel=stable');
  assert.equal(checkStimMac.status, 200);
  assert.equal(checkStimMac.json.product, 'stim');
  assert.equal(checkStimMac.json.latest_version, stimV1);
  assert.equal(checkStimMac.json.platform, 'macos');
  assert.equal(checkStimMac.json.architecture, 'arm64');
  assert.equal(checkStimMac.json.sha256, stimMacArt.expectedSha);
  assert.equal(checkStimMac.json.download_policy, 'licensed');
  assert.equal(checkStimMac.json.download_url, null, 'Restricted licensed product must not expose direct unauthenticated download_url');

  const checkHelperWin = await req('/api/v1/updates/stim-helper/check?version=1.0.0&platform=windows&arch=x64&channel=stable');
  assert.equal(checkHelperWin.status, 200);
  assert.equal(checkHelperWin.json.product, 'stim-helper');
  assert.equal(checkHelperWin.json.latest_version, helperV1);
  assert.equal(checkHelperWin.json.download_policy, 'public');
  assert.ok(checkHelperWin.json.download_url, 'Public STiM Helper must expose download_url');

  console.log('9. Licensed download access policy enforcement (STiM 403 without token -> 200 with token -> 403 after revoke)...');
  const blockedStimDl = await req(`/api/v1/downloads/stim/${stimRel1}?artefact_id=${stimMacArt.artefactId}`);
  assert.equal(blockedStimDl.status, 403, `Expected 403 for unauthenticated STiM download, got ${blockedStimDl.status}`);
  assert.equal(blockedStimDl.json?.error, 'LICENSE_REQUIRED');

  const pubHelperDl = await fetch(`${BASE}/api/v1/downloads/stim-helper/${helperRel1}`);
  assert.equal(pubHelperDl.status, 200);
  const helperBuf = Buffer.from(await pubHelperDl.arrayBuffer());
  assert.equal(crypto.createHash('sha256').update(helperBuf).digest('hex'), helperWinArt.expectedSha);

  const tokenCreate = await req('/api/v1/admin/products/stim/tokens', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ label: 'SK Test Licensed School', max_uses: 5 })
  });
  assert.equal(tokenCreate.status, 201);
  const rawToken = tokenCreate.json.token;
  const tokenId = tokenCreate.json.id;

  const verifyBad = await req('/api/v1/updates/stim/verify-access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'INVALID-TOKEN-123' })
  });
  assert.equal(verifyBad.status, 403);

  const verifyOk = await req('/api/v1/updates/stim/verify-access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: rawToken })
  });
  assert.equal(verifyOk.status, 200);
  assert.equal(verifyOk.json.authorized, true);

  const authStimDl = await fetch(`${BASE}/api/v1/downloads/stim/${stimRel1}?artefact_id=${stimMacArt.artefactId}&token=${encodeURIComponent(rawToken)}`);
  assert.equal(authStimDl.status, 200);
  const stimMacBuf = Buffer.from(await authStimDl.arrayBuffer());
  assert.equal(crypto.createHash('sha256').update(stimMacBuf).digest('hex'), stimMacArt.expectedSha);

  const revokeRes = await req(`/api/v1/admin/products/stim/tokens/${tokenId}`, {
    method: 'DELETE',
    headers: authHeaders
  });
  assert.equal(revokeRes.status, 200);

  const afterRevokeDl = await req(`/api/v1/downloads/stim/${stimRel1}?artefact_id=${stimMacArt.artefactId}&token=${encodeURIComponent(rawToken)}`);
  assert.equal(afterRevokeDl.status, 403);

  console.log('10. Independent product analytics & overview verification...');
  const anStim = await req('/api/v1/admin/analytics?days=30&product_id=stim', { headers: { Cookie: cookie } });
  assert.equal(anStim.status, 200);
  assert.ok(anStim.json.initiated_downloads >= 1, 'Expected STiM downloads >= 1');

  const anHelper = await req('/api/v1/admin/analytics?days=30&product_id=stim-helper', { headers: { Cookie: cookie } });
  assert.equal(anHelper.status, 200);
  assert.ok(anHelper.json.initiated_downloads >= 1, 'Expected STiM Helper downloads >= 1');

  const overview = await req('/api/v1/admin/overview', { headers: { Cookie: cookie } });
  assert.equal(overview.status, 200);
  assert.ok(overview.json.products_summary.some((p) => p.id === 'stim'));
  assert.ok(overview.json.products_summary.some((p) => p.id === 'stim-helper'));

  console.log(`11. Independent STiM rollback (${stimV2} -> ${stimV1}) does NOT affect STiM Helper (${helperV1})...`);
  const stimRel2 = await createRelease('stim', stimV2, 'STiM Faulty Update', 'windows', 'x64');
  await uploadPkg(stimRel2, 'stim', 'windows', 'x64', `STiM-Setup-${stimV2}.exe`, `STIM-WIN-${stimV2}`);
  const pubStim2 = await req(`/api/v1/admin/releases/${stimRel2}/status`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'publish', product_id: 'stim' })
  });
  assert.equal(pubStim2.status, 200);

  const rbRes = await req(`/api/v1/admin/releases/${stimRel2}/rollback`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      product_id: 'stim',
      reason: 'Automated multi-product rollback isolation test',
      restore_release_id: stimRel1
    })
  });
  assert.equal(rbRes.status, 200, `Rollback failed: ${rbRes.text}`);
  assert.equal(rbRes.json.withdrawn_version, stimV2);
  assert.equal(rbRes.json.restored_version, stimV1);

  const stimLatestAfter = await req('/api/v1/updates/stim/latest?platform=windows&arch=x64&channel=stable');
  assert.equal(stimLatestAfter.json.release.version, stimV1);

  const helperLatestAfter = await req('/api/v1/updates/stim-helper/latest?platform=windows&arch=x64&channel=stable');
  assert.equal(helperLatestAfter.json.release.version, helperV1, 'STiM rollback must NOT alter STiM Helper latest release');

  console.log('ALL_MULTI_PRODUCT_API_TESTS_PASSED');
}

run().catch((err) => {
  console.error('TEST_FAILED:', err);
  process.exit(1);
});
