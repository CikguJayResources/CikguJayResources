# CikguJayResources Software Update Centre — Deployment & Operations Guide (Phase 1)

## 1. Architecture Overview
- **Frontend (Static):** GitHub Pages (`cikgujayresources.my`)
  - Public download & changelog page: `/stim-helper/`
  - Admin dashboard: `/admin/updates/`
  - API base resolver: `/js/update-centre-config.js` (auto-routes to `http://127.0.0.1:8787` locally and `https://updates-api.cikgujayresources.my` in production).
- **Backend API:** Cloudflare Workers + Hono (`worker/src/index.ts`).
- **Database:** Cloudflare D1 (`cjr-update-centre`, schema in `worker/migrations/0001_initial_schema.sql`).
- **Object Storage:** Cloudflare R2 (`cjr-software-releases`) with immutable versioned keys:
  `/{product_id}/releases/{version}/{os}/{arch}/{channel}/{filename}`

---

## 2. Initial Cloudflare Setup & Database Migration

1. **Authenticate Wrangler:**
   ```bash
   cd worker
   npx wrangler login
   ```
2. **Create D1 Database & R2 Bucket:**
   ```bash
   npx wrangler d1 create cjr-update-centre
   npx wrangler r2 bucket create cjr-software-releases
   ```
   Copy the returned `database_id` into `worker/wrangler.toml` under `[[d1_databases]]`.
3. **Apply D1 Migrations (Production):**
   ```bash
   npx wrangler d1 migrations apply cjr-update-centre --remote
   ```
4. **Configure Secrets (Server-Side Only):**
   ```bash
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put ADMIN_BOOTSTRAP_SECRET
   ```
   - `SESSION_SECRET`: Random 32+ byte hex string for HMAC-SHA256 session signing.
   - `ADMIN_BOOTSTRAP_SECRET`: One-time secret used to register the first administrator account.
5. **Deploy Worker:**
   ```bash
   npx wrangler deploy
   ```
   Bind custom domain `updates-api.cikgujayresources.my` to the Worker in Cloudflare Dashboard -> Workers & Pages -> Triggers -> Custom Domains.

---

## 3. First Administrator Account Setup

1. Send a one-time `POST` request to `https://updates-api.cikgujayresources.my/api/v1/admin/auth/bootstrap`:
   ```json
   {
     "bootstrap_secret": "<YOUR_ADMIN_BOOTSTRAP_SECRET>",
     "username": "admin",
     "email": "admin@cikgujayresources.my",
     "password": "<STRONG_PASSWORD_MIN_10_CHARS>"
   }
   ```
2. Once the first admin is created, `/api/v1/admin/auth/bootstrap` is automatically disabled (`403 ALREADY_INITIALIZED`).
3. Log in at `https://cikgujayresources.my/admin/updates/`.

---

## 4. Administrator Release Workflow (`Build -> Upload -> Publish`)

No website source code changes are needed for future software releases:
1. Build the new STiM Helper release package locally.
2. Log in to `https://cikgujayresources.my/admin/updates/`.
3. Open **Create Release**, select **STiM Helper**, enter the SemVer version (e.g. `1.2.0`), channel (`stable` / `beta` / `internal`), OS (`windows`), architecture (`x64`), and changelog items (BM/EN).
4. Save Draft, then upload the installer/package (`.exe`, `.msi`, `.zip`, `.msix`, `.appx`, `.dmg`, `.pkg`, `.AppImage`, `.deb`, `.tar.gz`, `.json`, `.yml`, `.yaml`, `.sig`, `.asc`). The Worker computes and stores the **SHA-256** checksum and file size automatically.
5. Preview the release and click **Publish Release** (requires confirmation).

---

## 5. Server-Side Rollback & Withdrawal

If a published release has critical issues:
1. Open **Release Management** in `/admin/updates/`.
2. Click **Rollback** on the problematic release.
3. Review the affected product, current recommended version, previous known-good version, and enter a rollback reason.
4. Confirm. The Worker atomically withdraws the problematic release, restores the previous known-good release as the recommended version, and records the action in **Activity Logs**.
   *(Note: Website-side rollback controls which version is distributed/recommended; in-app downgrade/recovery is scoped to Phase 2.)*

---

## 6. Update API Contract (Phase 2 Integration)

Base URL: `https://updates-api.cikgujayresources.my`

- `GET /api/v1/updates/{product}/check?version={ver}&platform={os}&arch={arch}&channel={channel}`
  Returns `{ product, current_version, latest_version, update_available, release_channel, platform, architecture, release_title, download_url, file_size, sha256, signature, release_date, mandatory, changelog }`.
- `GET /api/v1/updates/{product}/latest?platform={os}&arch={arch}&channel={channel}`
- `GET /api/v1/updates/{product}/releases`
- `GET /api/v1/updates/{product}/releases/{version}`
- `GET /api/v1/downloads/{product}/{releaseId}` — Streams the package from R2 and logs an anonymous `download_events` record.

---

## 7. Backup, Recovery & Cloudflare Free-Tier Limits

- **Database Backups:** Export D1 periodically via `npx wrangler d1 export cjr-update-centre --remote --output=backup.sql`.
- **Object Storage:** R2 objects are stored under immutable versioned keys; never delete artefacts referenced by published releases (enforced by API).
- **Cloudflare Free Tier (Estimated Cost: \$0/month for typical school/SME traffic):**
  - Workers: 100,000 requests/day.
  - D1: 5 GB storage, 5M row reads/day, 100k row writes/day.
  - R2: 10 GB storage/month, 1M Class A ops, 10M Class B ops, **\$0 egress fees**.
