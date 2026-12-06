import { Router } from 'express';
import { registerCustomerAuthRoutes } from './customer/customerAuthRoutes';
import { registerCustomerAccountRoutes } from './customer/customerAccountRoutes';
import { registerCartRoutes } from './customer/cartRoutes';
import { registerCheckoutRoutes } from './customer/checkoutRoutes';
import { registerPaymentRoutes } from './customer/paymentRoutes';

/**
 * Modular orchestrator preserving all customer auth, account, cart, checkout, and payment endpoints.
 */
export function createCustomerAuthCheckoutRouter(isDbConnected: () => boolean): Router {
  const router = Router();
  registerCustomerAuthRoutes(router, isDbConnected);
  registerCustomerAccountRoutes(router, isDbConnected);
  registerCartRoutes(router, isDbConnected);
  registerCheckoutRoutes(router, isDbConnected);
  registerPaymentRoutes(router, isDbConnected);
  return router;
}
