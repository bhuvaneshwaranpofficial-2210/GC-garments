import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX } from './config.js';

export const options = {
  vus: 2,
  iterations: 6,
  thresholds: {
    http_req_duration: ['p(95)<1500'],
  },
};

export default function () {
  const res = http.post(
    `${BASE_URL}${API_PREFIX}/worker-auth/login`,
    JSON.stringify({ email: 'k6-invalid@example.invalid', password: 'WrongPassword#12' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'rejected 401 or 429': (r) => r.status === 401 || r.status === 429 });
  sleep(0.2);
}
