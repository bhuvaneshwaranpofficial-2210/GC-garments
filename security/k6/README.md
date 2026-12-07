# GCG Grafana k6 Security & Resilience Suite

All scripts read `BASE_URL` (default `http://127.0.0.1:5099`) and refuse to run against `girirajcitygarments.com` unless explicitly overridden.

## Quick Commands (Local/Staging Only)
```powershell
k6 run -e BASE_URL=http://127.0.0.1:5099 security/k6/smoke.js
k6 run -e BASE_URL=http://127.0.0.1:5099 security/k6/baseline.js
k6 run -e BASE_URL=http://127.0.0.1:5099 security/k6/rate-limit.js
k6 run -e BASE_URL=http://127.0.0.1:5099 security/k6/resource-intensive.js
```
