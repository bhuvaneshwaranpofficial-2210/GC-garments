import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiRequest, ApiError, getLastApiError } from '../src/services/api';
import {
  toPaise,
  fromPaise,
  recalculateBillingTotals,
  validateAndPrepareOrderMutation,
} from '../server/services/orderMutationService';
import { PaymentModel } from '../server/models/Payment';

describe('Phase 1 — API Error Handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('distinguishes network errors from HTTP errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(apiRequest('/api/orders')).rejects.toMatchObject({
      isNetworkError: true,
      status: 0,
    });
    expect(getLastApiError()?.isNetworkError).toBe(true);
  });

  it.each([400, 401, 403, 404, 500])('preserves HTTP %i status and server error message', async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status,
        json: async () => ({ error: `Server error ${status}` }),
      })
    );
    await expect(apiRequest('/api/orders')).rejects.toBeInstanceOf(ApiError);
    expect(getLastApiError()?.status).toBe(status);
    expect(getLastApiError()?.message).toBe(`Server error ${status}`);
  });

  it('returns parsed JSON and clears lastApiError on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      })
    );
    const data = await apiRequest<{ ok: boolean }>('/api/health');
    expect(data.ok).toBe(true);
    expect(getLastApiError()).toBeNull();
  });
});

describe('Phase 1 — Order Mutation Validation & Decimal-Safe Billing', () => {
  it('calculates INR totals in integer paise without floating-point drift', () => {
    expect(toPaise(19.99)).toBe(1999);
    expect(fromPaise(1999)).toBe(19.99);

    const billing = recalculateBillingTotals({
      items: [{ quantity: 3, rate: 333.33, amount: 999.99 }],
      additionalCharges: { stitchingCharges: 150.5, discount: 50.25 },
      amountPaid: 500,
    });

    expect(billing.subtotal).toBe(1150.49);
    expect(billing.grandTotal).toBe(1100.24);
    expect(billing.balanceAmount).toBe(600.24);
    expect(billing.paymentStatus).toBe('PARTIAL');
  });

  it('rejects orders missing an ID', () => {
    const res = validateAndPrepareOrderMutation({ status: 'NEW' });
    expect(res.valid).toBe(false);
  });

  it('protects confirmed measurement snapshots unless an explicit amendmentNote is provided', () => {
    const existing = {
      id: 'ORD-100',
      status: 'READY_FOR_CUTTING',
      customer: { customerId: 'A001', customerName: 'Anitha' },
      measurements: { waist: 28 },
      workflowHistory: [],
    };

    const silentAttempt = validateAndPrepareOrderMutation(
      {
        id: 'ORD-100',
        customer: { customerId: 'A999', customerName: 'Anitha' },
        measurements: { waist: 34 },
      },
      existing
    );
    expect(silentAttempt.valid).toBe(true);
    expect(silentAttempt.sanitizedOrder?.measurements.waist).toBe(28);
    expect(silentAttempt.sanitizedOrder?.customer.customerId).toBe('A001');

    const explicitAmendment = validateAndPrepareOrderMutation(
      {
        id: 'ORD-100',
        measurements: { waist: 30 },
        amendmentNote: 'Customer requested 2in waist ease',
      },
      existing,
      'manager_1'
    );
    expect(explicitAmendment.valid).toBe(true);
    expect(explicitAmendment.sanitizedOrder?.measurements.waist).toBe(30);
    expect(explicitAmendment.sanitizedOrder?.workflowHistory).toHaveLength(1);
    expect(explicitAmendment.sanitizedOrder?.workflowHistory[0].stage).toBe('AMENDMENT');
  });
});

describe('Phase 1 — Payment Security & Idempotency Indexes', () => {
  it('defines unique partial index on (provider, transactionReference) and sparse unique index on idempotencyKey', () => {
    const indexes = PaymentModel.schema.indexes();
    const hasProviderRefIndex = indexes.some(
      ([fields, opts]) => fields.provider === 1 && fields.transactionReference === 1 && opts?.unique === true
    );
    const hasIdempotencyIndex = indexes.some(
      ([fields, opts]) => fields.idempotencyKey === 1 && opts?.unique === true && opts?.sparse === true
    );
    expect(hasProviderRefIndex).toBe(true);
    expect(hasIdempotencyIndex).toBe(true);
  });
});
