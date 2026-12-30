import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';
import { signAuthToken } from '../server/middleware/auth';
import { parsePublicRoute } from '../src/utils/seoConfig';

const TEST_PHONE = '9898989891';
const TEST_CUST_ID = `CC-PH3-${Date.now()}`;
const OTHER_CUST_ID = `CC-PH3-OTH-${Date.now()}`;

describe('Phase 3 — Custom Tailoring, Measurement Versioning, Appointments & Quotations (Payment On Hold)', () => {
  let staffToken = '';
  let customerToken = '';
  let otherCustomerToken = '';
  let createdRequestId = '';

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    const prisma = getPrisma();
    staffToken = signAuthToken({
      staffId: 'PH3-STAFF-1',
      name: 'Phase 3 Commerce Staff',
      role: 'COMMERCE_SUPER_ADMIN',
      workspace: 'COMMERCE',
    });
    await prisma.commerceCustomer.upsert({
      where: { primaryPhone: TEST_PHONE },
      update: { isActive: true },
      create: {
        customerId: TEST_CUST_ID,
        customerName: 'Meera Nair',
        primaryPhone: TEST_PHONE,
        isActive: true,
        tokenVersion: 1,
      },
    });
    const custRow = await prisma.commerceCustomer.findUnique({ where: { primaryPhone: TEST_PHONE } });
    customerToken = signAuthToken({
      userId: custRow!.customerId,
      username: TEST_PHONE,
      fullName: 'Meera Nair',
      role: 'CUSTOMER',
      branchIds: [],
      customerId: custRow!.customerId,
      tokenVersion: custRow!.tokenVersion,
    });
    await prisma.commerceCustomer.upsert({
      where: { primaryPhone: '9000000000' },
      update: { isActive: true },
      create: {
        customerId: OTHER_CUST_ID,
        customerName: 'Other Customer',
        primaryPhone: '9000000000',
        isActive: true,
        tokenVersion: 1,
      },
    });
    const otherRow = await prisma.commerceCustomer.findUnique({ where: { primaryPhone: '9000000000' } });
    otherCustomerToken = signAuthToken({
      userId: otherRow!.customerId,
      username: '9000000000',
      fullName: 'Other Customer',
      role: 'CUSTOMER',
      branchIds: [],
      customerId: otherRow!.customerId,
      tokenVersion: otherRow!.tokenVersion,
    });
  });

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.siteContent.deleteMany({ where: { key: `MEAS_PROFILES_${TEST_PHONE}` } });
    await prisma.commerceCustomer.deleteMany({ where: { customerId: { in: [TEST_CUST_ID, OTHER_CUST_ID] } } }).catch(() => {});
    // Clean up test tailoring requests and appointments from the shared SiteContent lists
    const reqRow = await prisma.siteContent.findUnique({ where: { key: 'COMMERCE_TAILORING_REQUESTS' } });
    if (reqRow && Array.isArray(reqRow.dataJson)) {
      const cleaned = (reqRow.dataJson as any[]).filter((r) => r.phone !== TEST_PHONE);
      await prisma.siteContent.update({ where: { key: 'COMMERCE_TAILORING_REQUESTS' }, data: { dataJson: cleaned } });
    }
    const apptRow = await prisma.siteContent.findUnique({ where: { key: 'TAILORING_APPOINTMENTS_ALL' } });
    if (apptRow && Array.isArray(apptRow.dataJson)) {
      const cleaned = (apptRow.dataJson as any[]).filter((a) => a.phone !== TEST_PHONE);
      await prisma.siteContent.update({ where: { key: 'TAILORING_APPOINTMENTS_ALL' }, data: { dataJson: cleaned } });
    }
    setTestDatabaseReadyOverride(null);
  });

  it('resolves Phase 3 tailoring, appointment, and request routes', () => {
    expect(parsePublicRoute('/custom-tailoring').page).toBe('TAILORING');
    expect(parsePublicRoute('/custom-tailoring/appointment')).toEqual({
      page: 'TAILORING',
      tailoringStep: 'appointment',
    });
    expect(parsePublicRoute('/account/tailoring-requests/TRQ-123')).toEqual({
      page: 'ACCOUNT',
      accountSection: 'tailoring-requests',
      orderId: 'TRQ-123',
    });
  });

  it('validates and versions customer measurement profiles without overwriting prior versions', async () => {
    const unauthRes = await request(app)
      .post('/api/public/tailoring/measurements')
      .send({ phone: TEST_PHONE, garmentType: 'Blouse', unit: 'in', values: { chest: 36 } });
    expect(unauthRes.status).toBe(401);

    const badRes = await request(app)
      .post('/api/public/tailoring/measurements')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ phone: TEST_PHONE, garmentType: 'Blouse', unit: 'in', values: { chest: -5 } });
    expect(badRes.status).toBe(400);

    const v1Res = await request(app)
      .post('/api/public/tailoring/measurements')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        phone: TEST_PHONE,
        garmentType: 'Blouse',
        profileName: 'Festive Blouse Fit',
        unit: 'in',
        values: { chest: 36, waist: 30 },
      });
    expect(v1Res.status).toBe(201);
    expect(v1Res.body.profile.version).toBe(1);

    const v2Res = await request(app)
      .post('/api/public/tailoring/measurements')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        profileId: v1Res.body.profile.profileId,
        phone: TEST_PHONE,
        garmentType: 'Blouse',
        profileName: 'Festive Blouse Fit',
        unit: 'in',
        values: { chest: 36.5, waist: 30.5 },
      });
    expect(v2Res.status).toBe(200);
    expect(v2Res.body.profile.version).toBe(2);
    expect(v2Res.body.profile.versions.length).toBe(1);
    expect(v2Res.body.profile.versions[0].values.chest).toBe(36);
  });

  it('creates appointment request as REQUESTED and allows staff confirmation', async () => {
    const createRes = await request(app)
      .post('/api/public/tailoring/appointments')
      .send({
        customerName: 'Meera Nair',
        phone: TEST_PHONE,
        garmentType: 'Blouse',
        preferredDate: '2026-12-20',
        preferredTimeRange: 'Morning (10 AM - 1 PM)',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.appointment.status).toBe('REQUESTED');

    const unauth = await request(app)
      .patch(`/api/commerce/admin/appointments/${createRes.body.appointment.appointmentId}`)
      .send({ status: 'CONFIRMED' });
    expect(unauth.status).toBe(401);

    const staffRes = await request(app)
      .patch(`/api/commerce/admin/appointments/${createRes.body.appointment.appointmentId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'CONFIRMED' });
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.appointment.status).toBe('CONFIRMED');
  });

  it('submits tailoring request with idempotency, immutable snapshot, quotation versioning & approval (payment on hold)', async () => {
    const prisma = getPrisma();
    const beforeErpOrders = await prisma.order.count();
    const idemKey = `PH3-IDEM-${Date.now()}`;

    const reqRes = await request(app)
      .post('/api/public/tailoring/requests')
      .set('Idempotency-Key', idemKey)
      .send({
        customerName: 'Meera Nair',
        phone: TEST_PHONE,
        garmentType: 'Blouse',
        customisationMethod: 'CUSTOMISE_DESIGN',
        fabricSelection: { mode: 'GCG_FABRIC', name: 'Pure Silk' },
        measurementMethod: 'SAVED_PROFILE',
        measurementUnit: 'in',
        measurementSnapshot: { chest: 36, waist: 30 },
      });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.request.status).toBe('SUBMITTED');
    expect(reqRes.body.request.paymentStatus).toBe('PAYMENT_ON_HOLD');
    createdRequestId = reqRes.body.request.requestId;

    // Duplicate submission prevented
    const dupRes = await request(app)
      .post('/api/public/tailoring/requests')
      .set('Idempotency-Key', idemKey)
      .send({ customerName: 'Meera Nair', phone: TEST_PHONE, garmentType: 'Blouse' });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.deduplicated).toBe(true);
    expect(dupRes.body.request.requestId).toBe(createdRequestId);

    // Zero ERP orders created
    expect(await prisma.order.count()).toBe(beforeErpOrders);

    // Staff prepares quotation v1 then revises to v2
    const q1 = await request(app)
      .patch(`/api/commerce/admin/tailoring-requests/${createdRequestId}/quotation`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ stitchingCharge: 1200, fabricCharge: 800, customisationCharge: 300 });
    expect(q1.status).toBe(200);
    expect(q1.body.request.status).toBe('QUOTED');
    expect(q1.body.request.activeQuotation.totalQuotation).toBe(2300);

    const q2 = await request(app)
      .patch(`/api/commerce/admin/tailoring-requests/${createdRequestId}/quotation`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ stitchingCharge: 1100, fabricCharge: 800, customisationCharge: 250 });
    expect(q2.status).toBe(200);
    expect(q2.body.request.quotationVersions.length).toBe(2);
    expect(q2.body.request.activeQuotation.totalQuotation).toBe(2150);

    // Unauthenticated blocked with 401; wrong customer session blocked with 403
    const unauthQuote = await request(app)
      .post(`/api/public/tailoring/requests/${createdRequestId}/quotation-action`)
      .send({ action: 'APPROVE', phone: TEST_PHONE });
    expect(unauthQuote.status).toBe(401);

    const forbidden = await request(app)
      .post(`/api/public/tailoring/requests/${createdRequestId}/quotation-action`)
      .set('Authorization', `Bearer ${otherCustomerToken}`)
      .send({ action: 'APPROVE', phone: '9000000000' });
    expect(forbidden.status).toBe(403);

    // Customer approves quotation -> APPROVED_AWAITING_PAYMENT (PAYMENT_ON_HOLD)
    const approveRes = await request(app)
      .post(`/api/public/tailoring/requests/${createdRequestId}/quotation-action`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ action: 'APPROVE', phone: TEST_PHONE });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.request.status).toBe('APPROVED_AWAITING_PAYMENT');
    expect(approveRes.body.request.paymentStatus).toBe('PAYMENT_ON_HOLD');
  });
});
