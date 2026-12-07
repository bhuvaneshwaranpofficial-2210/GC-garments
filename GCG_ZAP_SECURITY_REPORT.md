# GCG OWASP ZAP Security Report

**OWASP ZAP Status:** `NOT_TESTED` (automated ZAP scanner not installed locally; `zap.bat` and `docker` unavailable on this machine).
**Prepared Automation Assets:** `security/zap/zap.yaml`, `security/zap/context.yaml`, `security/zap/README.md`.

---

## 1. Passive Security Checks Verified via Vitest & Newman
While the ZAP binary itself could not run here, equivalent passive security checks were executed directly against `http://127.0.0.1:5099` and `supertest`:
- `X-Content-Type-Options: nosniff` — **PASS**
- `Referrer-Policy: strict-origin-when-cross-origin` — **PASS**
- `X-Frame-Options: SAMEORIGIN` — **PASS**
- `X-Powered-By` header suppressed — **PASS**
- `Cache-Control: no-store, no-cache, must-revalidate, private` on `/worker-auth/*` and `/admin/*` — **PASS**
- `HttpOnly`, `SameSite=Lax`, `Secure` (in production) session cookies — **PASS**

## 2. How to Run ZAP Locally or on Staging
Install OWASP ZAP (`winget install --id zaproxy.zap -e` or `docker pull ghcr.io/zaproxy/zaproxy:stable`), start an isolated local/staging server, and run:
```powershell
zap.bat -cmd -autorun security/zap/zap.yaml
```
Production (`girirajcitygarments.com`) and third-party providers are explicitly excluded in `security/zap/zap.yaml` and `context.yaml`.
