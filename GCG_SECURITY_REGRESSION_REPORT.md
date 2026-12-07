# GCG Security Regression Report

**Permanent Regression Suite Added:** `tests/masterSecurityRegression.test.ts`
**CI Automation Added:** `.github/workflows/security-checks.yml`

---

## Regression & Verification Results After Final Edits

| Suite / Check | Result | Details |
|---|---|---|
| `tests/masterSecurityRegression.test.ts` | **4 / 4 PASSED** | `VULN-001` (403/200), `VULN-002` (403), `VULN-003 & VULN-005` (413 & bounded payments), passive headers + SQLi/traversal |
| `tests/workerAuthAndPermissions.test.ts` | **6 / 6 PASSED** | Email-only login, bootstrap Super Admin seed, tab permissions, immediate revocation, password reset, suspend/deactivate |
| `tests/security.test.ts` | **5 / 5 PASSED** | Core security assertions |
| `tests/completeCustomerAuth.test.ts` | **35 / 35 PASSED** | Customer auth isolation & full regression |
| **Newman (`GCG_COMPLETE_API_SECURITY_TEST`)** | **35 / 35 PASSED** | All 24 Postman security folders executed against `http://127.0.0.1:5099` |
| **Grafana k6 (`smoke`, `baseline`, `rate-limit`, `resource-intensive`)** | **100% PASS** | `smoke.js` 84/84, `rate-limit.js` 20/20 (429 verified), `resource-intensive.js` 5/5 (413 verified) |
| `npx tsc --noEmit` & `npm run build` | **PASS (Exit 0)** | Zero TypeScript errors; Vite build + server boot check succeeded |
