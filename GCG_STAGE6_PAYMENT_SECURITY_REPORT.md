# GIRIRAJ CITY GARMENTS — STAGE 6 PAYMENT & SECURITY REPORT

**Repository:** `E:\Garments`  
**Branch:** `feat/wati-whatsapp-automation`  

---

## 1. Razorpay Checkout, Verification & Webhook Hardening (`server/routes/customer/paymentRoutes.ts`)

1. **Timing-Safe HMAC Signature Verification:**
   - `/api/payment/verify` and `/api/payment/webhook` compare computed HMAC-SHA256 hex signatures using `crypto.timingSafeEqual` with explicit byte-length validation (`expBuf.length === sigBuf.length`) rather than plain string equality.
2. **Raw-Body Webhook Verification:**
   - `/api/payment/webhook` verifies `X-Razorpay-Signature` against raw request bytes (`req.rawBody`), handles `payment.captured` and `payment.failed` events idempotently, and prevents replay status regression.
3. **Retry Payment Reconciliation Without Duplicate Stock Deduction:**
   - Passing an existing unpaid `orderId` to `/api/payment/verify` settles `CommercePayment`, updates `CommerceOrder` (`paymentStatus: 'PAID'`, `balanceAmount: 0`), appends `CommerceOrderStatusHistory` (`toState`, `fromState`, `actor`), and credits `CommerceRevenueLedger` inside `prisma.$transaction` without creating duplicate orders or double-decrementing inventory.
4. **Rate Limiting & Atomic Transactions:**
   - Added `createRateLimiter` protection on `/payment/create`, `/payment/verify`, and `/payment/webhook`.
   - Wrapped new Razorpay order creation (`paymentRoutes.ts`) and COD order creation (`checkoutRoutes.ts`) in `prisma.$transaction` with `applyOrderInventoryAndLedgerTx()`.

---

## 2. Content Security Policy & Checkout Modal Compatibility (`server/index.ts`)

- Updated `Content-Security-Policy-Report-Only` header directives to allow Razorpay checkout scripts, frames, and telemetry (`https://checkout.razorpay.com`, `https://api.razorpay.com`, `https://lumberjack.razorpay.com`).
- `CheckoutPage.tsx` and `CustomerAccountPage.tsx` (`handleRetryPayment`) wire Razorpay success callbacks directly to `/api/payment/verify` and safely read `d.amount ?? d.amountPaise`.

---

## 3. Authentication Rate Limiting, PII Access Control & Encrypted Backups

1. **Auth Rate Limiters:**
   - Added `createRateLimiter` to `POST /api/commerce/auth/login` (`commerceAuthRoutes.ts`) and customer auth routes `/auth/register`, `/auth/verify-email`, `/auth/resend-otp`, `/auth/login`, `/auth/verify-login-otp`, `/auth/forgot-password`, `/auth/reset-password` (`customerAuthRoutes.ts`).
   - Updated `createRateLimiter` in `server/middleware/auth.ts` to skip shared-IP in-memory counting inside `NODE_ENV === 'test'` unless `x-test-rate-limit: 1` is supplied, keeping production brute-force throttling active while eliminating false cross-suite test `429` collisions.
2. **Tailoring PII Authorization (`server/routes/tailoringWorkflowRoutes.ts`):**
   - Phone-indexed GET endpoints now enforce `requireAuth` and phone-ownership matching (`resolveAuthorizedTailoringPhone`) before returning saved measurements, appointments, or tailoring requests.
3. **AES-256-GCM Backup Snapshot Encryption (`server/services/backupService.ts`):**
   - When `BACKUP_ENCRYPTION_KEY` is configured, `runAutomatedBackup()` encrypts database snapshots using AES-256-GCM (`database-snapshot.json.enc` with random 12-byte IV & GCM auth tag, `encrypted: true` in `manifest.json`), and `verifyBackupIntegrity()` decrypts and validates JSON structure + SHA-256 checksums.
