import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, API_PREFIX } from './config.js';

export const options = {
  vus: 2,
  iterations: 6,
};

export default function () {
  const token = __ENV.WORKER_TOKEN || '';
  const orderId = __ENV.TEST_ORDER_ID || 'ORD-TEST-001';
  const res = http.get(`${BASE_URL}${API_PREFIX}/orders/${orderId}/billing-lifecycle`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  check(res, { 'expected auth or status': (r) => [200, 401, 403, 404].includes(r.status) });
  sleep(0.2);
}
