import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 8,
  duration: '15s',
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<600'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:5000';

export default function () {
  const endpoints = [
    '/api/health',
    '/api/public/homepage',
    '/api/public/storefront-config',
    '/api/catalog',
    '/api/public/search/suggest?q=saree',
  ];
  for (const ep of endpoints) {
    const res = http.get(`${BASE}${ep}`);
    check(res, { [`${ep} 200`]: (r) => r.status === 200 });
  }
  sleep(0.4);
}
