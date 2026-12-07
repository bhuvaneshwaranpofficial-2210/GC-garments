import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX, DEFAULT_THRESHOLDS } from './config.js';

export const options = {
  vus: 3,
  duration: '10s',
  thresholds: DEFAULT_THRESHOLDS,
};

export default function () {
  const headers = __ENV.ADMIN_TOKEN ? { Authorization: `Bearer ${__ENV.ADMIN_TOKEN}` } : {};
  const res = http.get(`${BASE_URL}${API_PREFIX}/public/assistant/search?q=saree`, { headers });
  check(res, { 'search 200 or 429': (r) => r.status === 200 || r.status === 429 });
  sleep(0.3);
}
