import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX, DEFAULT_THRESHOLDS } from './config.js';

export const options = {
  vus: Number(__ENV.SOAK_VUS || 4),
  duration: __ENV.SOAK_DURATION || '30s',
  thresholds: DEFAULT_THRESHOLDS,
};

export default function () {
  const res = http.get(`${BASE_URL}${API_PREFIX}/public/collections`);
  check(res, { 'collections 200': (r) => r.status === 200 });
  sleep(0.5);
}
