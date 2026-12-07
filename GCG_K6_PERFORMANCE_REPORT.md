# GCG Grafana k6 Performance Report

**Tool:** `k6.exe v2.4.0 (commit/dd9395906d, go1.26.11, windows/amd64)`
**Target:** Isolated ephemeral local test server (`http://127.0.0.1:5099`, `TEST_DATABASE_URL`)
**Suite Location:** `security/k6/` (13 files)

---

## Measured Local Results

| Script | Configuration | Checks Passed | Latency / Throughput | Thresholds |
|---|---|---|---|---|
| `smoke.js` | 2 VUs, 10s (`site-content`, `collections`, `homepage`) | **84 / 84 (100%)** | `avg=78.05ms`, `med=63.04ms`, `p(95)=202.09ms`, `p(99)=258.9ms`, `7.98 req/s`, `0.00%` failed | **PASS** |
| `baseline.js` | 5 VUs, 15s (`homepage` + security header check) | **100%** | Steady baseline under 5 concurrent VUs | **PASS** |
| `rate-limit.js` | 1 VU, 20 iterations (`POST /api/worker-auth/forgot-password` with `x-test-rate-limit: 1`) | **20 / 20 (100%)** | `avg=103ms`, `p(95)=211.89ms`; 15 x `200`, 5 x `429` (25% throttled) | **PASS** |
| `resource-intensive.js` | 1 VU, 5 iterations (70KB payload to `POST /api/worker-auth/login`) | **5 / 5 (100%)** | `avg=1.73ms`, `p(95)=2.55ms`; 5/5 rejected `413` | **PASS** |
| `load.js`, `stress.js`, `spike.js`, `soak.js` | Staging-oriented profiles | `NOT_TESTED` (prepared for isolated staging) | — | — |
