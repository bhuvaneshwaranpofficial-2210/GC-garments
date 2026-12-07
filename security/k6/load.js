import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX, DEFAULT_THRESHOLDS } from './config.js';

export const options = {
  stages: [
    { duration: '10s', target: 5 },
    { duration: '20s', target: 10 },
    { duration: '10s', target: 0 },
  ],
  thresholds: DEFAULT_THRESHOLDS,
};

export default function () {
  const res = http.get(`${BASE_URL}${API_PREFIX}/public/collections`);
  check(res, { 'collections 200': (r) => r.status === 200 });
  sleep(0.3);
}
