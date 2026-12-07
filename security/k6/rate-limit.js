import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, API_PREFIX } from './config.js';

export const options = {
  vus: 1,
  iterations: 20,
  thresholds: {
    http_req_duration: ['p(95)<1000'],
  },
};

export default function () {
  const res = http.post(
    `${BASE_URL}${API_PREFIX}/worker-auth/forgot-password`,
    JSON.stringify({ email: 'k6-ratelimit-probe@example.invalid' }),
    {
      headers: {
        'Content-Type': 'application/json',
        'x-test-rate-limit': '1',
      },
    }
  );
  check(res, {
    'controlled 200 or 429': (r) => r.status === 200 || r.status === 429,
  });
}
