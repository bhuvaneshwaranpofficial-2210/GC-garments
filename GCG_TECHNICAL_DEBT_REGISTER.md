# GCG Technical Debt Register

| ID | Area | Severity | Description | Status |
|---|---|---|---|---|
| `TD-01` | `tests/stage02Security.test.ts:83` | **P1** | Pre-existing test passes `'a'.repeat(32)` for `JWT_SECRET`, which triggers the `>=12 distinct chars` entropy check before testing `COMMERCE_JWT_SECRET` | **Pending** |
| `TD-02` | `media_assets` (`27` rows) | **P2** | `27` of `81` `media_assets` still have `storageType = 'FILESYSTEM'` (handled by `legacyFallbackEnabled: true`); do not disable fallback until migrated to `BACKBLAZE_B2` | **Pending** |
| `TD-03` | `staff_users` (`18` rows) | **P2** | Duplicate `EMP-SA-02` misspelled row (`girirajcitygatments@gmail.com`) and seeded test users (`p1_admin`, `sync_*`) exist in live DB | **Pending** |
| `TD-04` | `WorkerManagementView.tsx` | **P2** | `Manage` button remains slightly tight at `1440×900` inside `ErpDataTable` horizontal scroll wrapper | **Partially repaired** |
| `TD-05` | `/account` unauthenticated probe | **P3** | Fires 2x `GET /api/customer/profile` (`401`) on mount when signed out | **Pending** |
| `TD-06` | `server/services/whatsapp/msg91Provider.ts` | **P3** | Legacy MSG91 WhatsApp campaign module still present in repo alongside WAAPI (`CustomerCommunicationView` UI updated to `WAAPI & WhatsApp`) | **Pending** |
| `TD-07` | `dist/assets/index-*.js` (`579.28 kB`) | **P3** | Main bundle exceeds Vite's `500 kB` chunk advisory threshold | **Pending** |
