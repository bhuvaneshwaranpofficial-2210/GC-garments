/**
 * Delhivery One B2C REST API Service
 * Supports PIN serviceability, AWB shipment creation, live tracking, and packing slips.
 * Never logs or exposes DELHIVERY_API_TOKEN.
 */

export interface DelhiveryServiceabilityResult {
  ok: boolean;
  configured: boolean;
  pinCode: string;
  serviceable: boolean;
  codAvailable: boolean;
  prepaidAvailable: boolean;
  city?: string;
  state?: string;
  remarks?: string;
  error?: string;
}

export interface DelhiveryShipmentInput {
  orderId: string;
  customerName: string;
  phone: string;
  address: string;
  pinCode: string;
  city: string;
  state: string;
  paymentMode: 'Prepaid' | 'COD';
  totalAmount: number;
  codAmount?: number;
  weightGrams?: number;
  productsDesc?: string;
  quantity?: number;
  pickupLocation?: string;
}

function getDelhiveryConfig() {
  const enabled = String(process.env.DELHIVERY_ENABLED || 'false').trim().toLowerCase() === 'true';
  const token = String(process.env.DELHIVERY_API_TOKEN || '').trim();
  const env = String(process.env.DELHIVERY_ENV || 'production').trim().toLowerCase();
  const pickupLocation = String(process.env.DELHIVERY_PICKUP_LOCATION || 'GIRIRAJ CITY GARMENTS B2C').trim();
  const baseUrl =
    env === 'staging' || env === 'sandbox'
      ? 'https://staging-express.delhivery.com'
      : 'https://track.delhivery.com';
  return { enabled, token, env, pickupLocation, baseUrl, configured: Boolean(token) };
}

export function getDelhiveryPublicStatus() {
  const cfg = getDelhiveryConfig();
  return {
    enabled: cfg.enabled,
    configured: cfg.configured,
    env: cfg.env,
    pickupLocation: cfg.pickupLocation,
  };
}

export async function checkDelhiveryServiceability(pinCode: string): Promise<DelhiveryServiceabilityResult> {
  const cleanPin = String(pinCode || '').replace(/\D/g, '').slice(0, 6);
  const cfg = getDelhiveryConfig();
  if (cleanPin.length !== 6) {
    return {
      ok: false,
      configured: cfg.configured,
      pinCode: cleanPin,
      serviceable: false,
      codAvailable: false,
      prepaidAvailable: false,
      error: 'Please enter a valid 6-digit Indian PIN code.',
    };
  }
  if (!cfg.enabled) {
    return {
      ok: false,
      configured: cfg.configured,
      pinCode: cleanPin,
      serviceable: false,
      codAvailable: false,
      prepaidAvailable: false,
      error: 'Delhivery shipping integration is temporarily disabled.',
    };
  }
  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      pinCode: cleanPin,
      serviceable: false,
      codAvailable: false,
      prepaidAvailable: false,
      error: 'Delhivery API token is not configured on the server.',
    };
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(cleanPin)}`, {
      headers: {
        Authorization: `Token ${cfg.token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        configured: true,
        pinCode: cleanPin,
        serviceable: false,
        codAvailable: false,
        prepaidAvailable: false,
        error: data?.message || `Delhivery API returned HTTP ${res.status}`,
      };
    }

    const postal = data?.delivery_codes?.[0]?.postal_code;
    if (!postal) {
      return {
        ok: true,
        configured: true,
        pinCode: cleanPin,
        serviceable: false,
        codAvailable: false,
        prepaidAvailable: false,
        remarks: 'PIN code not serviceable by Delhivery.',
      };
    }

    const codAvailable = String(postal.cod || '').toUpperCase() === 'Y';
    const prepaidAvailable = String(postal.pre_paid || '').toUpperCase() === 'Y';
    const serviceable = codAvailable || prepaidAvailable;

    return {
      ok: true,
      configured: true,
      pinCode: cleanPin,
      serviceable,
      codAvailable,
      prepaidAvailable,
      city: postal.city || '',
      state: postal.state_code || '',
      remarks: postal.remarks || (serviceable ? 'Serviceable via Delhivery' : 'Not serviceable'),
    };
  } catch (err: any) {
    return {
      ok: false,
      configured: true,
      pinCode: cleanPin,
      serviceable: false,
      codAvailable: false,
      prepaidAvailable: false,
      error: err?.message || 'Failed to reach Delhivery serviceability API',
    };
  }
}

export async function createDelhiveryShipment(input: DelhiveryShipmentInput) {
  const cfg = getDelhiveryConfig();
  if (!cfg.enabled) {
    return { ok: false, error: 'Delhivery shipping integration is temporarily disabled.' };
  }
  if (!cfg.configured) {
    return { ok: false, error: 'Delhivery API token is not configured on the server.' };
  }

  const payload = {
    shipments: [
      {
        name: String(input.customerName || 'Customer').trim(),
        add: String(input.address || '').trim(),
        pin: String(input.pinCode || '').replace(/\D/g, '').slice(0, 6),
        city: String(input.city || '').trim(),
        state: String(input.state || '').trim(),
        country: 'India',
        phone: String(input.phone || '').replace(/\D/g, '').slice(-10),
        order: String(input.orderId || '').trim(),
        payment_mode: input.paymentMode === 'COD' ? 'COD' : 'Prepaid',
        products_desc: String(input.productsDesc || 'Indian Ethnic Garments').slice(0, 200),
        cod_amount: input.paymentMode === 'COD' ? String(Math.round(Number(input.codAmount ?? input.totalAmount ?? 0))) : '0',
        total_amount: String(Math.round(Number(input.totalAmount ?? 0))),
        quantity: String(Math.max(1, Number(input.quantity || 1))),
        weight: String(Math.max(100, Number(input.weightGrams || 500))),
        shipping_mode: 'Surface',
      },
    ],
    pickup_location: {
      name: String(input.pickupLocation || cfg.pickupLocation).trim(),
    },
  };

  try {
    const body = `format=json&data=${encodeURIComponent(JSON.stringify(payload))}`;
    const res = await fetch(`${cfg.baseUrl}/api/cmu/create.json`, {
      method: 'POST',
      headers: {
        Authorization: `Token ${cfg.token}`,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
      signal: AbortSignal.timeout(12000),
    });

    const data: any = await res.json().catch(() => ({}));
    const pkg = Array.isArray(data?.packages) ? data.packages[0] : null;
    if (!res.ok || data?.success === false || (pkg && pkg.status === 'Fail')) {
      return {
        ok: false,
        error:
          pkg?.remarks?.join?.(', ') ||
          data?.rmk ||
          data?.error ||
          `Delhivery shipment creation failed (HTTP ${res.status})`,
        raw: data,
      };
    }

    return {
      ok: true,
      waybill: pkg?.waybill || data?.upload_wbn || '',
      status: pkg?.status || 'Success',
      remarks: pkg?.remarks || [],
      raw: data,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to create Delhivery shipment' };
  }
}

export async function trackDelhiveryWaybill(waybill: string) {
  const cfg = getDelhiveryConfig();
  const cleanWbn = String(waybill || '').trim();
  if (!cfg.enabled) {
    return { ok: false, error: 'Delhivery shipping integration is temporarily disabled.' };
  }
  if (!cfg.configured) {
    return { ok: false, error: 'Delhivery API token is not configured on the server.' };
  }
  if (!cleanWbn) {
    return { ok: false, error: 'Waybill (AWB) number is required.' };
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/api/v1/packages/json/?waybill=${encodeURIComponent(cleanWbn)}`, {
      headers: {
        Authorization: `Token ${cfg.token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.Error || `Delhivery tracking returned HTTP ${res.status}` };
    }
    const shipment = data?.ShipmentData?.[0]?.Shipment || null;
    if (!shipment) {
      return { ok: false, error: 'No tracking record found for this AWB number.' };
    }
    return {
      ok: true,
      waybill: cleanWbn,
      status: shipment.Status?.Status || '',
      statusLocation: shipment.Status?.StatusLocation || '',
      statusDateTime: shipment.Status?.StatusDateTime || '',
      instructions: shipment.Status?.Instructions || '',
      origin: shipment.Origin || '',
      destination: shipment.Destination || '',
      scans: Array.isArray(shipment.Scans)
        ? shipment.Scans.map((s: any) => ({
            status: s?.ScanDetail?.Scan || '',
            location: s?.ScanDetail?.ScannedLocation || '',
            time: s?.ScanDetail?.ScanDateTime || '',
            instructions: s?.ScanDetail?.Instructions || '',
          }))
        : [],
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to fetch Delhivery tracking' };
  }
}

export async function getDelhiveryPackingSlip(waybill: string) {
  const cfg = getDelhiveryConfig();
  const cleanWbn = String(waybill || '').trim();
  if (!cfg.enabled) {
    return { ok: false, error: 'Delhivery shipping integration is temporarily disabled.' };
  }
  if (!cfg.configured) {
    return { ok: false, error: 'Delhivery API token is not configured on the server.' };
  }
  if (!cleanWbn) {
    return { ok: false, error: 'Waybill (AWB) number is required.' };
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/api/p/packing_slip?wbns=${encodeURIComponent(cleanWbn)}&pdf=true`, {
      headers: {
        Authorization: `Token ${cfg.token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: `Delhivery label request failed (HTTP ${res.status})` };
    }
    return { ok: true, packages: data?.packages || [], raw: data };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to fetch Delhivery packing slip' };
  }
}
