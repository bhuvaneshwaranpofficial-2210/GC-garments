import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 5 },
    { duration: '10s', target: 15 },
    { duration: '10s', target: 25 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1200'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:5000';

export default function () {
  const r = http.get(`${BASE}/api/catalog`);
  check(r, { 'catalog 200': (res) => res.status === 200 });
  sleep(0.3);
}
