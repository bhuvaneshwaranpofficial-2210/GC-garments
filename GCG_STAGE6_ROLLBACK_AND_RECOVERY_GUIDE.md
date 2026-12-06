# GIRIRAJ CITY GARMENTS — STAGE 6 ROLLBACK & RECOVERY GUIDE

**Repository:** `E:\Garments`  
**Preserved Stage 5 Release Tag:** `v5.0.0-rc1-20261206`  
**Stage 6 Migration:** `prisma/migrations/20261207000003_stage6_ecommerce_automation_seo/migration.sql`  

---

## 1. Application Code Rollback (Git)

Stage 5 remains frozen at tag `v5.0.0-rc1-20261206`. If a production regression occurs after deploying the Stage 6 release candidate:

1. Check out the frozen Stage 5 tag or previous known-good release commit on the deployment host:
   ```bash
   git fetch --tags
   git checkout v5.0.0-rc1-20261206
   ```
2. Rebuild Prisma client and Vite assets cleanly:
   ```bash
   npm ci
   npm run build
   ```
3. Restart the Node/Express application server (`npm start`) and verify `GET /api/health`.

---

## 2. Database Schema Compatibility During Code Rollback

- Stage 6 migration `20261207000003_stage6_ecommerce_automation_seo` is **100% additive**:
  - Added nullable columns (`products.slug`, `commerce_orders.attribution_*`, `landing_page`).
  - Created 3 standalone tables (`commerce_carts`, `newsletter_subscribers`, `post_delivery_review_invites`).
- Zero existing columns were renamed, dropped, or altered destructively.
- Because Stage 5 code ignores the new nullable columns and standalone tables, rolling application binaries back to `v5.0.0-rc1-20261206` **does not require destructive database down-migrations** and preserves all live customer, order, and payment records.

---

## 3. Backup Integrity & Encrypted Snapshot Recovery (`server/services/backupService.ts`)

1. Daily backups run under an atomic DB lock (`DAILY_BACKUP_LOCK_${dateIso}` in `site_content`) via `startSprint3Scheduler()` to avoid duplicate runs during restart windows.
2. When `BACKUP_ENCRYPTION_KEY` is configured, snapshots are saved to `.private_backups/<backupId>/database-snapshot.json.enc` using AES-256-GCM with per-backup 12-byte IV, auth tag, and SHA-256 checksums recorded in `manifest.json`.
3. Before restoring from an encrypted backup:
   - Confirm `BACKUP_ENCRYPTION_KEY` in environment matches the key used to encrypt the snapshot.
   - Verify checksum & decryption integrity via `verifyBackupIntegrity(backupId)`.
   - Never restore test/staging dumps into production `u728224207_City_garments`.

---

## 4. Emergency Feature Kill-Switches (Environment Variables)

Without redeploying binaries, administrators can immediately disable outbound messaging or adjust scheduling in `.env` and restart the server:
- `WHATSAPP_AUTOMATION_ENABLED=false` — halts live WhatsApp dispatches immediately.
- `WHATSAPP_DRY_RUN=true` — forces mock/dry-run logging without provider network calls.
