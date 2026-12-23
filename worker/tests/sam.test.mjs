import assert from 'node:assert/strict';

const BASE = 'http://127.0.0.1:8787';

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, headers: res.headers, json, text };
}

async function run() {
  console.log('1. Public /api/v1/sam/billboard returns 27 seeded schools & zero PII...');
  const bb = await req('/api/v1/sam/billboard');
  assert.equal(bb.status, 200);
  assert.equal(bb.json.total_published, 27, `Expected 27 seeded schools, got ${bb.json.total_published}`);
  assert.equal(bb.json.settings.section_title_ms, 'SAM');
  assert.ok(!bb.text.includes('Jay') && !bb.text.includes('Syahirah') && !bb.text.includes('Ramzi'), 'PII leaked in public billboard!');

  console.log('2. Public /api/v1/sam/schools supports search, state, district & category filters...');
  const dirSabah = await req('/api/v1/sam/schools?state=Sabah');
  assert.equal(dirSabah.status, 200);
  assert.ok(dirSabah.json.filtered_total >= 8, 'Expected >=8 Sabah schools');
  assert.ok(dirSabah.json.schools.every((s) => s.state === 'Sabah'));

  const dirSmk = await req('/api/v1/sam/schools?category=SMK');
  assert.equal(dirSmk.status, 200);
  assert.ok(dirSmk.json.schools.some((s) => s.full_name === 'SMK Sri Samarahan'));

  console.log('3. Verified school logo streams from R2 (200 image/png)...');
  const logoRes = await fetch(`${BASE}/api/v1/sam/logos/sam-01`);
  assert.equal(logoRes.status, 200, `Expected 200 for sam-01 logo, got ${logoRes.status}`);
  assert.ok((logoRes.headers.get('content-type') || '').includes('image/png'));

  console.log('4. Unauthorized admin SAM access blocked (401)...');
  assert.equal((await req('/api/v1/admin/sam/overview')).status, 401);

  console.log('5. Admin login & SAM overview counts (27 total, 24 verified logos, 3 unverified)...');
  await req('/api/v1/admin/auth/bootstrap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bootstrap_secret: 'local-dev-bootstrap-secret',
      username: 'admin',
      email: 'admin@cikgujayresources.my',
      password: 'TestPassword123!'
    })
  });
  const login = await req('/api/v1/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@cikgujayresources.my', password: 'TestPassword123!' })
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const csrf = login.json.csrf_token;
  const auth = { Cookie: cookie, 'X-CSRF-Token': csrf };

  const ov = await req('/api/v1/admin/sam/overview', { headers: { Cookie: cookie } });
  assert.equal(ov.status, 200);
  assert.equal(ov.json.total_schools, 27);
  assert.equal(ov.json.published_schools, 27);
  assert.equal(ov.json.unverified_logos, 3);
  assert.ok(ov.json.states_represented >= 10);

  console.log('6. Add school -> auto-appears publicly, duplicate blocked (409), hide -> disappears publicly...');
  const suffix = Date.now() % 100000;
  const testName = `SK Ujian Integrasi ${suffix}`;
  const created = await req('/api/v1/admin/sam/schools', {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: testName,
      school_code: `TST${suffix}`,
      category: 'SK',
      state: 'Perak',
      district: 'Ipoh',
      status: 'published',
      is_featured: true
    })
  });
  assert.equal(created.status, 201, `Create failed: ${created.text}`);
  const testId = created.json.school.id;

  // Duplicate prevention
  const dup = await req('/api/v1/admin/sam/schools', {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ full_name: testName, state: 'Perak' })
  });
  assert.equal(dup.status, 409);

  // Immediately visible publicly & counter increments to 28
  const bbAfterAdd = await req('/api/v1/sam/billboard');
  assert.equal(bbAfterAdd.json.total_published, 28);
  assert.ok(bbAfterAdd.json.schools.some((s) => s.id === testId));

  // Upload a valid 1x1 PNG logo & verify magic byte check rejects fake PNG
  const fakeFd = new FormData();
  fakeFd.append('file', new Blob([Buffer.from('not-a-real-png')], { type: 'image/png' }), 'fake.png');
  const fakeUp = await req(`/api/v1/admin/sam/schools/${testId}/logo`, { method: 'POST', headers: auth, body: fakeFd });
  assert.equal(fakeUp.status, 400);

  const validPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const realFd = new FormData();
  realFd.append('file', new Blob([validPng], { type: 'image/png' }), 'test-crest.png');
  const realUp = await req(`/api/v1/admin/sam/schools/${testId}/logo`, { method: 'POST', headers: auth, body: realFd });
  assert.equal(realUp.status, 200, `Real logo upload failed: ${realUp.text}`);
  assert.equal(realUp.json.logo_verified, true);

  // Hide school -> disappears from public billboard, directory, and logo endpoint (404 unauthenticated)
  const hideRes = await req(`/api/v1/admin/sam/schools/${testId}`, {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'hidden' })
  });
  assert.equal(hideRes.status, 200);
  const bbAfterHide = await req('/api/v1/sam/billboard');
  assert.equal(bbAfterHide.json.total_published, 27);
  assert.ok(!bbAfterHide.json.schools.some((s) => s.id === testId));
  assert.equal((await req(`/api/v1/sam/logos/${testId}`)).status, 404);

  console.log('7. Bulk import skips duplicates & CSV export works...');
  const imp = await req('/api/v1/admin/sam/schools/import', {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rows: [
        { full_name: 'SK Tampasuk 1', state: 'Sabah' }, // duplicate
        { full_name: `SMK Import Test ${suffix}`, state: 'Terengganu', district: 'Kuala Terengganu', category: 'SMK', status: 'hidden' }
      ]
    })
  });
  assert.equal(imp.status, 200);
  assert.equal(imp.json.inserted, 1);
  assert.equal(imp.json.skipped_duplicates, 1);

  const csvRes = await req('/api/v1/admin/sam/schools/export.csv', { headers: { Cookie: cookie } });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.text.includes('SK Tampasuk 1'));

  console.log('8. Billboard settings persist in D1...');
  const setPatch = await req('/api/v1/admin/sam/settings', {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ speed_seconds: 60, display_mode: 'logo_only', show_state: false })
  });
  assert.equal(setPatch.status, 200);
  const bbSettingsCheck = await req('/api/v1/sam/billboard');
  assert.equal(bbSettingsCheck.json.settings.speed_seconds, 60);
  assert.equal(bbSettingsCheck.json.settings.display_mode, 'logo_only');
  assert.equal(bbSettingsCheck.json.settings.show_state, false);

  // Restore clean defaults & clean up test schools
  await req('/api/v1/admin/sam/settings', {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ speed_seconds: 45, display_mode: 'logo_and_name', show_state: true, enabled: true, featured_only: false })
  });
  const allAdmin = await req('/api/v1/admin/sam/schools', { headers: { Cookie: cookie } });
  const testIds = allAdmin.json.schools.filter((s) => s.full_name.includes(String(suffix))).map((s) => s.id);
  if (testIds.length) {
    await req('/api/v1/admin/sam/schools/bulk', {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', ids: testIds })
    });
  }

  console.log('ALL_SAM_API_TESTS_PASSED');
}

run().catch((err) => {
  console.error('SAM_TEST_FAILED:', err);
  process.exit(1);
});
