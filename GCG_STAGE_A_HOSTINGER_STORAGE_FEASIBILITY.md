# GIRIRAJ CITY GARMENTS — STAGE A: HOSTINGER STORAGE & MARIADB FEASIBILITY REPORT

**Audit Date:** 2026-12-02  
**Audit Method:** Read-only Hostinger API inspection (`u728224207` / `girirajcitygarments.com`), live deployment log & `.htaccess` analysis, and official Hostinger Node.js Web App documentation  
**Strict Compliance:** Read-only audit. Zero files, hosting settings, or environment variables were modified.

---

## 1. Verified Hostinger Environment Telemetry

Live read-only inspection via Hostinger API established these **verified facts**:

| Property | Verified Value | Source |
|---|---|---|
| Account Username | `u728224207` | `hosting_websites_list` |
| Hosting Order ID & Plan | Order `1010470123` — Plan `hostinger_unlimited_v6` (Unlimited Web Hosting, CloudLinux / LiteSpeed Passenger) | `hosting_orders_list` / `billing_subscriptions_list` |
| Domain & App Type | `girirajcitygarments.com`, `website_type: "nodejs"`, `vhost_type: "main"` | `hosting_websites_list` |
| Runtime & Entrypoint | Node.js `v22` (`/opt/alt/alt-nodejs22/root/bin/node`), `server.js` (`app_type: "express"`) | Live `.htaccess` + `hosting_get-deployment` |
| Passenger Root (Deployment-Managed) | `/home/u728224207/domains/girirajcitygarments.com/hbuilds/current/nodejs` | Live `.htaccess` |
| Public Document Root | `/home/u728224207/domains/girirajcitygarments.com/public_html` (contains **only** `.htaccess`) | `hosting_websites_list` + `hosting_files_list-website-and-directories` |
| Deployment Source | GitHub auto-deploy (`bhuvaneshwaranpofficial-2210/GC-garments`, branch `main`) | `hosting_get-deployment` |
| Live Publish Sequence | `Cloning` -> `npm install` -> `npm run build` -> `Copying build output to version {uuid}` -> `Switching "current" to the new version` -> **`Syncing public_html`** -> `Restarting Node.js server` | Live build log (`01a2365b-...`) |
| Process Idle Spin-Down | **`lsnode: no request in 300 seconds, exit.`** (Confirmed every ~5 minutes of idle traffic) | Live `hosting_nodejs_runtime-logs` |
| Provisioned MariaDB/MySQL Database | `u728224207_City_garments` on `srv1189.hstgr.io:3306` (`max_size_mb: 3072` = **3 GB**), full SQL DDL/DML privileges | `hosting_databases_list` (user-provisioned during Stage A discovery) |
| CDN / Cache Status | Hostinger CDN (`hcdn`) enabled (`cdn.is_enabled: true`); LiteSpeed server cache disabled (`cache.is_enabled: false`) | `hosting_websites_get-settings` |
| SFTP / Account Access | Hostinger SFTP endpoint `195.35.44.131:65002` (user `u728224207`) confirmed for direct host file access outside `public_html` | Hostinger Web Hosting SFTP details |

---

## 2. CRITICAL FINDING: Managed Paths (`hbuilds/current` and `public_html`) Are Unsafe for Permanent Uploads

1. **`hbuilds/current` is ephemeral across deployments & rollbacks:**
   Live deployment logs verify each build creates `/home/u728224207/domains/girirajcitygarments.com/hbuilds/versions/{uuid}/nodejs` and atomically repoints the `hbuilds/current` symlink. Any upload written relative to `process.cwd()` or `hbuilds/current/` stays stranded in the old version directory on the next Git push and is destroyed when old build versions are pruned or rolled back.
2. **`public_html` is actively synchronized during deployment publish:**
   Live deployment logs explicitly execute **`Syncing public_html`**, and live directory listing confirms `public_html` contains **only `.htaccess`** (zero uploaded media or build assets reside safely there). Therefore, **neither `hbuilds/current` nor `public_html` may ever be used for uploaded files**, and `public_html` must never hold private customer reference images regardless (to prevent static Apache/LiteSpeed bypass of ERP auth).

---

## 3. Ten-Point Feasibility Evaluation for a Sibling Persistent Root

Candidate persistent directory **outside** both deployment-managed trees:
- Primary candidate: `/home/u728224207/domains/girirajcitygarments.com/private_media`
- Secondary candidate (account home): `/home/u728224207/gcg_private_media`

| # | Evaluation Criterion | Status | Verified Facts vs. Requires Stage B Pre-Flight Test |
|---|---|---|---|
| 1 | **Available account storage paths** | **PARTIALLY VERIFIED** | Verified domain root `/home/u728224207/domains/girirajcitygarments.com/` sits above both `hbuilds/` and `public_html/`. Exact directory existence outside `public_html` cannot be read via `hosting_files_list-website-and-directories` (API enforces `public_html` scope and rejects `..` with HTTP 422). |
| 2 | **Directory ownership** | **ASSUMED (`u728224207`) / MUST VERIFY** | Node process (`lsnode`) runs under account `u728224207` (verified by `.htaccess` path `/home/u728224207/...`). UID/GID ownership (`stat`) of `/home/u728224207/domains/girirajcitygarments.com/` must be verified at runtime. |
| 3 | **Node.js process permissions** | **MUST VERIFY** | CloudLinux CageFS / Passenger may confine Node.js writes or permit writes inside `/home/u728224207/`. Requires an empirical `fs.mkdirSync` + `fs.writeFileSync` + `fs.readFileSync` test on `private_media`. |
| 4 | **Read/Write permissions** | **MUST VERIFY** | Must verify Node.js can create nested `0750` directories and `0640` binary files outside `hbuilds/current` and `public_html`. |
| 5 | **Persistence across app restart** | **CRITICAL — MUST VERIFY** | Live logs prove Hostinger stops `lsnode` every **300 seconds of inactivity** (`lsnode: no request in 300 seconds, exit.`). Official Hostinger Node.js Web App docs warn local runtime storage on shared/cloud Node.js Web Apps can be ephemeral across container recycles/restarts if the runtime mounts an isolated container overlay rather than persistent home storage. |
| 6 | **Persistence across GitHub deployment** | **CRITICAL — MUST VERIFY** | Must verify a full Git push auto-deploy does NOT prune sibling directories under `/home/u728224207/domains/girirajcitygarments.com/` or `/home/u728224207/`. |
| 7 | **Persistence across deployment rollback** | **MUST VERIFY** | Triggering rollback / redeploy to previous `hbuilds/versions/{uuid}` must leave `private_media` 100% intact. |
| 8 | **File Manager accessibility** | **VERIFIED LIMITATION** | Hostinger API file-browser endpoint `hosting_files_list-website-and-directories` locks to `public_html` (`..` returns HTTP 422). hPanel File Manager GUI or SSH (if enabled on `hostinger_unlimited_v6`) must be checked to confirm operational inspection/download capability. |
| 9 | **Backup compatibility** | **ASSUMED / MUST VERIFY** | Hostinger Web Hosting account backups normally snapshot `/home/u728224207/` + MariaDB databases, whereas `tmp`/container overlays are excluded. Confirm `private_media` is included in hPanel Daily/Weekly File Backups. |
| 10 | **Total storage quota & MariaDB quota** | **VERIFIED QUOTA GAP** | MariaDB quota is verified at **3,072 MB (3 GB)** (`hosting_databases_list`). Web hosting NVMe disk/inode exact allocation for `hostinger_unlimited_v6` was not exposed by the read-only API and must be checked in hPanel -> Resource Usage / `df -h` / `quota`. Current media is 12.18 MiB (68 files), projected to grow with daily tailoring reference photos. |

---

## 4. Mandatory Empirical Validation Procedure (Before Stage B Image Migration)

Do **not** assume `/home/u728224207/domains/girirajcitygarments.com/private_media` is persistent merely because `fs.writeFile` succeeds once. Before migrating any image out of MongoDB, execute this exact 7-step canary validation protocol on Hostinger (after user approval):

1. **Path & Ownership Probe:** Have a temporary admin-authenticated diagnostic endpoint resolve `process.env.MEDIA_STORAGE_ROOT` (e.g., `/home/u728224207/domains/girirajcitygarments.com/private_media`), check `!root.includes('hbuilds') && !root.includes('public_html')`, inspect `os.userInfo()`, `fs.statfsSync`, and write a non-PII PNG canary (`__persistence_canary__.png`, known SHA-256).
2. **Process Spin-Down Survival Test:** Wait >6 minutes so `lsnode` triggers its verified 300s idle exit (`lsnode: no request in 300 seconds, exit.`), hit the canary read endpoint on cold wake-up, and confirm identical file size and SHA-256.
3. **Explicit App Restart Test:** Trigger `hosting_nodejs_restart-application`, then verify canary SHA-256.
4. **GitHub Auto-Deployment Survival Test:** Push a benign commit, wait for Hostinger GitHub build + `"Switching current to the new version"` + `"Syncing public_html"`, and verify canary SHA-256 remains untouched.
5. **Rollback Survival Test:** Switch/redeploy a prior commit/version and verify canary SHA-256 remains untouched.
6. **File Manager & Backup Verification:** Confirm via hPanel File Manager & Backups that `/home/u728224207/domains/girirajcitygarments.com/private_media` (or `/home/u728224207/gcg_private_media`) is visible to the administrator and included in Hostinger snapshot backups.
7. **Concurrent Write & Permission Verification:** Verify uploaded files have `0640` permissions (no execute bit), directories `0750`, and atomic temp-file + `rename` writes succeed cleanly.

---

## 5. Clear Go / Fallback Recommendation (No External Cloud Storage)

Per project rules, **Cloudinary, AWS S3, and Firebase Storage are strictly excluded**.

### Outcome A — If the 7-Step Canary Validation Passes 100%
- Configure `MEDIA_STORAGE_ROOT=/home/u728224207/domains/girirajcitygarments.com/private_media` (or `/home/u728224207/gcg_private_media`) in Hostinger environment variables, outside `hbuilds` and `public_html`.
- Store binaries exclusively there with metadata, SHA-256 checksums, and relative keys in MariaDB (`u728224207_City_garments`), served strictly via authenticated/category-checked Express routes (`/api/media/:fileId`).

### Outcome B — If the Shared/Cloud Web App Runtime Fails Any Persistence Test (Stops, Deploys, or Rollbacks Wipe or Isolate the Path)
Because **Hostinger's managed Web App platform itself documents local runtime filesystem storage as non-guaranteed across recycles/scale events**, and `hostinger_unlimited_v6` stops the Node process every 300s idle:
- **DO NOT silently fall back to `hbuilds/current` or `public_html`.**
- **Primary Recommended Alternative:** Upgrade backend hosting to a **Hostinger KVM VPS** (Ubuntu/CloudLinux with CloudPanel/PM2 + persistent NVMe volume `/var/lib/gcg-private-media/` + local or Hostinger MariaDB). This eliminates the 300s idle spin-down (fixing slow cold starts and enabling true background jobs), provides 100% guaranteed persistent local NVMe storage across Git deploys and rollbacks, preserves all media under Hostinger ownership with zero external cloud vendors, and supports full disk backups.
- **Interim Short-Term Alternative (Only While Preparing VPS, Within Quota):** Keep image binaries in a **dedicated Hostinger MariaDB `media_blobs` table** (`LONGBLOB` separated from `media_assets` metadata), strictly monitoring the verified **3,072 MB** database ceiling (currently 12.18 MiB = 0.4% of quota), until Hostinger persistent filesystem / VPS is validated. *(Note: moving to Hostinger VPS persistent filesystem remains the target design once verified.)*
