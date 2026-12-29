import { Order, CustomerRecord } from '../types/order';

const API_BASE = '/api';
const STAFF_TOKEN_KEY = 'giriraj_staff_auth_token';

export function getStaffAuthToken(): string | null {
  try {
    return sessionStorage.getItem(STAFF_TOKEN_KEY) || localStorage.getItem(STAFF_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

export function setStaffAuthToken(token: string | null | undefined) {
  try {
    if (token) {
      sessionStorage.setItem(STAFF_TOKEN_KEY, token);
      localStorage.setItem(STAFF_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(STAFF_TOKEN_KEY);
      localStorage.removeItem(STAFF_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthHeaders(extra?: HeadersInit): Record<string, string> {
  const headers: Record<string, string> = {};
  if (extra) {
    if (extra instanceof Headers) {
      extra.forEach((v, k) => { headers[k] = v; });
    } else if (Array.isArray(extra)) {
      extra.forEach(([k, v]) => { headers[k] = v; });
    } else {
      Object.assign(headers, extra);
    }
  }
  const token = getStaffAuthToken();
  if (token && !headers['Authorization'] && !headers['authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export interface DatabaseStatus {
  connected: boolean;
  host: string;
  name: string;
  readyState?: number;
  environment?: string;
  deploymentId?: string;
  uriMasked?: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  environment?: string;
  deploymentId?: string;
  database?: DatabaseStatus;
}

export interface OrderMutationApiResponse {
  ok: boolean;
  order?: Order;
  deduplicated?: boolean;
  status?: number;
  error?: string;
}

export interface OrderReconcileResponse {
  existingIds: string[];
  missingIds: string[];
  existingCount: number;
  missingCount: number;
  serverRecords?: { id: string; status: string; updatedAt?: string }[];
}

export interface SyncOrdersResponse {
  message?: string;
  count: number;
  imported: number;
  skippedExisting: number;
  importedIds: string[];
  skippedIds: string[];
  failed: { id: string; error: string }[];
}

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;
  details?: unknown;

  constructor(message: string, status = 0, isNetworkError = false, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.details = details;
  }
}

let lastApiError: ApiError | null = null;

export function getLastApiError(): ApiError | null {
  return lastApiError;
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  lastApiError = null;
  try {
    const res = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      ...init,
      headers: getAuthHeaders(init?.headers),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const msg = (body as any)?.error || `Request failed with status ${res.status}`;
      const err = new ApiError(msg, res.status, false, body);
      lastApiError = err;
      throw err;
    }
    return (await res.json()) as T;
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    const netErr = new ApiError(err?.message || 'Network connection failed', 0, true);
    lastApiError = netErr;
    throw netErr;
  }
}

export const api = {
  // Check backend server (public minimal endpoint)
  async checkHealth(): Promise<HealthResponse | null> {
    try {
      const res = await fetch(`${API_BASE}/health`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // Check authenticated staff DB connection status (redacted, safe)
  async checkStaffDbStatus(): Promise<HealthResponse | null> {
    try {
      const res = await fetch(`${API_BASE}/health/status`, {
        credentials: 'include',
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // Allocate collision-safe server-side Order / Bill Number from MySQL
  async getNextOrderNumber(): Promise<{ orderId: string; billNumber: string } | null> {
    try {
      return await apiRequest<{ orderId: string; billNumber: string }>(`${API_BASE}/orders/next-number`, {
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      return null;
    }
  },

  // Non-destructive reconciliation of device-local order IDs against MySQL
  async reconcileLocalOrders(orderIds: string[]): Promise<OrderReconcileResponse | null> {
    try {
      return await apiRequest<OrderReconcileResponse>(`${API_BASE}/orders/reconcile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderIds }),
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      return null;
    }
  },

  // Fetch all authorized orders from MySQL (never cached)
  async getOrders(
    query?: string,
    status?: string,
    extra?: { branchId?: string; orderSource?: 'ONLINE' | 'OFFLINE'; fromDate?: string; toDate?: string }
  ): Promise<Order[] | null> {
    try {
      const params = new URLSearchParams();
      if (query) params.append('q', query);
      if (status && status !== 'ALL') params.append('status', status);
      if (extra?.branchId && extra.branchId !== 'ALL') params.append('branchId', extra.branchId);
      if (extra?.orderSource) params.append('orderSource', extra.orderSource);
      if (extra?.fromDate) params.append('fromDate', extra.fromDate);
      if (extra?.toDate) params.append('toDate', extra.toDate);

      const url = `${API_BASE}/orders${params.toString() ? `?${params.toString()}` : ''}`;
      return await apiRequest<Order[]>(url, { signal: AbortSignal.timeout(8000) });
    } catch {
      return null;
    }
  },

  // Fetch single authoritative order by ID from MySQL
  async getOrder(id: string): Promise<Order | null> {
    try {
      return await apiRequest<Order>(`${API_BASE}/orders/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(6000),
      });
    } catch {
      return null;
    }
  },

  // Create order in MySQL with explicit error & idempotency reporting
  async createOrder(
    order: Order,
    options?: { idempotencyKey?: string; isNewOrder?: boolean; requireCuttingOrderType?: boolean }
  ): Promise<OrderMutationApiResponse> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (options?.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey;
      }
      const res = await apiRequest<Order & { deduplicated?: boolean }>(`${API_BASE}/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...order,
          ...(options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : {}),
          ...(options?.isNewOrder ? { isNewOrder: true } : {}),
          ...(options?.requireCuttingOrderType ? { requireCuttingOrderType: true } : {}),
        }),
        signal: AbortSignal.timeout(10000),
      });
      return { ok: true, order: res, deduplicated: Boolean((res as any)?.deduplicated) };
    } catch (err: any) {
      return {
        ok: false,
        status: err?.status || 0,
        error: err?.message || 'Failed to save order to MySQL',
      };
    }
  },

  // Update existing order in MySQL via PUT /api/orders/:id (works for CUTTING, STITCHING, QC, DISPATCH, FRONT_DESK, ADMIN)
  async updateOrder(
    orderId: string,
    order: Partial<Order> & { expectedUpdatedAt?: string }
  ): Promise<OrderMutationApiResponse & { code?: string; latestOrder?: Order }> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (order.expectedUpdatedAt) {
        headers['X-Expected-Updated-At'] = String(order.expectedUpdatedAt);
      }
      const res = await apiRequest<Order>(`${API_BASE}/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(order),
        signal: AbortSignal.timeout(10000),
      });
      return { ok: true, order: res };
    } catch (err: any) {
      return {
        ok: false,
        status: err?.status || 0,
        code: err?.details?.code,
        latestOrder: err?.details?.latestOrder,
        error: err?.message || 'Failed to update order in MySQL',
      };
    }
  },

  // Classify historical unclassified order or reclassify with authorised confirmation + reason
  async updateOrderCuttingType(
    orderId: string,
    payload: { cuttingOrderType: 'BLOUSE' | 'KURTHI'; reason?: string; confirmed?: boolean }
  ): Promise<OrderMutationApiResponse> {
    try {
      const res = await apiRequest<Order>(
        `${API_BASE}/orders/${encodeURIComponent(orderId)}/cutting-type`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10000),
        }
      );
      return { ok: true, order: res };
    } catch (err: any) {
      return {
        ok: false,
        status: err?.status || 0,
        error: err?.message || 'Failed to update order workspace classification',
      };
    }
  },

  // Backward-compatible saveOrder wrapper (uses createOrder)
  async saveOrder(order: Order): Promise<Order | null> {
    const res = await this.createOrder(order);
    return res.ok && res.order ? res.order : null;
  },

  // Delete order from MySQL
  async deleteOrder(id: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        return { ok: false, error: body.error || `Delete failed (${res.status})` };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network error while deleting order' };
    }
  },

  // Tailors MySQL APIs
  async getTailors(): Promise<any[] | null> {
    try {
      return await apiRequest<any[]>(`${API_BASE}/tailors`, { signal: AbortSignal.timeout(6000) });
    } catch {
      return null;
    }
  },

  async saveTailor(tailor: any): Promise<{ ok: boolean; tailor?: any; error?: string }> {
    try {
      const res = await apiRequest<any>(`${API_BASE}/tailors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tailor),
        signal: AbortSignal.timeout(6000),
      });
      return { ok: true, tailor: res };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to save tailor' };
    }
  },

  async updateTailorApi(id: string, fields: Record<string, any>): Promise<{ ok: boolean; tailor?: any; error?: string }> {
    try {
      const res = await apiRequest<any>(`${API_BASE}/tailors/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
        signal: AbortSignal.timeout(6000),
      });
      return { ok: true, tailor: res };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to update tailor' };
    }
  },

  async deleteTailorApi(id: string): Promise<{ ok: boolean; error?: string }> {
    try {
      await apiRequest(`${API_BASE}/tailors/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        signal: AbortSignal.timeout(6000),
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to delete tailor' };
    }
  },

  // Dedicated Saree/Blouse & Kurthi Conversion DB APIs
  async getConversionRecord(
    type: 'saree' | 'kurthi',
    orderId: string,
    customerId?: string
  ): Promise<{ worksheet?: Record<string, string>; unit?: 'in' | 'cm'; fromCustomerProfile?: boolean } | null> {
    try {
      const qs = customerId ? `?customerId=${encodeURIComponent(customerId)}` : '';
      const data = await apiRequest<{
        ok: boolean;
        conversion?: { worksheet?: Record<string, string>; unit?: 'in' | 'cm'; fromCustomerProfile?: boolean } | null;
      }>(
        `${API_BASE}/erp/conversions/${type}/${encodeURIComponent(orderId)}${qs}`,
        { cache: 'no-store', signal: AbortSignal.timeout(5000) }
      );
      return data?.conversion || null;
    } catch {
      return null;
    }
  },

  async saveConversionRecord(
    type: 'saree' | 'kurthi',
    orderId: string,
    payload: {
      customerId?: string;
      customerName?: string;
      billNumber?: string;
      unit?: 'in' | 'cm';
      worksheet: Record<string, string>;
    }
  ): Promise<boolean> {
    try {
      await apiRequest(`${API_BASE}/erp/conversions/${type}/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });
      return true;
    } catch {
      return false;
    }
  },

  // Search customers in MySQL
  async searchCustomers(query: string): Promise<Order[] | null> {
    try {
      const res = await fetch(`${API_BASE}/customers/search?q=${encodeURIComponent(query)}`, {
        credentials: 'include',
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // Controlled recovery of unsynced local orders to MySQL (non-destructive)
  async syncOrders(orders: Order[]): Promise<SyncOrdersResponse | null> {
    try {
      const res = await fetch(`${API_BASE}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
        body: JSON.stringify({ orders }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // ── DEDICATED CUSTOMER MASTER APIs ─────────────────────────────
  async getCustomers(query?: string, includeArchived = false): Promise<CustomerRecord[] | null> {
    try {
      const params = new URLSearchParams();
      if (query) params.append('q', query);
      if (includeArchived) params.append('includeArchived', 'true');
      const url = `${API_BASE}/customers${params.toString() ? `?${params.toString()}` : ''}`;
      const res = await fetch(url, {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async getCustomersPaginated(opts: {
    q?: string;
    page?: number;
    limit?: number;
    includeArchived?: boolean;
  } = {}): Promise<{
    data: CustomerRecord[];
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  } | null> {
    try {
      const params = new URLSearchParams();
      if (opts.q?.trim()) params.append('q', opts.q.trim());
      params.append('page', String(Math.max(1, opts.page ?? 1)));
      params.append('limit', String(Math.min(100, Math.max(1, opts.limit ?? 30))));
      if (opts.includeArchived) params.append('includeArchived', 'true');
      const res = await fetch(`${API_BASE}/customers?${params.toString()}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const json = await res.json();
      if (Array.isArray(json)) {
        return {
          data: json,
          page: 1,
          limit: json.length || 30,
          total: json.length,
          totalPages: 1,
        };
      }
      return json;
    } catch {
      return null;
    }
  },

  async getCustomerProfile(customerId: string): Promise<{ customer: CustomerRecord; orders: Order[] } | null> {
    try {
      const res = await fetch(`${API_BASE}/customers/${encodeURIComponent(customerId)}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async syncCustomerMeasurements(
    customerId: string,
    payload: { measurements: Record<string, string>; unit?: 'in' | 'cm'; orderId?: string }
  ): Promise<{ ok: boolean; customer?: CustomerRecord; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/customers/${encodeURIComponent(customerId)}/measurements`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json.error || `Failed to sync measurements (${res.status})` };
      }
      return { ok: true, customer: json };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network error while syncing measurements' };
    }
  },

  async createCustomer(
    data: Partial<CustomerRecord> & { forceCreate?: boolean }
  ): Promise<{ ok: boolean; customer?: CustomerRecord; error?: string; existingCustomer?: CustomerRecord }> {
    try {
      const res = await fetch(`${API_BASE}/customers`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || 'Failed to register customer', existingCustomer: json.existingCustomer };
      }
      return { ok: true, customer: json };
    } catch {
      return { ok: false, error: 'Network error while registering customer' };
    }
  },

  async updateCustomer(
    customerId: string,
    data: Partial<CustomerRecord>
  ): Promise<{ ok: boolean; customer?: CustomerRecord; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/customers/${encodeURIComponent(customerId)}`, {
        method: 'PUT',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || 'Failed to update customer' };
      }
      return { ok: true, customer: json };
    } catch {
      return { ok: false, error: 'Network error while updating customer' };
    }
  },

  async deleteOrArchiveCustomer(
    customerId: string
  ): Promise<{ ok: boolean; archived?: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/customers/${encodeURIComponent(customerId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error || 'Failed to delete/archive customer' };
      }
      return { ok: true, archived: json.archived, message: json.message };
    } catch {
      return { ok: false, error: 'Network error while deleting customer' };
    }
  },

  // ── STAFF AUTHENTICATION & SESSION APIs ─────────────────────────
  async loginStaff(
    email: string,
    password: string,
    rememberMe = true
  ): Promise<{ ok: boolean; user?: any; token?: string; error?: string; code?: string }> {
    try {
      const res = await fetch(`${API_BASE}/worker-auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, rememberMe }),
        signal: AbortSignal.timeout(8000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Login failed', code: json.code };
      if (json.token) setStaffAuthToken(json.token);
      return { ok: true, user: json.user, token: json.token };
    } catch {
      return { ok: false, error: 'Network error during login' };
    }
  },

  async registerWorker(payload: {
    fullName: string;
    email: string;
    phone?: string;
    department?: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/worker-auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Registration failed' };
      return { ok: true, message: json.message };
    } catch {
      return { ok: false, error: 'Network error during registration' };
    }
  },

  async getCustomGarmentTypes(): Promise<{ ok: boolean; items: any[]; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/erp/custom-garment-types`, {
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, items: [], error: json.error || 'Failed to load custom garment types' };
      return { ok: true, items: Array.isArray(json.items) ? json.items : [] };
    } catch {
      return { ok: false, items: [], error: 'Network error loading custom garment types' };
    }
  },

  async createCustomGarmentType(payload: {
    name: string;
    section: 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR';
    subGroup?: 'BLOUSE' | 'TOP' | 'SKIRT' | 'OTHER_BOTTOM';
    measurementTemplate?: 'BLOUSE' | 'TOP_WEAR' | 'BOTTOM_WEAR' | 'SKIRT' | 'NEEDS_CONFIG';
  }): Promise<{ ok: boolean; item?: any; items?: any[]; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/erp/custom-garment-types`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Failed to create custom garment type' };
      return { ok: true, item: json.item, items: json.items };
    } catch {
      return { ok: false, error: 'Network error creating custom garment type' };
    }
  },

  async verifyWorkerEmail(token: string): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/worker-auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Verification failed' };
      return { ok: true, message: json.message };
    } catch {
      return { ok: false, error: 'Network error during email verification' };
    }
  },

  async forgotWorkerPassword(email: string): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/worker-auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Reset request failed' };
      return { ok: true, message: json.message };
    } catch {
      return { ok: false, error: 'Network error during password reset request' };
    }
  },

  async resetWorkerPassword(token: string, newPassword: string): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/worker-auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Password reset failed' };
      return { ok: true, message: json.message };
    } catch {
      return { ok: false, error: 'Network error during password reset' };
    }
  },

  async activateAdminAccount(token: string, newPassword: string): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/worker-auth/activate-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Activation failed' };
      return { ok: true, message: json.message };
    } catch {
      return { ok: false, error: 'Network error during admin activation' };
    }
  },

  async logoutStaff(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(4000),
      });
      setStaffAuthToken(null);
      return res.ok;
    } catch {
      setStaffAuthToken(null);
      return false;
    }
  },

  async getMe(): Promise<any | null> {
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        credentials: 'include',
        headers: getAuthHeaders(),
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) {
        if (res.status === 401) setStaffAuthToken(null);
        return null;
      }
      const json = await res.json();
      return json.user || null;
    } catch {
      return null;
    }
  },

  // ── WORKFLOW TRANSITION ENGINE API ──────────────────────────────
  async transitionOrder(
    orderId: string,
    payload: {
      stage: 'ORDER' | 'PRODUCTION' | 'FULFILLMENT';
      targetStatus: string;
      note?: string;
      reworkTarget?: 'CUTTING' | 'STITCHING';
    }
  ): Promise<{ ok: boolean; order?: Order; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderId)}/transition`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Transition failed' };
      return { ok: true, order: json.order };
    } catch {
      return { ok: false, error: 'Network error during status transition' };
    }
  },

  // ── INVENTORY MySQL APIs ──────────────────────────────────────
  async getInventory(q = '', page = 1, limit = 50): Promise<any | null> {
    try {
      const params = new URLSearchParams({ q, page: String(page), limit: String(limit) });
      const res = await fetch(`${API_BASE}/inventory?${params.toString()}`, {
        credentials: 'include',
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async createInventoryItem(data: {
    name: string;
    category: string;
    unit: string;
    quantity: number;
    minStock: number;
    branchId?: string;
  }): Promise<{ ok: boolean; item?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/inventory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Failed to add material' };
      return { ok: true, item: json };
    } catch {
      return { ok: false, error: 'Network error adding material' };
    }
  },

  async recordStockMovement(
    itemId: string,
    data: { type: 'RECEIVED' | 'ISSUED' | 'ADJUSTMENT'; quantity: number; note?: string }
  ): Promise<{ ok: boolean; item?: any; movement?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/inventory/${encodeURIComponent(itemId)}/movement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Stock movement failed' };
      return { ok: true, item: json.item, movement: json.movement };
    } catch {
      return { ok: false, error: 'Network error recording stock movement' };
    }
  },

  async migrateInventory(items: any[]): Promise<{ imported: number; skipped: number } | null> {
    try {
      const res = await fetch(`${API_BASE}/inventory/migrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ items }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // ── BRANCH MySQL APIs ─────────────────────────────────────────
  async getBranches(): Promise<any[] | null> {
    try {
      const res = await fetch(`${API_BASE}/branches`, {
        credentials: 'include',
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async createBranch(data: {
    name: string;
    address: string;
    phone?: string;
    managerName: string;
  }): Promise<{ ok: boolean; branch?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/branches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Failed to create branch' };
      return { ok: true, branch: json };
    } catch {
      return { ok: false, error: 'Network error creating branch' };
    }
  },

  // ── PAYMENT TRANSACTION APIs ────────────────────────────────────
  async getPayments(orderId?: string, customerId?: string): Promise<any[] | null> {
    try {
      const params = new URLSearchParams();
      if (orderId) params.append('orderId', orderId);
      if (customerId) params.append('customerId', customerId);
      const res = await fetch(`${API_BASE}/payments?${params.toString()}`, {
        credentials: 'include',
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async recordPayment(data: {
    orderId: string;
    amount: number;
    paymentType?: 'ADVANCE' | 'PARTIAL' | 'FINAL' | 'REFUND' | 'ADJUSTMENT';
    paymentMethod?: 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';
    transactionReference?: string;
    idempotencyKey?: string;
    allowOverpayment?: boolean;
    overpaymentReason?: string;
    notes?: string;
  }): Promise<{ ok: boolean; payment?: any; totalPaid?: number; balance?: number; duplicatePrevented?: boolean; error?: string }> {
    try {
      const idemKey =
        data.idempotencyKey ||
        `PAY-${data.orderId}-${Math.round(Number(data.amount || 0) * 100)}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await fetch(`${API_BASE}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKey,
        },
        credentials: 'include',
        body: JSON.stringify({ ...data, idempotencyKey: idemKey }),
        signal: AbortSignal.timeout(8000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Payment failed' };
      return {
        ok: true,
        payment: json.payment,
        totalPaid: json.totalPaid,
        balance: json.balance,
        duplicatePrevented: Boolean(json.duplicatePrevented),
      };
    } catch {
      return { ok: false, error: 'Network error recording payment' };
    }
  },

  // ── CUSTOMER PORTAL AUTH & PUBLIC ENQUIRIES ─────────────────────
  async registerCustomerAccount(data: {
    customerName: string;
    primaryPhone: string;
    password: string;
    fullAddress?: string;
  }): Promise<{ ok: boolean; user?: any; customer?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/customer/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Registration failed' };
      return { ok: true, user: json.user, customer: json.customer };
    } catch {
      return { ok: false, error: 'Network error during registration' };
    }
  },

  async loginCustomerAccount(
    phone: string,
    password: string
  ): Promise<{ ok: boolean; user?: any; customer?: any; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/customer/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ phone, password }),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Login failed' };
      return { ok: true, user: json.user, customer: json.customer };
    } catch {
      return { ok: false, error: 'Network error during sign in' };
    }
  },

  async submitEnquiry(data: {
    type: 'BULK' | 'CONTACT' | 'TAILORING';
    name: string;
    organization?: string;
    phone: string;
    email?: string;
    estimatedQuantity?: string;
    message?: string;
  }): Promise<{ ok: boolean; enquiryId?: string; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(6000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Enquiry submission failed' };
      return { ok: true, enquiryId: json.enquiryId };
    } catch {
      return { ok: false, error: 'Network error submitting enquiry' };
    }
  },

  async trackPublicOrder(query: string): Promise<{
    ok: boolean;
    order?: {
      orderId: string;
      billNumber?: string;
      status: string;
      productionStatus?: string;
      fulfillmentStatus?: string;
      orderDate?: string;
      dueDate?: string;
      itemCount?: number;
    };
    error?: string;
  }> {
    try {
      const res = await fetch(`${API_BASE}/public/track?q=${encodeURIComponent(query.trim())}`, {
        signal: AbortSignal.timeout(5000),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Order not found' };
      return { ok: true, order: json };
    } catch {
      return { ok: false, error: 'Network error while tracking order' };
    }
  },

  // MySQL Binary Media APIs (Order Reference Images)
  async uploadOrderReferenceImage(params: {
    file: File;
    orderId?: string;
    garmentItemId?: string;
    garmentType?: string;
    customerId?: string;
    branchId?: string;
    title?: string;
    notes?: string;
    replaceMediaId?: string;
    width?: number;
    height?: number;
  }): Promise<{ ok: boolean; media?: any; error?: string }> {
    try {
      const formData = new FormData();
      formData.append('image', params.file);
      if (params.orderId) formData.append('orderId', params.orderId);
      if (params.garmentItemId) formData.append('garmentItemId', params.garmentItemId);
      if (params.garmentType) formData.append('garmentType', params.garmentType);
      if (params.customerId) formData.append('customerId', params.customerId);
      if (params.branchId) formData.append('branchId', params.branchId);
      if (params.title) formData.append('title', params.title);
      if (params.notes) formData.append('notes', params.notes);
      if (params.replaceMediaId) formData.append('replaceMediaId', params.replaceMediaId);
      if (params.width) formData.append('width', String(params.width));
      if (params.height) formData.append('height', String(params.height));

      const res = await fetch(`${API_BASE}/media/order-reference`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
        signal: AbortSignal.timeout(20000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: json.error || `Upload failed (${res.status})` };
      }
      return { ok: true, media: json.media };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Network error uploading reference image' };
    }
  },

  async getOrderReferenceImages(orderId: string): Promise<any[]> {
    try {
      const data = await apiRequest<{ images: any[] }>(
        `${API_BASE}/media/order/${encodeURIComponent(orderId)}`,
        { signal: AbortSignal.timeout(6000) }
      );
      return Array.isArray(data?.images) ? data.images : [];
    } catch {
      return [];
    }
  },

  async deleteOrderReferenceImage(fileId: string): Promise<{ ok: boolean; error?: string }> {
    try {
      await apiRequest(`${API_BASE}/media/${encodeURIComponent(fileId)}`, {
        method: 'DELETE',
        signal: AbortSignal.timeout(8000),
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Failed to delete reference image' };
    }
  },
};
