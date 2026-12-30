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

export interface ShopBillingLineItem {
  id: string;
  label: string;
  category: 'GARMENT' | 'DESIGN' | 'MATERIAL' | 'EMBROIDERY' | 'EXTRA';
  qty: number;
  unit?: 'pc' | 'mtr';
  unitPrice: number;
  total: number;
  barcode?: string;
}

export interface ShopMaterialCatalogItem {
  id: string;
  barcode: string;
  name: string;
  category: ShopBillingLineItem['category'];
  unit?: 'pc' | 'mtr';
  defaultRate: number;
  usageCount: number;
  lastUsedAt: string;
}

export interface ShopOrderBillingDTO {
  orderId: string;
  isFinalized: boolean;
  items: ShopBillingLineItem[];
  roughEstimateTotal: number;
  subtotal: number;
  discount: number;
  finalTotal: number;
  advancePaid: number;
  deliveryPaid: number;
  totalPaid: number;
  balanceDue: number;
  paymentMode: 'CASH' | 'UPI' | 'CARD' | 'MIXED';
  notes?: string;
  updatedAt?: string;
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
  billing?: ShopOrderBillingDTO | null;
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

  async getOrderBilling(id: string): Promise<{ ok: boolean; billing?: ShopOrderBillingDTO | null; error?: string }> {
    const res = await fetch(`/api/shop/orders/${encodeURIComponent(id)}/billing`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    return res.json();
  },

  async saveOrderBilling(
    id: string,
    payload: Omit<ShopOrderBillingDTO, 'orderId' | 'subtotal' | 'finalTotal' | 'totalPaid' | 'balanceDue' | 'updatedAt'>
  ): Promise<{ ok: boolean; billing?: ShopOrderBillingDTO; error?: string }> {
    const res = await fetch(`/api/shop/orders/${encodeURIComponent(id)}/billing`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async listMaterials(q = ''): Promise<{ ok: boolean; materials: ShopMaterialCatalogItem[]; error?: string }> {
    const res = await fetch(`/api/shop/materials${q ? `?q=${encodeURIComponent(q)}` : ''}`, {
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    return res.json();
  },

  async upsertMaterial(payload: {
    name: string;
    category?: ShopBillingLineItem['category'];
    unit?: 'pc' | 'mtr';
    defaultRate?: number;
    barcode?: string;
  }): Promise<{ ok: boolean; material?: ShopMaterialCatalogItem; materials?: ShopMaterialCatalogItem[]; error?: string }> {
    const res = await fetch('/api/shop/materials/upsert', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return res.json();
  },

  async deleteMaterial(id: string): Promise<{ ok: boolean; materials?: ShopMaterialCatalogItem[]; error?: string }> {
    const res = await fetch(`/api/shop/materials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    return res.json();
  },
};
