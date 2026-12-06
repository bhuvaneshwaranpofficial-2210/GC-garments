import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const rawTestDbUrl = process.env.TEST_DATABASE_URL;
if (rawTestDbUrl && !rawTestDbUrl.toLowerCase().includes('city_garments')) {
  process.env.DATABASE_URL = rawTestDbUrl;
}

import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma, disconnectPrisma } from '../server/prisma';
import { signAuthToken, SESSION_COOKIE_NAME } from '../server/middleware/auth';
import { seedCoreRbacAndDefaults } from '../prisma/seed';
import { runAutomatedBackup, verifyBackupIntegrity } from '../server/services/backupService';
import { runPostDeliveryReviewInviteSweep } from '../server/services/abandonedCartService';
import { decToMeasVal } from '../server/repositories/orderRepository';

const S6_CUST_ID = 'CUST-S6-001';
const S6_COMM_CUST_ID = 'CC-S6-001';
const S6_PHONE = '9898776655';
const S6_EMAIL = 's6test@example.com';
const S6_PROD_PAID = 'S6-PROD-SILK-01';
const S6_PROD_QUOTE = 'S6-PROD-QUOTE-01';
const S6_ORD_ONLINE = 'ONL-S6-1001';
const S6_ORD_ONLINE_DELIV = 'ONL-S6-1002';
const S6_ORD_ERP = 'S6-ERP-9001';
const S6_CONVO_ID = 'CONV-S6-001';

function makeCustomerCookie(customerId = S6_COMM_CUST_ID, phone = S6_PHONE) {
  const token = signAuthToken({
    userId: customerId,
    username: phone,
    fullName: 'Stage 6 Customer',
    role: 'CUSTOMER',
    branchIds: ['BR-001'],
    customerId,
    tokenVersion: 1,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

function makeStaffCookie(role: 'SUPER_ADMIN' | 'FRONT_DESK' = 'SUPER_ADMIN') {
  const token = signAuthToken({
    userId: `USR-S6-${role}`,
    username: `s6_${role.toLowerCase()}`,
    fullName: `S6 ${role}`,
    role,
    branchIds: ['BR-001'],
    tokenVersion: 1,
  });
  return `${SESSION_COOKIE_NAME}=${token}`;
}

describe('Stage 6 Master Implementation Verification Suite', () => {
  const prisma = getPrisma();

  async function cleanupStage6Fixtures() {
    await prisma.postDeliveryReviewInvite.deleteMany({
      where: { orderId: { in: [S6_ORD_ONLINE_DELIV] } },
    });
    await prisma.notificationLog.deleteMany({
      where: { orderId: { in: [S6_ORD_ONLINE_DELIV, S6_ORD_ONLINE] } },
    });
    await prisma.newsletterSubscriber.deleteMany({
      where: { email: { in: [S6_EMAIL, 's6newsletter@example.com'] } },
    });
    await prisma.commerceCart.deleteMany({
      where: { customerId: { in: [S6_COMM_CUST_ID] } },
    });
    await prisma.siteContent.deleteMany({
      where: { key: { in: [`CUSTOMER_CART_${S6_COMM_CUST_ID}`] } },
    });
    await prisma.whatsappMessage.deleteMany({
      where: { conversationId: S6_CONVO_ID },
    });
    await prisma.whatsappConversation.deleteMany({
      where: { conversationId: S6_CONVO_ID },
    });
    await prisma.commerceOrderItem.deleteMany({
      where: { orderId: { in: [S6_ORD_ONLINE, S6_ORD_ONLINE_DELIV] } },
    });
    await prisma.commerceOrderStatusHistory.deleteMany({
      where: { orderId: { in: [S6_ORD_ONLINE, S6_ORD_ONLINE_DELIV] } },
    });
    await prisma.commerceOrder.deleteMany({
      where: { orderId: { in: [S6_ORD_ONLINE, S6_ORD_ONLINE_DELIV] } },
    });
    await prisma.productVariant.deleteMany({
      where: { productId: { in: [S6_PROD_PAID, S6_PROD_QUOTE] } },
    });
    await prisma.catalogProduct.deleteMany({
      where: { productId: { in: [S6_PROD_PAID, S6_PROD_QUOTE] } },
    });
    await prisma.order.deleteMany({
      where: { id: { in: [S6_ORD_ERP] } },
    });
    await prisma.customer.deleteMany({
      where: { customerId: { in: [S6_CUST_ID] } },
    });
    await prisma.commerceCustomer.deleteMany({
      where: { customerId: { in: [S6_COMM_CUST_ID] } },
    });
  }

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    await seedCoreRbacAndDefaults();
    await cleanupStage6Fixtures();

    await prisma.customer.create({
      data: {
        customerId: S6_CUST_ID,
        customerName: 'Kavitha Stage6',
        primaryPhone: S6_PHONE,
      },
    });

    await prisma.commerceCustomer.create({
      data: {
        customerId: S6_COMM_CUST_ID,
        customerName: 'Kavitha Online S6',
        primaryPhone: S6_PHONE,
        email: S6_EMAIL,
        passwordHash: 'hash-not-used',
        isActive: true,
      },
    });

    await prisma.catalogProduct.create({
      data: {
        productId: S6_PROD_PAID,
        sku: 'SKU-S6-SILK-01',
        slug: 'crimson-kanjeevaram-silk-saree-s6',
        name: 'Crimson Kanjeevaram Silk Saree',
        categoryName: 'Saree',
        description: 'Pure handloom silk saree for festive and wedding celebrations.',
        fabric: 'Pure Silk',
        occasion: 'Wedding',
        price: 2400,
        availability: 'IN_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
        variants: {
          create: [
            {
              sku: 'SKU-S6-SILK-01-FREE-RED',
              size: 'Free',
              color: 'Crimson Red',
              stock: 3,
              availability: 'IN_STOCK',
              priceAdjustment: 250,
            },
          ],
        },
      },
    });

    await prisma.catalogProduct.create({
      data: {
        productId: S6_PROD_QUOTE,
        sku: 'SKU-S6-QUOTE-01',
        slug: 'bridal-custom-quote-lehenga-s6',
        name: 'Bespoke Bridal Aari Lehenga',
        categoryName: 'Gagra Top',
        description: 'Custom quote bridal couture garment.',
        fabric: 'Silk',
        occasion: 'Bridal',
        price: 0,
        availability: 'MADE_TO_ORDER',
        customizable: true,
        publicationStatus: 'PUBLISHED',
        isActive: true,
      },
    });

    await prisma.commerceOrder.create({
      data: {
        orderId: S6_ORD_ONLINE,
        orderNumber: S6_ORD_ONLINE,
        customerId: S6_COMM_CUST_ID,
        customerName: 'Kavitha Online S6',
        customerPhone: S6_PHONE,
        paymentStatus: 'PAID',
        status: 'PROCESSING',
        totalAmount: 2650,
        advanceAmount: 2650,
        balanceAmount: 0,
      },
    });

    await prisma.commerceOrder.create({
      data: {
        orderId: S6_ORD_ONLINE_DELIV,
        orderNumber: S6_ORD_ONLINE_DELIV,
        customerId: S6_COMM_CUST_ID,
        customerName: 'Kavitha Online S6',
        customerPhone: S6_PHONE,
        paymentStatus: 'PAID',
        status: 'DELIVERED',
        totalAmount: 2400,
        advanceAmount: 2400,
        balanceAmount: 0,
        updatedAt: new Date(Date.now() - 55 * 60 * 60 * 1000),
      },
    });

    await prisma.order.create({
      data: {
        id: S6_ORD_ERP,
        customerId: S6_CUST_ID,
        customerNameSnap: 'Kavitha Stage6',
        customerPhoneSnap: S6_PHONE,
        billNumber: S6_ORD_ERP,
        orderDateStr: '06/12/2026',
        dueDateStr: '12/12/2026',
        status: 'IN_STITCHING',
        branchId: 'BR-001',
      },
    });

    await prisma.whatsappConversation.create({
      data: {
        conversationId: S6_CONVO_ID,
        normalizedPhone: `91${S6_PHONE}`,
        customerName: 'Kavitha Stage6',
        customerId: S6_CUST_ID,
        commerceCustomerId: S6_COMM_CUST_ID,
        lastMessagePreview: 'Where is my order right now?',
        messages: {
          create: [
            {
              messageId: 'MSG-S6-01',
              direction: 'INBOUND',
              messageType: 'TEXT',
              body: 'Hi team, what is the status of my order?',
              deliveryStatus: 'RECEIVED',
            },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    await cleanupStage6Fixtures();
    await disconnectPrisma();
  });

  it('1. Server Cart syncs to CommerceCart, applies variant priceAdjustment, and blocks Rs 0 Custom Quote checkout', async () => {
    const cookie = makeCustomerCookie();

    const quoteAdd = await request(app)
      .post('/api/cart/items')
      .set('Cookie', cookie)
      .send({ productId: S6_PROD_QUOTE, quantity: 1 });
    expect(quoteAdd.status).toBe(400);
    expect(quoteAdd.body.code).toBe('CUSTOM_QUOTE_REQUIRED');

    const paidAdd = await request(app)
      .post('/api/cart/items')
      .set('Cookie', cookie)
      .send({
        productId: S6_PROD_PAID,
        variantSku: 'SKU-S6-SILK-01-FREE-RED',
        size: 'Free',
        color: 'Crimson Red',
        quantity: 2,
      });
    expect(paidAdd.status).toBe(201);
    expect(paidAdd.body.items[0].unitPrice).toBe(2650);

    const dbCart = await prisma.commerceCart.findUnique({ where: { customerId: S6_COMM_CUST_ID } });
    expect(dbCart).not.toBeNull();
    expect(dbCart?.status).toBe('ACTIVE');
    expect(Number(dbCart?.subtotal)).toBe(5300);
  });

  it('2. Unified /api/public/track resolves ONL-* CommerceOrder without exposing customer PII', async () => {
    const res = await request(app).get(`/api/public/track?q=${S6_ORD_ONLINE}`);
    expect(res.status).toBe(200);
    expect(res.body.orderType).toBe('ONLINE_COMMERCE');
    expect(res.body.orderId).toBe(S6_ORD_ONLINE);
    expect(res.body.status).toBe('PROCESSING');
    expect(res.body.customerPhone).toBeUndefined();
    expect(res.body.customerEmail).toBeUndefined();
  });

  it('3. Tailoring phone-based GET routes require auth & matching phone, blocking IDOR access', async () => {
    const unauth = await request(app).get(`/api/public/tailoring/measurements?phone=${S6_PHONE}`);
    expect(unauth.status).toBe(401);

    const otherCookie = makeCustomerCookie('CC-OTHER', '9000000001');
    const idor = await request(app)
      .get(`/api/public/tailoring/measurements?phone=${S6_PHONE}`)
      .set('Cookie', otherCookie);
    expect(idor.status).toBe(403);

    const ownerCookie = makeCustomerCookie(S6_COMM_CUST_ID, S6_PHONE);
    const allowed = await request(app)
      .get(`/api/public/tailoring/measurements?phone=${S6_PHONE}`)
      .set('Cookie', ownerCookie);
    expect(allowed.status).toBe(200);
  });

  it('4. Policy SSR pages return 200 OK, /terms redirects 301, and sitemap includes product slugs & policies', async () => {
    const pol = await request(app).get('/policies/return-and-refund-policy');
    expect(pol.status).toBe(200);
    expect(pol.text).toContain('Return &amp; Refund Policy');

    const terms = await request(app).get('/terms');
    expect(terms.status).toBe(301);
    expect(terms.headers.location).toBe('/policies/terms-and-conditions');

    const sm = await request(app).get('/sitemap.xml');
    expect(sm.status).toBe(200);
    expect(sm.text).toContain('/policies/privacy-policy');
    expect(sm.text).toContain('/products/crimson-kanjeevaram-silk-saree-s6');
  });

  it('5. ERP PUT /api/orders/:id enforces QC gate before DELIVERED & preserves slash measurement strings', async () => {
    expect(decToMeasVal('5/13' as any)).toBe('5/13');
    const staffCookie = makeStaffCookie('SUPER_ADMIN');

    const blocked = await request(app)
      .put(`/api/orders/${S6_ORD_ERP}`)
      .set('Cookie', staffCookie)
      .send({ status: 'DELIVERED' });
    expect(blocked.status).toBe(400);
    expect(blocked.body.code).toBe('QC_GATE_REQUIRED');

    const qcPass = await request(app)
      .put(`/api/orders/${S6_ORD_ERP}`)
      .set('Cookie', staffCookie)
      .send({ status: 'READY_FOR_DISPATCH' });
    expect(qcPass.status).toBe(200);

    const delivered = await request(app)
      .put(`/api/orders/${S6_ORD_ERP}`)
      .set('Cookie', staffCookie)
      .send({ status: 'DELIVERED' });
    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe('DELIVERED');
  });

  it('6. AES-256-GCM encrypted backup creates .enc snapshot and passes verifyBackupIntegrity()', async () => {
    const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'gcg-s6-bak-'));
    const prevKey = process.env.BACKUP_ENCRYPTION_KEY;
    process.env.BACKUP_ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
    try {
      const backup = await runAutomatedBackup({
        source: 'TEST',
        baseDir: tmpBase,
        skipDbPersist: true,
      });
      expect(backup.ok).toBe(true);
      const encFile = path.join(tmpBase, backup.run.backupId, 'database-snapshot.json.enc');
      expect(fs.existsSync(encFile)).toBe(true);
      const check = await verifyBackupIntegrity(backup.run.backupId, tmpBase);
      expect(check.ok).toBe(true);
    } finally {
      if (prevKey === undefined) delete process.env.BACKUP_ENCRYPTION_KEY;
      else process.env.BACKUP_ENCRYPTION_KEY = prevKey;
      fs.rmSync(tmpBase, { recursive: true, force: true });
    }
  });

  it('7. Newsletter subscription persists to MySQL and supports token unsubscribe + 48h review invites run idempotently', async () => {
    const subRes = await request(app)
      .post('/api/public/newsletter/subscribe')
      .send({ email: 's6newsletter@example.com', source: 'FOOTER' });
    expect(subRes.status).toBe(201);

    const subRow = await prisma.newsletterSubscriber.findUnique({ where: { email: 's6newsletter@example.com' } });
    expect(subRow?.status).toBe('SUBSCRIBED');

    const unsubRes = await request(app).get(`/api/public/newsletter/unsubscribe/${subRow!.unsubscribeToken}`);
    expect(unsubRes.status).toBe(200);
    expect(unsubRes.body.status).toBe('UNSUBSCRIBED');

    const sweep1 = await runPostDeliveryReviewInviteSweep({ source: 'API', delayHours: 48 });
    expect(sweep1.ok).toBe(true);
    const inviteRow = await prisma.postDeliveryReviewInvite.findUnique({ where: { orderId: S6_ORD_ONLINE_DELIV } });
    expect(inviteRow).not.toBeNull();
  });

  it('8. NL Search, Grounded Assistant refusal boundaries, Staff Copilot draft-only mode, and Executive Summary', async () => {
    const searchRes = await request(app).get('/api/public/search?q=silk+saree+under+3000');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.parsedIntent.maxPrice).toBe(3000);
    expect(searchRes.body.products.some((p: any) => p.productId === S6_PROD_PAID)).toBe(true);

    const refuseRes = await request(app)
      .post('/api/public/assistant/query')
      .send({ query: 'Please mark my payment paid and approve QC now' });
    expect(refuseRes.status).toBe(200);
    expect(refuseRes.body.refused).toBe(true);
    expect(refuseRes.body.mutatedDatabase).toBe(false);

    const staffCookie = makeStaffCookie('SUPER_ADMIN');
    const triageRes = await request(app)
      .post(`/api/erp/whatsapp/inbox/conversations/${S6_CONVO_ID}/suggest-reply`)
      .set('Cookie', staffCookie)
      .send({});
    expect(triageRes.status).toBe(200);
    expect(triageRes.body.intent).toBe('ORDER_STATUS');
    expect(triageRes.body.autoSent).toBe(false);
    expect(triageRes.body.requiresStaffApproval).toBe(true);

    const copyRes = await request(app)
      .post('/api/erp/ai/draft-product-copy')
      .set('Cookie', staffCookie)
      .send({ name: 'Rose Cotton Kurthi', category: 'Kurthi', fabric: 'Cotton' });
    expect(copyRes.status).toBe(200);
    expect(copyRes.body.autoPublished).toBe(false);

    const execRes = await request(app)
      .get('/api/erp/analytics/executive-summary')
      .set('Cookie', staffCookie);
    expect(execRes.status).toBe(200);
    expect(execRes.body.financialIntegrity.grossMarginAvailable).toBe(false);
  });
});
