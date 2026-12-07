import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX } from './config.js';

export const options = {
  stages: [
    { duration: '5s', target: 2 },
    { duration: '5s', target: 20 },
    { duration: '10s', target: 2 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: [{ threshold: 'rate<0.05', abortOnFail: true }],
  },
};

export default function () {
  const res = http.get(`${BASE_URL}${API_PREFIX}/public/homepage`);
  check(res, { 'homepage 200': (r) => r.status === 200 });
  sleep(0.2);
}
