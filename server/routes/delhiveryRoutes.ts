import { Router, Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { requireCommerceOrErpStaff } from '../middleware/commerceAuth';
import {
  getDelhiveryPublicStatus,
  checkDelhiveryServiceability,
  createDelhiveryShipment,
  trackDelhiveryWaybill,
  getDelhiveryPackingSlip,
} from '../services/delhiveryService';

export function createDelhiveryRouter() {
  const router = Router();

  router.get('/status', requireCommerceOrErpStaff, (_req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ ok: true, ...getDelhiveryPublicStatus() });
  });

  router.get('/serviceability', async (req: Request, res: Response) => {
    const pin = String(req.query.pin || req.query.pincode || '').trim();
    const result = await checkDelhiveryServiceability(pin);
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.get('/track/:waybill', async (req: Request, res: Response) => {
    const waybill = String(req.params.waybill || '').trim();
    const result = await trackDelhiveryWaybill(waybill);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(result.ok ? 200 : 404).json(result);
  });

  router.post('/create-shipment', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const body = req.body || {};
    if (!body.orderId || !body.customerName || !body.phone || !body.address || !body.pinCode) {
      return res.status(400).json({
        ok: false,
        error: 'orderId, customerName, phone, address, and pinCode are required.',
      });
    }
    const result = await createDelhiveryShipment({
      orderId: String(body.orderId),
      customerName: String(body.customerName),
      phone: String(body.phone),
      address: String(body.address),
      pinCode: String(body.pinCode),
      city: String(body.city || ''),
      state: String(body.state || ''),
      paymentMode: body.paymentMode === 'COD' ? 'COD' : 'Prepaid',
      totalAmount: Number(body.totalAmount || 0),
      codAmount: body.codAmount !== undefined ? Number(body.codAmount) : undefined,
      weightGrams: body.weightGrams !== undefined ? Number(body.weightGrams) : 500,
      productsDesc: body.productsDesc ? String(body.productsDesc) : undefined,
      quantity: body.quantity !== undefined ? Number(body.quantity) : 1,
      pickupLocation: body.pickupLocation ? String(body.pickupLocation) : undefined,
    });
    return res.status(result.ok ? 200 : 400).json(result);
  });

  router.get('/label/:waybill', requireCommerceOrErpStaff, async (req: AuthenticatedRequest, res: Response) => {
    const waybill = String(req.params.waybill || '').trim();
    const result = await getDelhiveryPackingSlip(waybill);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.status(result.ok ? 200 : 400).json(result);
  });

  return router;
}
