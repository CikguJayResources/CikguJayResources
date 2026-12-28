# CikguJayResources Software Update Centre — Multi-Product Deployment & Operations Guide

## 1. Architecture Overview
- **Frontend (Static):** GitHub Pages (`cikgujayresources.my`)
  - Shared Global Header, Navigation (`Utama · STiM · STiM Helper · Tentang · FAQ · Hubungi`), BM/EN Switcher, `Lesen Sekolah` CTA & 4-Column Footer: `/js/site-chrome.js`
  - Centralised Public Update Centre Hub: `/updates/`
  - STiM Product & Official Updates Section: `/pages/products.html#kemas-kini-stim`
  - STiM Helper Public Download Page: `/stim-helper/`
  - Multi-Product Admin Dashboard: `/admin/updates/`
  - API Base Resolver: `/js/update-centre-config.js` (auto-routes to `http://127.0.0.1:8787` locally and `https://cjr-update-centre.ahmedbaihaki01-de5.workers.dev` in production).
- **Backend API:** Cloudflare Workers + Hono (`worker/src/index.ts`).
- **Database:** Cloudflare D1 (`cjr-update-centre`):
  - `worker/migrations/0001_initial_schema.sql` (Core 10 tables + `stim-helper` seed)
  - `worker/migrations/0002_multi_product_upgrade.sql` (STiM registration, platform-specific multi-artefact columns, bilingual changelogs, per-product download access policies & `download_access_tokens`).
  - `worker/migrations/0006_multipart_uploads.sql` (Chunked Cloudflare R2 multipart upload sessions supporting large 50–500 MB installers within the 128 MB Cloudflare Workers RAM ceiling).
- **Object Storage:** Cloudflare R2 (`cjr-software-releases`) with immutable product-isolated paths and chunked 8 MB multipart streaming + server-side `crypto.DigestStream('SHA-256')` integrity verification:
  - `{product_id}/releases/{version}/{os}/{arch}/{channel}/{filename}`
  - Example: `stim/releases/2.0.1/windows/x64/stable/STiM-Setup-2.0.1.exe`
  - Example: `stim/releases/2.0.1/macos/arm64/stable/STiM-2.0.1-arm64.dmg`
  - Example: `stim-helper/releases/2.8.0/windows/x64/stable/STiMHelper_Setup_v2.8.0.exe`
  - Live R2 connectivity & D1-vs-R2 reconciliation are built directly into **Admin → Storage Management** (`GET /api/v1/admin/storage` & `POST /api/v1/admin/storage/test`).
  - Public portal aliases: `/updates/` (canonical hub), `/downloads/` (redirects to `/updates/`), `/stim-helper/` (STiM Helper downloads), and `/pages/products.html#kemas-kini-stim` (STiM downloads).

---

## 2. Applying Database Migrations & Deploying Worker

```bash
cd worker
# 1. Apply migrations safely to remote production D1 (non-destructive)
npx wrangler d1 migrations apply cjr-update-centre --remote

# 2. Deploy updated Worker
npx wrangler deploy
```

*(Secrets `SESSION_SECRET` and `ADMIN_BOOTSTRAP_SECRET` remain preserved in Cloudflare Worker secrets; never commit `worker/.dev.vars`.)*

---

## 3. Registered Products & Download Access Policies

| Product ID | Name | Default Policy | Public Page |
|---|---|---|---|
| `stim` | STiM — School Timetable Manager | `licensed` (verified license download token or admin session required; configurable in Admin -> Software Products) | `/pages/products.html#kemas-kini-stim` |
| `stim-helper` | STiM Helper | `public` | `/stim-helper/` |

Administrators can register future CikguJayResources products directly in `/admin/updates/` -> **Software Products** without editing website source code.

---

## 4. Multi-Product Update API Contract (Phase 2 Integration)

Base URL: `https://cjr-update-centre.ahmedbaihaki01-de5.workers.dev`

### Product Directory
- `GET /api/v1/products` — Active products with current stable version, release date, and actually available published platforms.
- `GET /api/v1/products/{productId}` — Detailed product metadata.

### STiM Endpoints
- `GET /api/v1/updates/stim/latest?platform={windows|macos}&arch={x64|arm64|universal}&channel={stable|beta}`
- `GET /api/v1/updates/stim/releases`
- `GET /api/v1/updates/stim/releases/{version}`
- `GET /api/v1/updates/stim/check?version={ver}&platform={os}&arch={arch}&channel={channel}`
- `POST /api/v1/updates/stim/verify-access` — Body `{ "token": "CJR-STIM-..." }`
- `GET /api/v1/downloads/stim/{releaseId}?artefact_id={id}&token={token}` (or `X-License-Token` header)

### STiM Helper Endpoints (Backward Compatible)
- `GET /api/v1/updates/stim-helper/latest?platform={windows|macos}&arch={x64|arm64|universal}&channel={stable|beta}`
- `GET /api/v1/updates/stim-helper/releases`
- `GET /api/v1/updates/stim-helper/releases/{version}`
- `GET /api/v1/updates/stim-helper/check?version={ver}&platform={os}&arch={arch}&channel={channel}`
- `GET /api/v1/downloads/stim-helper/{releaseId}` (supports optional `?artefact_id=...`)

---

## 5. Administrator Workflow (`Build -> Upload -> Publish`)
1. Log in at `https://cikgujayresources.my/admin/updates/`.
2. Open **Create Release** and choose **STiM — School Timetable Manager** or **STiM Helper**.
3. The form dynamically loads supported OS, CPU architectures, channels, allowed package extensions, and access policy.
4. Enter SemVer version, bilingual BM/EN changelog notes, and attach one or more platform-specific installers (e.g. Windows `x64` `.exe` + macOS `x64`/`arm64` `.dmg`).
5. Preview, Save Draft, or Upload & Publish (with confirmation).
6. For licensed products (`stim`), generate school download tokens under **Software Products -> Token Akses** (or switch the product policy to `public` if installers are made publicly downloadable while desktop activation stays license-protected).
7. If a release has critical issues, use **Release Management -> Rollback** — strictly isolated to that product, OS, architecture, and channel.
