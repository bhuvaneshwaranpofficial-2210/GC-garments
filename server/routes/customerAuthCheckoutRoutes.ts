import { Router } from 'express';
import { registerCustomerAuthRoutes } from './customer/customerAuthRoutes';
import { registerCustomerAccountRoutes } from './customer/customerAccountRoutes';
import { registerCartRoutes } from './customer/cartRoutes';
import { registerCheckoutRoutes } from './customer/checkoutRoutes';
import { registerPaymentRoutes } from './customer/paymentRoutes';
import { registerCouponRoutes } from './customer/couponRoutes';

/**
 * Modular orchestrator preserving all customer auth, account, cart, checkout, payment, and coupon endpoints.
 */
export function createCustomerAuthCheckoutRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  registerCustomerAuthRoutes(router, isDbConnected);
  registerCustomerAccountRoutes(router, isDbConnected);
  registerCartRoutes(router, isDbConnected);
  registerCheckoutRoutes(router, isDbConnected);
  registerPaymentRoutes(router, isDbConnected);
  registerCouponRoutes(router, isDbConnected);
  return router;
}
