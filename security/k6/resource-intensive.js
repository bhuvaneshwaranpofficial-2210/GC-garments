import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, API_PREFIX } from './config.js';

export const options = {
  vus: 1,
  iterations: 5,
};

export default function () {
  const largePayload = JSON.stringify({ email: 'oversize@example.invalid', padding: 'A'.repeat(70000) });
  const res = http.post(`${BASE_URL}${API_PREFIX}/worker-auth/login`, largePayload, {
    headers: { 'Content-Type': 'application/json' },
  });
  check(res, { 'oversized auth payload rejected 413': (r) => r.status === 413 });
}
