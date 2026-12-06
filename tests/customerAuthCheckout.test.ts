import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { app, setTestDatabaseReadyOverride } from '../server/index';
import { getPrisma } from '../server/prisma';

const TEST_EMAIL = `custauth-${Date.now()}@girirajcitygarments.test`;
const TEST_PHONE = String(Math.floor(9100000000 + Math.random() * 899999999));
const STRONG_PW = 'Saree2026!Shop';
const PROD_ID = `CAC-PROD-${Date.now()}`;

describe('E-Commerce Customer Auth, Email OTP, PIN Serviceability, Cart Sync & Razorpay/COD', () => {
  let customerCookie = '';
  let createdOrderId = '';
  const prevRzpSecret = process.env.RAZORPAY_KEY_SECRET;

  beforeAll(async () => {
    setTestDatabaseReadyOverride(true);
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_for_vitest';
    const prisma = getPrisma();
    await prisma.catalogProduct.create({
      data: {
        productId: PROD_ID,
        sku: `CAC-SKU-${Date.now()}`,
        name: 'Auth Checkout Test Kurthi',
        categoryName: 'Kurthi',
        description: 'Published test kurthi',
        price: 1999,
        availability: 'IN_STOCK',
        publicationStatus: 'PUBLISHED',
        isActive: true,
        customizable: false,
        mainImage: '/assets/fashion/categories/cat-kurthi.webp',
      },
    });
  });

  afterAll(async () => {
    process.env.RAZORPAY_KEY_SECRET = prevRzpSecret;
    const prisma = getPrisma();
    if (createdOrderId) {
      await prisma.commerceOrderItem.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
      await prisma.commercePayment.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
      await prisma.commerceOrder.deleteMany({ where: { orderId: createdOrderId } }).catch(() => {});
    }
    const cust = await prisma.commerceCustomer.findUnique({ where: { email: TEST_EMAIL } });
    if (cust) {
      await prisma.commerceCustomerHistory.deleteMany({ where: { customerId: cust.customerId } }).catch(() => {});
      await prisma.commerceCustomerPhone.deleteMany({ where: { customerId: cust.customerId } }).catch(() => {});
      await prisma.commerceCustomerAddress.deleteMany({ where: { customerId: cust.customerId } }).catch(() => {});
      await prisma.siteContent.deleteMany({ where: { key: `CUSTOMER_CART_${cust.customerId}` } }).catch(() => {});
      await prisma.commerceCustomer.deleteMany({ where: { customerId: cust.customerId } }).catch(() => {});
    }
    await prisma.catalogProduct.deleteMany({ where: { productId: PROD_ID } }).catch(() => {});
    setTestDatabaseReadyOverride(null);
  });

  it('rejects weak passwords and registers + verifies Email OTP + sets HttpOnly session cookie', async () => {
    const weak = await request(app).post('/api/auth/register').send({
      firstName: 'Diya',
      lastName: 'Patel',
      primaryPhone: TEST_PHONE,
      email: TEST_EMAIL,
      password: 'weak',
      confirmPassword: 'weak',
    });
    expect(weak.status).toBe(400);

    const reg = await request(app).post('/api/auth/register').send({
      firstName: 'Diya',
      lastName: 'Patel',
      primaryPhone: TEST_PHONE,
      email: TEST_EMAIL,
      password: STRONG_PW,
      confirmPassword: STRONG_PW,
    });
    expect(reg.status).toBe(201);
    expect(reg.body.otpRequired).toBe(true);
    const otp = reg.body.otpForTestOnly;
    expect(otp).toMatch(/^\d{6}$/);

    const badOtp = await request(app).post('/api/auth/verify-email').send({ email: TEST_EMAIL, otp: '000000' });
    expect(badOtp.status).toBe(400);

    const ver = await request(app).post('/api/auth/verify-email').send({ email: TEST_EMAIL, otp });
    expect(ver.status).toBe(200);
    expect(ver.body.customer.email).toBe(TEST_EMAIL);
    expect(ver.body.customer.passwordHash).toBeUndefined();
    const cookies = ver.headers['set-cookie'] || [];
    expect(cookies.some((c: string) => c.includes('HttpOnly'))).toBe(true);
    customerCookie = cookies[0];
  }, 15000);

  it('authenticates via Email + Password + Login OTP and supports cross-device cart sync', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: TEST_EMAIL, password: STRONG_PW });
    // Resend cooldown (60s) may apply right after register OTP if same purpose; LOGIN is separate key so it succeeds!
    expect(loginRes.status).toBe(200);
    const loginOtp = loginRes.body.otpForTestOnly;
    expect(loginOtp).toMatch(/^\d{6}$/);

    const verLogin = await request(app)
      .post('/api/auth/verify-login-otp')
      .send({ email: TEST_EMAIL, otp: loginOtp, rememberMe: true });
    expect(verLogin.status).toBe(200);
    customerCookie = (verLogin.headers['set-cookie'] || [])[0] || customerCookie;

    // Cross-device cart add & retrieve
    const addCart = await request(app)
      .post('/api/cart/items')
      .set('Cookie', customerCookie)
      .send({ productId: PROD_ID, size: 'M', color: 'Crimson', quantity: 2 });
    expect(addCart.status).toBe(201);

    const getCart = await request(app).get('/api/cart').set('Cookie', customerCookie);
    expect(getCart.status).toBe(200);
    expect(getCart.body.items.length).toBe(1);
    expect(getCart.body.items[0].quantity).toBe(2);
  });

  it('checks PIN serviceability, blocks unserviceable PINs & disabled COD, and verifies Razorpay signature idempotently', async () => {
    const okPin = await request(app).post('/api/serviceability/check').send({ pinCode: '600001' });
    expect(okPin.status).toBe(200);
    expect(okPin.body.serviceable).toBe(true);
    expect(okPin.body.message).toBe('Great! Delivery is available in your area.');

    const badPin = await request(app).post('/api/serviceability/check').send({ pinCode: '999999' });
    expect(badPin.status).toBe(200);
    expect(badPin.body.serviceable).toBe(false);
    expect(badPin.body.message).toBe('Sorry! We currently do not deliver to this PIN code.');

    const codBlocked = await request(app).post('/api/checkout/create-order').send({
      paymentMethod: 'COD',
      customerName: 'Diya Patel',
      primaryPhone: TEST_PHONE,
      pinCode: '600001',
      items: [{ productId: PROD_ID, quantity: 1 }],
    });
    expect(codBlocked.status).toBe(403);

    // Razorpay signature verification + idempotent order creation
    const rzpOrderId = `order_test_${Date.now()}`;
    const rzpPaymentId = `pay_test_${Date.now()}`;
    const sig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const badSig = await request(app).post('/api/payment/verify').send({
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: rzpPaymentId,
      razorpay_signature: 'invalid_sig',
    });
    expect(badSig.status).toBe(400);

    const verifyRes = await request(app).post('/api/payment/verify').send({
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: rzpPaymentId,
      razorpay_signature: sig,
      customerName: 'Diya Patel',
      primaryPhone: TEST_PHONE,
      email: TEST_EMAIL,
      pinCode: '600001',
      deliveryAddress: '10 Anna Salai, Chennai - 600001',
      items: [{ productId: PROD_ID, size: 'M', color: 'Crimson', quantity: 1 }],
    });
    expect(verifyRes.status).toBe(201);
    expect(verifyRes.body.paymentStatus).toBe('PAID');
    expect(verifyRes.body.orderId).toMatch(/^ONL-/);
    createdOrderId = verifyRes.body.orderId;

    // Duplicate payment callback deduplicated
    const dupRes = await request(app).post('/api/payment/verify').send({
      razorpay_order_id: rzpOrderId,
      razorpay_payment_id: rzpPaymentId,
      razorpay_signature: sig,
    });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.deduplicated).toBe(true);
    expect(dupRes.body.orderId).toBe(createdOrderId);
  });

  it('supports mobile-number login email-OTP fallback and staff integration status check', async () => {
    const bcrypt = (await import('bcryptjs')).default;
    const mPhone = `9333${Date.now().toString().slice(-6)}`;
    const mEmail = `cac-mobile-${Date.now()}@example.com`;
    const mCustId = `CC-MOB-${Date.now()}`;
    await getPrisma().commerceCustomer.create({
      data: {
        customerId: mCustId,
        customerName: 'Mobile Login Tester',
        primaryPhone: mPhone,
        email: mEmail,
        passwordHash: await bcrypt.hash(STRONG_PW, 10),
        isActive: true,
      },
    });
    try {
      const mobileLogin = await request(app).post('/api/auth/login').send({
        mobile: mPhone,
        password: STRONG_PW,
      });
      expect(mobileLogin.status).toBe(200);
      expect(mobileLogin.body.otpRequired).toBe(true);
      expect(mobileLogin.body.email).toBe(mEmail);
      expect(mobileLogin.body.deliveryChannel).toBe('EMAIL_FOR_MOBILE');
    } finally {
      await getPrisma().commerceCustomer.deleteMany({ where: { customerId: mCustId } }).catch(() => {});
    }

    const unauthInt = await request(app).get('/api/erp/integrations/status');
    expect(unauthInt.status).toBe(401);

    const { signAuthToken } = await import('../server/middleware/auth');
    const staffToken = signAuthToken({
      userId: 'USR-INT-CHK',
      username: 'int_admin',
      fullName: 'Integration Admin',
      role: 'SUPER_ADMIN',
      branchIds: ['BR-001'],
      tokenVersion: 1,
    });
    const staffInt = await request(app)
      .get('/api/erp/integrations/status')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffInt.status).toBe(200);
    expect(staffInt.body.smtp).toBeDefined();
    expect(staffInt.body.razorpay).toBeDefined();
    expect(staffInt.body.whatsapp).toBeDefined();
    expect(staffInt.body.sms).toBeDefined();
  }, 15000);

  it('persists customer addresses (BigInt id serialized), returns customer orders, and updates password', async () => {
    const addAddr = await request(app)
      .post('/api/customer/addresses')
      .set('Cookie', customerCookie)
      .send({
        label: 'Home',
        doorNo: '14A',
        street: 'Anna Salai',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pinCode: '600001',
        isDefault: true,
      });
    expect(addAddr.status).toBe(201);
    expect(typeof addAddr.body.address.id).toBe('string');
    const addrId = addAddr.body.address.id;

    const listAddr = await request(app).get('/api/customer/addresses').set('Cookie', customerCookie);
    expect(listAddr.status).toBe(200);
    expect(listAddr.body.addresses.some((a: any) => a.id === addrId)).toBe(true);

    const ordRes = await request(app).get('/api/customer/orders').set('Cookie', customerCookie);
    expect(ordRes.status).toBe(200);
    expect(ordRes.body.orders.some((o: any) => o.orderId === createdOrderId)).toBe(true);

    const badPw = await request(app)
      .post('/api/customer/change-password')
      .set('Cookie', customerCookie)
      .send({ currentPassword: 'WrongPassword1!', newPassword: 'NewStrong@2026', confirmPassword: 'NewStrong@2026' });
    expect(badPw.status).toBe(401);

    const goodPw = await request(app)
      .post('/api/customer/change-password')
      .set('Cookie', customerCookie)
      .send({ currentPassword: STRONG_PW, newPassword: 'NewStrong@2026', confirmPassword: 'NewStrong@2026' });
    expect(goodPw.status).toBe(200);

    // Old session cookie captured before password change must be invalidated (tokenVersion mismatch)
    const staleProfile = await request(app).get('/api/customer/profile').set('Cookie', customerCookie);
    expect(staleProfile.status).toBe(401);

    // Fresh cookie returned by change-password succeeds
    const refreshedCookie = (goodPw.headers['set-cookie'] || [])[0];
    expect(refreshedCookie).toBeTruthy();

    const delAddr = await request(app).delete(`/api/customer/addresses/${addrId}`).set('Cookie', refreshedCookie);
    expect(delAddr.status).toBe(200);

    const freshProfile = await request(app).get('/api/customer/profile').set('Cookie', refreshedCookie);
    expect(freshProfile.status).toBe(200);

    // Guest cart merge deduplicates safely
    const mergeRes = await request(app)
      .post('/api/cart/merge')
      .set('Cookie', refreshedCookie)
      .send({ items: [{ productId: PROD_ID, size: 'M', color: 'Crimson', quantity: 3 }] });
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.items.find((i: any) => i.productId === PROD_ID)?.quantity).toBe(3);

    // Cross-customer ownership check: another customer cannot delete or see first customer's data
    const { signAuthToken } = await import('../server/middleware/auth');
    const otherCustToken = signAuthToken({
      userId: 'CC-OTHER-OWNER',
      customerId: 'CC-OTHER-OWNER',
      username: 'other@example.com',
      fullName: 'Other Customer',
      role: 'CUSTOMER',
      branchIds: [],
      tokenVersion: 1,
    });
    const otherAddr = await request(app)
      .post('/api/customer/addresses')
      .set('Cookie', refreshedCookie)
      .send({ label: 'Work', addressLine1: '10 Mount Rd', city: 'Chennai', state: 'Tamil Nadu', pinCode: '600001' });
    const protectedId = otherAddr.body.address.id;
    const crossDel = await request(app)
      .delete(`/api/customer/addresses/${protectedId}`)
      .set('Authorization', `Bearer ${otherCustToken}`);
    expect([401, 403, 404]).toContain(crossDel.status);

    // Invalid & malformed PIN serviceability checks
    const badPin = await request(app).post('/api/serviceability/check').send({ pinCode: '123' });
    expect(badPin.status).toBe(400);
    const missingPin = await request(app).post('/api/serviceability/check').send({});
    expect(missingPin.status).toBe(400);
  }, 15000);
});
