import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX } from './config.js';

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '15s', target: 25 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: [{ threshold: 'rate<0.05', abortOnFail: true }],
    http_req_duration: ['p(95)<1500'],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}${API_PREFIX}/public/site-content`);
  check(res, { 'site-content 200': (r) => r.status === 200 });
  sleep(0.2);
}
