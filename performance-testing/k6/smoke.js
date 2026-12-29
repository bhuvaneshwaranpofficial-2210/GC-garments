import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 2,
  duration: '10s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:5000';

export default function () {
  const r1 = http.get(`${BASE}/`);
  check(r1, { 'homepage 200': (r) => r.status === 200 });

  const r2 = http.get(`${BASE}/api/public/homepage`);
  check(r2, { 'api homepage 200': (r) => r.status === 200 });

  const r3 = http.get(`${BASE}/api/catalog`);
  check(r3, { 'api catalog 200': (r) => r.status === 200 });

  sleep(0.5);
}
