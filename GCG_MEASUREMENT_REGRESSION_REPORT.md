# GCG Measurement Regression Report

- **Phase 1 Order Intake**: `BLOUSE` and `KURTHI` primary buttons, blouse models, 9 Top Wear + 12 Bottom Wear lists, custom garment types, and quantity summaries remain completely intact (`tests/orderIntakePhase1.test.ts` 3/3 unit tests pass).
- **Order Routing, Billing & Production**: `tests/orderCuttingTypeRouting.test.ts` unit tests pass (3/3); `Page1Customer.tsx`, `Page3BillingPayment.tsx`, and backend order/billing/production routes were untouched in Phase 2.
- **Database Safety**: Zero schema or migration changes required; existing customer `longDressMeasurements` and `order.measurements` records remain 100% compatible.
- **Database Integration Note**: Remote `srv1189.hstgr.io:3306` DB integration tests are `CONFIGURATION_PENDING` / `NOT_TESTED` in the offline sandbox and should be executed in an environment with network access to `TEST_DATABASE_URL`.
