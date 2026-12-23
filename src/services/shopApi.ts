export interface ShopCustomerDTO {
  shopCustomerId: string;
  oldRNo: string;
  customerName: string;
  identification: string;
  relationshipType: string;
  relationName: string;
  primaryPhone: string;
  secondaryPhone: string;
  additionalPhones?: string[];
  additionalPhonesJson?: string[] | null;
  allPhones?: string[];
  doorNo: string;
  street: string;
  areaLocation: string;
  city: string;
  district: string;
  pinCode: string;
  fullAddress: string;
  measurements?: {
    shopCustomerId: string;
    unit: string;
    measurementsJson: Record<string, string>;
    updatedAt: string;
  } | null;
}

export interface ShopOrderDTO {
  id: string;
  billNumber: string;
  shopCustomerId: string;
  customerIntakeType: 'NEW' | 'EXISTING';
  section: 'BLOUSE' | 'CHUDIDAR';
  status: string;
  priority: 'Normal' | 'Urgent';
  dueDate: string;
  itemsJson: Array<{ label: string; quantity: number }>;
  photosJson?: Array<{ id?: string; url: string; label?: string; isDrawing?: boolean }> | null;
  measurementsJson?: Record<string, string> | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  customer: ShopCustomerDTO;
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token =
      localStorage.getItem('giriraj_staff_token') ||
      sessionStorage.getItem('giriraj_staff_token') ||
      '';
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {}
  return headers;
}

export const shopApi = {
  async searchCustomers(q = '', limit = 50): Promise<{ ok: boolean; customers: ShopCustomerDTO[]; error?: string }> {
    const res = await fetch(
      `/api/shop/customers?q=${encodeURIComponent(q)}&limit=${limit}`,
      { headers: getAuthHeaders(), credentials: 'include' }
    );
    return res.json();
  },

  async saveCustomer(payload: Partial<ShopCustomerDTO>): Promise<{ ok: boolean; customer?: ShopCustomerDTO; error?: string }> {
    const res = await fetch('/api/shop/customers', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async saveCustomerMeasurements(
    shopCustomerId: string,
    measurements: Record<string, string>,
    unit: 'in' | 'cm' = 'in'
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`/api/shop/customers/${encodeURIComponent(shopCustomerId)}/measurements`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({ measurements, unit }),
    });
    return res.json();
  },

  async listOrders(): Promise<{ ok: boolean; orders: ShopOrderDTO[]; error?: string }> {
    const res = await fetch('/api/shop/orders', {
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    return res.json();
  },

  async createOrder(payload: {
    clientOrderKey?: string;
    shopCustomerId: string;
    customerIntakeType: 'NEW' | 'EXISTING';
    section: 'BLOUSE' | 'CHUDIDAR';
    dueDate: string;
    items: Array<{ label: string; quantity: number }>;
    photos: Array<{ id?: string; url: string; label?: string; isDrawing?: boolean }>;
    notes?: string;
  }): Promise<{ ok: boolean; order?: ShopOrderDTO; deduplicated?: boolean; error?: string }> {
    const res = await fetch('/api/shop/orders', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async updateOrder(
    id: string,
    patch: {
      status?: string;
      priority?: 'Normal' | 'Urgent';
      section?: 'BLOUSE' | 'CHUDIDAR';
      customerIntakeType?: 'NEW' | 'EXISTING';
      dueDate?: string;
      items?: Array<{ label: string; quantity: number }>;
      photos?: Array<{ id?: string; url: string; label?: string; isDrawing?: boolean }>;
      notes?: string;
      measurements?: Record<string, string>;
    }
  ): Promise<{ ok: boolean; order?: ShopOrderDTO; error?: string }> {
    const res = await fetch(`/api/shop/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    return res.json();
  },

  async deleteOrder(id: string): Promise<{ ok: boolean; error?: string }> {
    const res = await fetch(`/api/shop/orders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    return res.json();
  },
};
