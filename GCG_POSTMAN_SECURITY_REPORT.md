# GCG Postman Security Report

**Collection:** `security/postman/GCG_API_SECURITY_TEST.postman_collection.json` (`GCG_COMPLETE_API_SECURITY_TEST`, 24 folders)
**Environments:** `security/postman/GCG_LOCAL_SECURITY.postman_environment.json`, `security/postman/GCG_STAGING_SECURITY.template.json`
**Runner:** `newman` (`--env-var base_url=http://127.0.0.1:5099`)

---

## Executed Results
- **Iterations:** `1` (0 failed)
- **Requests Executed:** `35` (0 failed)
- **Assertions Executed:** `35` (**35 passed, 0 failed**)
- **Total Duration:** `5s` | **Avg Response Time:** `48ms` (`min: 1ms, max: 431ms`)

## Coverage Across 24 Security Categories
- **Public & Discovery (Folders 1–2)**: `200 OK`, `X-Content-Type-Options: nosniff`, `X-Powered-By` absent.
- **Customer, Worker & Super Admin Auth (Folders 3–5)**: Invalid customer login (`401`), username login (`400`), Employee ID login (`400`).
- **Role, Permission & IDOR/BOLA (Folders 6–7, 12–19)**: Unauthenticated ERP/admin/customer/order/billing/payment/inventory/production endpoints rejected (`401`/`404`).
- **Input Validation & Injection (Folders 8–9)**: Malformed JSON (`400`), weak password (`400`), SQLi in worker login (`400`), XSS in search (`200`, no 500), prototype pollution (`401`), path traversal (`404`).
- **Session, CORS, Rate Limit & Error Handling (Folders 10–11, 20–24)**: Tampered JWT (`401`), disallowed CORS origin blocked, rate-limit header probe (`200`/`429`), 404 without `node_modules` stack leakage.
