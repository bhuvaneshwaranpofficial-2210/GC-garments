import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 5 },
    { duration: '20s', target: 10 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<800'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:5000';

export default function () {
  const routes = ['/', '/shop', '/api/public/homepage', '/api/public/storefront-config', '/api/catalog'];
  for (const path of routes) {
    const res = http.get(`${BASE}${path}`);
    check(res, { [`GET ${path} 200`]: (r) => r.status === 200 });
  }
  sleep(0.5);
}
