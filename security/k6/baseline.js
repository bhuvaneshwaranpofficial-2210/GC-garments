import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX, DEFAULT_THRESHOLDS } from './config.js';

export const options = {
  vus: 5,
  duration: '15s',
  thresholds: DEFAULT_THRESHOLDS,
};

export default function () {
  const res = http.get(`${BASE_URL}${API_PREFIX}/public/homepage`);
  check(res, {
    'status 200': (r) => r.status === 200,
    'security headers present': (r) => r.headers['X-Content-Type-Options'] === 'nosniff',
  });
  sleep(0.3);
}
