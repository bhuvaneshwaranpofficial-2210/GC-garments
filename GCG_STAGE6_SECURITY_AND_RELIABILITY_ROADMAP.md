# GIRIRAJ CITY GARMENTS — STAGE 6 SECURITY, RELIABILITY & CRYPTOGRAPHIC/PQC ROADMAP

> **Boundary Note:** Strictly read-only security architecture review and migration roadmap. Zero production cryptographic mechanisms, keys, or auth controls were modified during this audit, and no custom cryptographic algorithms are proposed (standards-based NIST/IETF primitives only).

---

## 1. Current Cryptographic Inventory

| Control Layer | Active Primitive & Config | Observed Source Location | Security & Compliance Assessment |
|---|---|---|---|
| **Password Hashing** | `bcryptjs` cost `10` (staff, commerce admin, customer register/reset); cost `12` (customer change password) | [auth.ts:98-105](file:///e:/Garments/server/middleware/auth.ts#L98-L105), [customerAuthRoutes.ts:52,213](file:///e:/Garments/server/routes/customer/customerAuthRoutes.ts#L52), [customerAccountRoutes.ts:69](file:///e:/Garments/server/routes/customer/customerAccountRoutes.ts#L69) | Sound standard hashing; recommend unifying all portals on cost `>= 12` (within ~100ms budget). |
| **Access JWT Signing** | `jsonwebtoken` `HS256` (`20m` TTL), separate `JWT_SECRET` vs `COMMERCE_JWT_SECRET` (`>= 32` chars enforced in `v5.0.0-rc1`) | [auth.ts:107-178](file:///e:/Garments/server/middleware/auth.ts#L107-L178), [commerceAuth.ts:104-125](file:///e:/Garments/server/middleware/commerceAuth.ts#L104-L125) | `jwt.verify()` omits explicit `algorithms: ['HS256']` allowlist & `kid` header for zero-downtime key rotation. |
| **Refresh Tokens & Sessions** | `crypto.randomBytes(32)` + `SHA-256` stored hash; `tokenFamilyId` reuse revocation | [authSessionService.ts:88-90,283-287,442-458](file:///e:/Garments/server/services/authSessionService.ts#L88-L90) | Strong session binding with `httpOnly`, `sameSite: 'lax'`, `secure: isProd`. Cleanup relies on manual `/api/erp/sessions/cleanup` (`L572-589`). |
| **Email OTP** | `crypto.randomInt(100000,999999)` + `HMAC-SHA256` (`5m` TTL, max `5` tries) | [emailOtpService.ts:10-19,147-251](file:///e:/Garments/server/services/emailOtpService.ts#L10-L19) | Uses `!==` string compare (`L241`) instead of `crypto.timingSafeEqual`; fallback string exists if `JWT_SECRET` unset (`L11`). |
| **Webhook & Gateway HMACs** | `HMAC-SHA256` (`RAZORPAY_*`, `PAYMENT_WEBHOOK_SECRET`, `WHATSAPP_APP_SECRET`) | [paymentRoutes.ts:59-60,257-263](file:///e:/Garments/server/routes/customer/paymentRoutes.ts#L59-L60), [erpRoutes.ts:1665,2846](file:///e:/Garments/server/routes/erpRoutes.ts#L1665) | Razorpay `paymentRoutes` uses `!==` instead of `timingSafeEqual`; webhooks hash `JSON.stringify(req.body)` instead of raw buffer; `WHATSAPP_APP_SECRET` unset causes silent verify skip (`erpRoutes.ts:2845`). |
| **Media & Backup Hashing** | `SHA-256` file checksums; `0o750` dirs / `0o640` files | [mediaStorageService.ts:90-249](file:///e:/Garments/server/services/mediaStorageService.ts#L90-L249), [backupService.ts:24-92,179-209](file:///e:/Garments/server/services/backupService.ts#L24-L92) | Integrity verified, **but backups (`database-snapshot.json` + `.sql`) are stored plaintext on disk without encryption at rest**. |
| **DB Transport & Pooling** | `@prisma/adapter-mariadb` (`connectionLimit: 3`, `allowPublicKeyRetrieval: true`, no explicit `ssl`) | [prisma.ts:5-26](file:///e:/Garments/server/prisma.ts#L5-L26) | Connects to remote MariaDB (`srv1189.hstgr.io:3306`) without verified TLS (`ssl` CA verification disabled/omitted). |
| **HTTP Edge & Headers** | `trust proxy: 1`, `nosniff`, `SAMEORIGIN`, `HSTS` (prod HTTPS), `CSP-Report-Only`, CORS allowlist | [server/index.ts:76-129](file:///e:/Garments/server/index.ts#L76-L129) | Node receives plain HTTP behind Hostinger edge TLS; CSP is report-only & lacks `report-uri` and Razorpay domains. |

---

## 2. Priority Security & Reliability Gaps Identified

1. **P0 — Unauthenticated Tailoring Customer PII Endpoints (`tailoringWorkflowRoutes.ts:38-44, 115-124, 223-241`):**
   - `GET /api/public/tailoring/measurements?phone=`, `appointments?phone=`, `requests?phone=` and `PATCH /requests/:id` do not verify customer login/cookie, allowing enumeration of phone numbers -> customer measurements & schedules.
2. **P0 — Staff & Customer `localStorage` Token Exposure + Legacy Auth Path (`src/services/api.ts:17-18`, `erpRoutes.ts:284-373`):**
   - `setStaffAuthToken` still stores staff JWTs in `localStorage`/`sessionStorage` alongside `HttpOnly` cookies (XSS risk); `ProductDetailPage`/`DesignStudioPage` expect nonexistent `localStorage` public tokens.
   - Legacy `/api/auth/customer/register` in `erpRoutes.ts` bypasses Email OTP verification and permits 6-char passwords.
3. **P0 — Automated Backup Scheduler Multi-Fire & Coverage Gap (`prioritySchedulerService.ts:459-478`, `backupService.ts:145-157`):**
   - `runAutomatedBackup` checks `08:30–08:34` every `60s` with **no daily lock**, firing up to 5 times every morning and overwriting the 7-snapshot retention window within ~36 hours!
   - `backupService.ts` exports only 8 tables capped at `10,000` rows (missing `payments`, `staff_users`, `auth_sessions`, `customer_measurements`, `activity_logs`, `commerce_payments`) and omits encryption at rest.
4. **P1 — Missing Rate Limiters & Spoofable IP Extraction:**
   - Zero rate limiting on `/api/auth/register|login|verify-login-otp|forgot-password|reset-password`, `/api/commerce/auth/login`, `/api/payment/create|verify`, or refresh routes.
   - Existing `createRateLimiter` (`auth.ts:267`) uses an unpruned in-memory `Map` (memory growth + single-worker reset). `extractClientIp` (`authSessionService.ts:92`) trusts raw `x-forwarded-for`.
5. **P1 — Error Leakage, `25mb` Global Body Limit & Raw JSON Webhooks:**
   - Multiple route `catch` handlers return `error.message` directly instead of `centralErrorHandler`; global `express.json({ limit: '25mb' })` applies to unauthenticated public routes.
6. **P1 — Plaintext Customer Seed File in Repo (`src/data/initialCustomers.backup.ts`):**
   - 44,511 lines (`2,599` customer names & phones) remain inside client `src/data/` directory (should be purged from repo & moved outside source tree if needed).

---

## 3. Post-Quantum Cryptography (PQC) Migration Readiness Assessment

| Assessment Pillar | Current Posture | HNDL / Quantum Threat Evaluation | Standards-Based Migration Roadmap |
|---|---|---|---|
| **External HTTPS / Edge TLS** | Handled by Hostinger / CDN proxy | **Critical HNDL (Harvest-Now-Decrypt-Later) Priority:** Captured classical ECDHE traffic (cookies, Aadhaar/address/measurement PII, invoices) is decryptable by future CRQCs. | Enable **TLS 1.3 with hybrid PQ key exchange (`X25519MLKEM768`, NIST FIPS 203)** at CDN/Hostinger edge (e.g., Cloudflare/Hostinger Edge PQ TLS) + enable `HSTS` `includeSubDomains; preload`. |
| **Origin-to-DB Link (`MariaDB`)** | `srv1189.hstgr.io:3306` without verified `ssl` CA (`server/prisma.ts`) | Cross-host DB traffic carries 4,236+ PII records and session hashes. | Configure MariaDB TLS (`ssl: { rejectUnauthorized: true, ca: ... }`), then adopt PQC hybrid TLS as MariaDB/OpenSSL 3.5+ adds ML-KEM support. |
| **Symmetric Auth (`HS256`, `SHA-256`, `HMAC-SHA256`)** | 256-bit symmetric keys & hashes (`JWT_SECRET >= 32` chars) | Resistant to Shor's algorithm; Grover halves search space (~128-bit security for 256-bit keys, sufficient near-term). | Increase JWT secret standard from 32 bytes to **64 bytes** + upgrade HMAC/JWT to `HS512` / `SHA-384/512` for 256-bit PQ margin; add `algorithms` allowlist and `kid` key-rotation header to `auth.ts` / `commerceAuth.ts` (`cryptographic agility`). |
| **Asymmetric Signatures (Future Federation)** | Not currently used (HMAC only) | Any future external token/webhook/app verification using RSA/ECDSA would be vulnerable to Shor's algorithm. | Adopt **ML-DSA (NIST FIPS 204)** / JOSE PQ algorithms via standard `jose` / Node `crypto` (OpenSSL 3.5+) once IETF JOSE PQ RFCs finalize — zero custom crypto. |
| **Backups & Archive Encryption at Rest** | Plaintext JSON/SQL on disk | **High HNDL Exposure** for stored DB snapshots copied off-server or archived long-term. | Encrypt backups & archives at rest using **AES-256-GCM** (symmetric, 128-bit PQ margin) with envelope key wrapping upgradable to **ML-KEM-1024 (FIPS 203)**. |

---

## 4. Reliability & Observability Action Items

1. Enforce daily idempotency lock on `runAutomatedBackup` + schedule nightly native compressed `mysqldump`-equivalent + **encrypted** off-site backup copy with periodic automated restore smoke check on `u728224207_City_test`.
2. Add scheduled `auth_sessions` & `ActivityLog` retention pruning (`cleanupExpiredAuthSessions`, archive >180d audit logs).
3. Restrict `express.json()` default limit to `1–2mb` globally and keep `25mb` only on authenticated upload routes; buffer `req.rawBody` for payment/WhatsApp webhooks; enforce `centralErrorHandler` consistently.
4. Enforce `Content-Security-Policy` (removing `Report-Only`) after allowlisting `checkout.razorpay.com`, `api.razorpay.com`, and self-hosted fonts.
