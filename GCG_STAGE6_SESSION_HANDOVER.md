# GIRIRAJ CITY GARMENTS — STAGE 6 SESSION HANDOVER GUIDE

Use this handover guide to resume work safely in a fresh session without repeating completed Stage 6 work or risking production data.

---

## 1. Repository & Database Rules (READ FIRST)

1. **Workspace:** `E:\Garments`
2. **Active Feature Branch:** `feat/wati-whatsapp-automation`
3. **Preserved Stage 5 Release Tag (DO NOT MOVE/DELETE):** `v5.0.0-rc1-20261206` (`eef6f3e57930b63edb822a9b2aca1537360a7824` -> commit `7fbf5ff`)
4. **Never Mutate Production DB Directly:**
   - Production DB is `u728224207_City_garments`.
   - Always run migrations and tests strictly against the isolated test DB `u728224207_City_test` via `TEST_DATABASE_URL`.
   - Existing verified isolated Vitest wrapper: `node "C:\Users\bogan\.gemini\antigravity\brain\f5068cf7-6ae9-4244-afa2-f053eee2a5bb\scratch\run_vitest_isolated.mjs"` (or pass `DATABASE_URL=$TEST_DATABASE_URL NODE_ENV=test npx vitest run --no-file-parallelism`).
5. **Messaging Safety:** Keep `WHATSAPP_AUTOMATION_ENABLED=false` and `WHATSAPP_DRY_RUN=true` until **PWR-10** and **PWR-11** are explicitly completed and owner-approved.

---

## 2. What Is Already Completed & Verified (DO NOT REBUILD)

All of the following are implemented on branch `feat/wati-whatsapp-automation`, built cleanly (`npm run build`), type-checked (`npx tsc --noEmit`), and verified across **`43/43` Vitest files (`257/257` tests)** on `u728224207_City_test`:

- **Stage 5 Auth & Security Baseline:** Dual-domain JWT + HTTP-only refresh sessions (`auth_sessions`), payment integrity checks, backup snapshotting.
- **WhatsApp Suite (Phases 12–14 + Stage 6):** Meta Cloud API Direct (`v27.0`) primary provider, WATI v3 optional fallback adapter, Native `/erp/whatsapp-inbox`, `WhatsappConsent` / `STOP` handling, webhook HMAC verification, cost rate-card analytics, transient failure retry sweep (`runNotificationRetrySweep`), and 48h post-delivery review invite sweep (`runPostDeliveryReviewInviteSweep`).
- **E-Commerce & Tailoring Core Fixes:** Variant `priceAdjustment` & stock verification, `₹0` Custom Quote blocking, timing-safe Razorpay signature & raw-body webhook checks + CSP + retry settlement without duplicate stock deduction, unified `/api/public/track` (`ONL-*` + ERP), tailoring phone auth/IDOR guard & `isLongDress` fix, `CommerceCart` server persistence + abandoned-cart sweep, live footer newsletter subscribe/unsubscribe.
- **ERP Workflow Fixes:** Slash measurement preservation (`"5/13"`), conversion sheet codes (`01`–`23` + `SL1–SL5`), server `QC_GATE_REQUIRED` before `DELIVERED`, dispatch payment sync via `/api/payments`, `THIS_QUARTER` report filter, `CANCELLED` exclusion, HQ `DELIVERED` sync, daily backup DB lock, AES-256-GCM snapshot encryption (`BACKUP_ENCRYPTION_KEY`).
- **SEO & Grounded AI:** `6` `/policies/*` SSR routes + `/terms` `301` redirect, `CatalogProduct.slug` + dynamic sitemap, Hero LCP attributes, NL product search (`/api/public/search` & `/api/public/assistant/search`), grounded public assistant widget with mutation refusals (`/api/public/assistant/query`), staff inbox reply drafts (`autoSent: false`), copy drafts (`autoPublished: false`), and SQL executive analytics (`/api/erp/analytics/executive-summary`).

---

## 3. Exact Starting Sequence for the Next Session

1. Read [GCG_PROJECT_STATUS.md](file:///e:/Garments/GCG_PROJECT_STATUS.md), [GCG_STAGE6_PENDING_WORK_REGISTER.md](file:///e:/Garments/GCG_STAGE6_PENDING_WORK_REGISTER.md), and [GCG_STAGE6_OWNER_DECISIONS_REQUIRED.md](file:///e:/Garments/GCG_STAGE6_OWNER_DECISIONS_REQUIRED.md).
2. Check which owner inputs (`DEC-01`..`DEC-18`) have been supplied in the conversation before editing commercial values, policies, or `.env` files.
3. If deploying to Hostinger (`PWR-01`..`PWR-04`), follow [GCG_STAGE6_PRODUCTION_RELEASE_CHECKLIST.md](file:///e:/Garments/GCG_STAGE6_PRODUCTION_RELEASE_CHECKLIST.md) and keep [GCG_STAGE6_ROLLBACK_AND_RECOVERY_GUIDE.md](file:///e:/Garments/GCG_STAGE6_ROLLBACK_AND_RECOVERY_GUIDE.md) ready.
4. For any engineering continuation (such as `PWR-14`, `PWR-15`, `PWR-16`, `PWR-18`), edit only the targeted modules cleanly and verify via `npx tsc --noEmit`, `run_vitest_isolated.mjs`, and `npm run build`.
