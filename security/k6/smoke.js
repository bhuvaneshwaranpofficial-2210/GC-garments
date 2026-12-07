import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX, DEFAULT_THRESHOLDS } from './config.js';

export const options = {
  vus: 2,
  duration: '10s',
  thresholds: DEFAULT_THRESHOLDS,
};

export default function () {
  const r1 = http.get(`${BASE_URL}${API_PREFIX}/public/site-content`);
  check(r1, { 'site-content 200': (r) => r.status === 200 });

  const r2 = http.get(`${BASE_URL}${API_PREFIX}/public/collections`);
  check(r2, { 'collections 200': (r) => r.status === 200 });

  const r3 = http.get(`${BASE_URL}${API_PREFIX}/public/homepage`);
  check(r3, { 'homepage 200': (r) => r.status === 200 });

  sleep(0.5);
}
