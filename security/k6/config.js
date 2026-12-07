export const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5099';
export const API_PREFIX = __ENV.API_PREFIX || '/api';

if (BASE_URL.includes('girirajcitygarments.com') && __ENV.ALLOW_PROD_SECURITY_TEST !== 'true') {
  throw new Error('SAFETY ABORT: Refusing to run k6 security/load tests against production URL.');
}

export const DEFAULT_THRESHOLDS = {
  http_req_failed: [{ threshold: 'rate<0.02', abortOnFail: true }],
  http_req_duration: ['p(95)<800', 'p(99)<1500'],
};
