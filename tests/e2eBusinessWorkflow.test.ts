import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../server/index';
import { CustomerModel } from '../server/models/Customer';
import { OrderModel } from '../server/models/Order';
import { ProductionJobModel } from '../server/models/ProductionJob';
import { PaymentModel } from '../server/models/Payment';
import { UserModel } from '../server/models/User';
import { hashPassword } from '../server/middleware/auth';

let staffCookie: string[];

describe('Complete Business Workflow E2E (Isolated Test DB)', () => {
  beforeAll(async () => {
    const testUri = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017/giriraj_erp_e2e_test';
    await mongoose.connect(testUri);
    await mongoose.connection.dropDatabase();

    // Seed an admin/staff user for authenticated API calls
    await UserModel.create({
      id: 'USR-ADMIN-TEST',
      username: 'testadmin',
      name: 'Test Admin',
      passwordHash: hashPassword('TestPass123!'),
      role: 'ADMIN',
      isActive: true,
    });

    // Seed Customer S552
    await CustomerModel.create({
      id: 'S552',
      name: 'Sangeetha R',
      mobile: '9876543210',
      phoneNumbers: ['9876543210'],
      preferredUnit: 'inches',
      measurements: {
        shoulder: 14.5,
        upperChest: 36,
        lowerChest: 34,
        upperHip: 38,
        lowerHip: 40,
        waist: 30,
        seating: 39,
        bodyHeight: 54,
        bottomHeight: 38,
        sleeveCategory: 'S4',
        armhole: 16,
      },
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'testadmin', password: 'TestPass123!' });
    expect(loginRes.status).toBe(200);
    staffCookie = loginRes.headers['set-cookie'];
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('executes full 17-step business workflow for Customer S552 and Order 221026', async () => {
    // 1 & 2. Customer selection & master measurement retrieval
    const cust = await CustomerModel.findOne({ id: 'S552' });
    expect(cust).toBeTruthy();
    expect(cust?.name).toBe('Sangeetha R');
    expect(cust?.measurements?.waist).toBe(30);

    // 3, 4, 5, 6, 8. Order item creation, conversionRecords, bottomWearRecords, billing, confirmation
    const orderPayload = {
      id: '221026',
      customerId: 'S552',
      customerName: 'Sangeetha R',
      dueDate: '2026-11-30',
      priority: 'Normal',
      status: 'Confirmed',
      orderStatus: 'CONFIRMED',
      garmentQuantities: [
        { id: 'g-1', category: 'Blouse', label: 'Blouse & Saree', quantity: 2 },
        { id: 'g-2', category: 'Chudidhar', label: 'Chudidhar', quantity: 3 },
        { id: 'g-3', category: 'Anarkali', label: 'Anarkali', quantity: 1 },
        { id: 'g-4', category: 'Bottoms / Pants', label: 'Pant Type', quantity: 2 },
      ],
      measurements: cust?.measurements,
      conversionRecords: {
        'Blouse & Saree': { chest: 37.5, waist: 31 },
        Chudidhar: { chest: 38, waist: 32, length: 42 },
        Anarkali: { chest: 38, length: 52 },
        'Pant Type': { waist: 31, seating: 40, bottomHeight: 38 },
      },
      bottomWearRecords: [
        {
          type: 'Pant Type',
          quantity: 2,
          measurements: { waist: 30, seating: 39, bottomHeight: 38 },
          convertedMeasurements: { waist: 31, seating: 40, bottomHeight: 38 },
        },
      ],
      billing: {
        items: [],
        additionalCharges: {
          stitchingCharges: 4500,
          materialCharges: 500,
          designCharges: 0,
          otherCharges: 0,
          discount: 0,
        },
        subtotal: 5000,
        grandTotal: 5000,
        advanceAmount: 2000,
        amountPaid: 0,
        balanceAmount: 5000,
        paymentStatus: 'UNPAID',
      },
    };

    const confirmRes = await request(app)
      .post('/api/orders')
      .set('Cookie', staffCookie)
      .send(orderPayload);

    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.id).toBe('221026');
    expect(confirmRes.body.productionJobs).toHaveLength(4);

    // 9. Verify ProductionJob records & idempotency on retry
    const retryRes = await request(app)
      .post('/api/orders')
      .set('Cookie', staffCookie)
      .send(orderPayload);
    expect(retryRes.status).toBe(201);

    const jobsInDb = await ProductionJobModel.find({ orderId: '221026' }).sort({ jobId: 1 });
    expect(jobsInDb).toHaveLength(4);
    expect(jobsInDb.map((j) => j.jobId).sort()).toEqual([
      'A-221026',
      'B-221026',
      'C-221026',
      'P-221026',
    ]);

    // 7. Advance payment recording
    const payRes = await request(app)
      .post('/api/payments')
      .set('Cookie', staffCookie)
      .send({
        orderId: '221026',
        customerId: 'S552',
        customerName: 'Sangeetha R',
        amount: 2000,
        paymentMethod: 'UPI',
        paymentType: 'ADVANCE',
        referenceNumber: 'ADV-221026-2000-UPI',
      });
    expect([200, 201]).toContain(payRes.status);

    // 10. Cutting assignment (B-221026 only)
    const cutRes = await request(app)
      .patch('/api/production-jobs/B-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'AWAITING_STITCHING',
        assignedDepartment: 'STITCHING',
        assignedEmployee: 'Master Raju',
        note: 'Cutting completed for Blouse',
      });
    expect(cutRes.status).toBe(200);
    expect(cutRes.body.productionStatus).toBe('AWAITING_STITCHING');

    // Verify C-221026 is still AWAITING_CUTTING (isolated per garment)
    const chudiJob = await ProductionJobModel.findOne({ jobId: 'C-221026' });
    expect(chudiJob?.productionStatus).toBe('AWAITING_CUTTING');

    // 11. Stitching (B-221026)
    const stitchRes = await request(app)
      .patch('/api/production-jobs/B-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'AWAITING_QC',
        assignedDepartment: 'QC',
        assignedEmployee: 'Tailor Priya',
      });
    expect(stitchRes.status).toBe(200);
    expect(stitchRes.body.productionStatus).toBe('AWAITING_QC');

    // 12 & 14. QC Approve & Dispatch (B-221026)
    const qcRes = await request(app)
      .patch('/api/production-jobs/B-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'QC_APPROVED',
        fulfillmentStatus: 'DISPATCHED',
        assignedDepartment: 'DISPATCH',
      });
    expect(qcRes.status).toBe(200);
    expect(qcRes.body.fulfillmentStatus).toBe('DISPATCHED');

    // 13. Rework on C-221026
    const reworkRes = await request(app)
      .patch('/api/production-jobs/C-221026')
      .set('Cookie', staffCookie)
      .send({
        productionStatus: 'REWORK',
        assignedDepartment: 'STITCHING',
        reworkEntry: {
          defectReason: 'Sleeve length 0.5 inch short',
          routedToDepartment: 'STITCHING',
        },
      });
    expect(reworkRes.status).toBe(200);
    expect(reworkRes.body.reworkHistory).toHaveLength(1);
    expect(reworkRes.body.reworkHistory[0].defectReason).toBe('Sleeve length 0.5 inch short');

    // 15 & 16. Order history & Print verification
    const savedOrder = await OrderModel.findOne({ id: '221026' });
    expect(savedOrder).toBeTruthy();
    expect(savedOrder?.conversionRecords?.['Blouse & Saree']).toEqual({ chest: 37.5, waist: 31 });
    expect(savedOrder?.bottomWearRecords).toHaveLength(1);

    // 17. Payment history
    const payments = await PaymentModel.find({ orderId: '221026' });
    expect(payments).toHaveLength(1);
    expect(payments[0].amount).toBe(2000);
  });
});
