import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '30m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:5000';

export default function () {
  const res = http.get(`${BASE}/api/public/homepage`);
  check(res, { 'homepage ok': (r) => r.status === 200 });
  sleep(1);
}
