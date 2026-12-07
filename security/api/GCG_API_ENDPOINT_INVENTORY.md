# GCG API Endpoint Inventory

Total backend route handlers discovered across `server/routes/`: **369**

| Endpoint | Method | Module | Authentication | Required Permissions | Record Ownership | Rate Limiting | Sensitivity | Testing Status |
|---|---|---|---|---|---|---|---|---|
| `/api/public/assistant/search` | GET | aiAssistantRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/public/assistant/query` | POST | aiAssistantRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/erp/whatsapp/inbox/conversations/:conversationId/suggest-reply` | POST | aiAssistantRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/ai/classify-inquiry` | POST | aiAssistantRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/ai/draft-product-copy` | POST | aiAssistantRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/executive-summary` | GET | aiAssistantRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/site-content` | GET | cmsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/categories` | GET | cmsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/collections` | GET | cmsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/collections/:slug` | GET | cmsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/homepage` | GET | cmsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/admin/cms/overview` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/site-content` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/site-content` | POST | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/site-content/:id` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/categories` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/categories` | POST | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/categories/reorder` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/categories/:id` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/categories/:id` | DELETE | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/collections` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/collections` | POST | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/collections/reorder` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/collections/:id` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/editorials` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/editorials` | POST | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/editorials/reorder` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/editorials/:id` | PUT | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/editorials/:id` | DELETE | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/media/audit` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/media` | GET | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/media/upload` | POST | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/media/:fileId` | DELETE | cmsRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/auth/login` | POST | commerceAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/commerce/auth/me` | GET | commerceAuthRoutes | Required (COMMERCE_ADMIN) | - | Global Admin | Standard | Internal | Audited |
| `/api/commerce/auth/logout` | POST | commerceAuthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/overview` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inventory` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inventory/upsert` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inventory/adjust` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inventory/reserve` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inventory/release` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/listing-health` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inbound` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inbound` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/inbound/:shipmentId/receive` | PATCH | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/fulfilment` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/fulfilment` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/fulfilment/:shipmentId` | PATCH | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/returns` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/returns` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/returns/:returnId` | PATCH | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/settlements` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/settlements` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/reports` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/reviews` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/ops/reviews/:reviewId` | PATCH | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/owner/consolidated-report` | GET | commerceOpsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/commerce/admin/catalog/bulk-pricing` | GET | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/catalog/bulk-pricing` | POST | commerceOpsRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/public/register` | POST | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/public/orders` | POST | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/overview` | GET | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/customers` | GET | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/orders` | GET | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/orders/:orderId/status` | PATCH | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/orders/:orderId/send-to-erp` | POST | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/finance` | GET | commerceRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/erp/commerce-handoffs` | GET | commerceRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/commerce-handoffs/:erpReference/production-status` | PATCH | commerceRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/commerce-handoffs/:erpReference/create-erp-customer` | POST | commerceRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/finance/summary` | GET | commerceRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/cart` | GET | customer / cartRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/cart/merge` | POST | customer / cartRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/cart/items` | POST | customer / cartRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/cart/items/:id` | PUT | customer / cartRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/cart/items/:id` | DELETE | customer / cartRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/checkout/config` | GET | customer / checkoutRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/serviceability/check` | POST | customer / checkoutRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/serviceable-pincodes` | GET | customer / checkoutRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/serviceable-pincodes` | POST | customer / checkoutRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/serviceable-pincodes/:pinCode` | PUT | customer / checkoutRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/serviceable-pincodes/:pinCode` | DELETE | customer / checkoutRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/cod-config` | GET | customer / checkoutRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/cod-config` | PUT | customer / checkoutRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/checkout/validate` | POST | customer / checkoutRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/checkout/create-order` | POST | customer / checkoutRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/newsletter/subscribe` | POST | customer / commerceAutomationRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/public/newsletter/unsubscribe/:token` | GET | customer / commerceAutomationRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/newsletter/subscribers` | GET | customer / commerceAutomationRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/automation/abandoned-carts/run` | POST | customer / commerceAutomationRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/automation/review-invites/run` | POST | customer / commerceAutomationRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/customer/profile` | GET | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/profile` | PUT | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/change-password` | POST | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/orders` | GET | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/addresses` | GET | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/addresses` | POST | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/addresses/:id` | PUT | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/addresses/:id` | DELETE | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/change-mobile/send-otp` | POST | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/change-mobile/verify-otp` | POST | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/auth/account-methods` | GET | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/auth/set-password` | POST | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/auth/google/link` | POST | customer / customerAccountRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/auth/register` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/verify-email` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/resend-otp` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/login` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/verify-login-otp` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/forgot-password` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/reset-password` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/customer/logout` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/auth/otp/config` | GET | customer / customerAuthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/auth/otp/send` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/otp/resend` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/otp/verify` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/google` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/google/complete-registration` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/forgot-password/verify-otp` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/reset-password/complete` | POST | customer / customerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/payment/create` | POST | customer / paymentRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/payment/verify` | POST | customer / paymentRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/customer/orders/:orderNumber/retry-payment` | POST | customer / paymentRoutes | Required (AUTH) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/payment/webhook` | POST | customer / paymentRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/erp/integrations/status` | GET | customer / paymentRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Internal | Audited |
| `/api/erp/analytics/dashboard` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/customers` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/customer-segments/config` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/customer-segments/config` | PUT | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/production-capacity` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/tailor-capacity/config` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/tailor-capacity/config` | PUT | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/analytics/finance` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/reports/excel` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/order-views` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/order-views` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/order-views/:id` | DELETE | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/orders/:id/collect-payment` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/erp/activity-logs` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/erp/activity-logs/export` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/erp/automation/status` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/automation/priority-recalculate` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/automation/daily-summary` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/automation/abandoned-carts/run` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/backups/status` | GET | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/erp/backups/run` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/erp/backups/:backupId/verify` | POST | erpAnalyticsRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/auth/login` | POST | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/logout` | POST | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/auth/me` | GET | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/auth/customer/logout` | POST | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/auth/customer/register` | POST | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/auth/customer/login` | POST | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/inventory` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/inventory` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/inventory/:itemId/movement` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/inventory/migrate` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/inventory/:itemId` | PUT | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/inventory/:itemId` | DELETE | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/branches` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/branches` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/branches/:branchId` | PUT | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/payments` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/payments` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/enquiries` | POST | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/enquiries` | GET | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Internal | Audited |
| `/api/enquiries/:enquiryId` | PATCH | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Internal | Audited |
| `/api/orders/:id/transition` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/checkout` | POST | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/public/tailoring/options` | GET | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/tailoring/quote` | POST | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/designs` | GET | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/designs` | POST | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/designs/:designProjectId` | PATCH | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/designs/:designProjectId/duplicate` | POST | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/designs/:designProjectId/submit` | POST | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/designs/:designProjectId` | DELETE | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/order` | POST | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/admin/tailoring/garments` | GET | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/garments` | POST | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/garments/:garmentId` | PATCH | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/fabrics` | GET | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/fabrics` | POST | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/fabrics/:fabricId` | PATCH | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/designs` | GET | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/designs` | POST | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/designs/:designId` | PATCH | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/works` | GET | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/works` | POST | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/works/:workId` | PATCH | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/tailoring/settings` | PUT | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/public/payments/webhook` | POST | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/track` | GET | erpRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/customer/me/orders` | GET | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/me/profile` | PUT | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/me/orders` | POST | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production-jobs` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production-jobs/:jobId` | PATCH | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/catalog` | GET | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/catalog/upload` | POST | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/catalog` | POST | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/catalog/:productId` | PATCH | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/catalog/:productId` | DELETE | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/orders/:orderId/checklist` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/milestones` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/milestones/:milestoneId` | PATCH | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/checklist/:taskId` | PATCH | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/work-today` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/checklist-templates` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/checklist-templates` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/checklist-templates/:templateId` | PATCH | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/checklist-templates/:templateId` | DELETE | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/alerts` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/alerts/:alertId/read` | PATCH | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/catalog/:productId/reviews` | GET | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/catalog/:productId/reviews` | POST | erpRoutes | Required (AUTH) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/reviews` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/reviews/:reviewId` | PATCH | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/notifications/whatsapp/status` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/notifications/whatsapp/send` | POST | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/notifications/logs` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/webhooks/whatsapp` | GET | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/webhooks/whatsapp` | POST | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/conversions/:type/:orderId` | GET | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/conversions/:type/:orderId` | PUT | erpRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/storefront-config` | GET | erpRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/admin/storefront-config` | PUT | erpRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/storage-diagnostic` | GET | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/storage-diagnostic` | POST | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/restore-binary` | POST | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/audit` | GET | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/cleanup-orphans` | POST | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/:fileId/replace` | POST | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/upload` | POST | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/order-reference` | POST | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/order/:orderId` | GET | mediaRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/:fileId/meta` | GET | mediaRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/library` | GET | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/:fileId` | PATCH | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/:fileId` | GET | mediaRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/:fileId` | DELETE | mediaRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/billing-lifecycle` | GET | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/orders/:orderId/billing/additional-work` | POST | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/orders/:orderId/billing/additional-work/:itemId` | PATCH | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/orders/:orderId/billing/finalize-invoice` | POST | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/orders/:orderId/billing/revise-invoice` | POST | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/orders/:orderId/billing/credit-exception` | POST | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/orders/:orderId/billing/dispatch-payment` | POST | orderBillingLifecycleRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/production-register/summary` | GET | productionRegisterRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production-register/orders/:orderId` | GET | productionRegisterRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production-register/orders/:orderId/action` | POST | productionRegisterRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production/orders` | GET | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production/dashboard` | GET | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/production/orders/:orderId` | GET | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow` | GET | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/complete-stage` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/qc-reject` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/rework-complete` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/block` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/unblock` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/priority-override` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/orders/:orderId/workflow/notifications/:notifId/retry` | POST | productionWorkflowRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/cart/validate` | POST | readyToWearRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/checkout/prepare` | POST | readyToWearRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/checkout/draft/:draftId` | GET | readyToWearRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/search` | GET | seoGrowthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/search/suggest` | GET | seoGrowthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/search/track` | POST | seoGrowthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/merchant-feed.json` | GET | seoGrowthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/merchant-feed.xml` | GET | seoGrowthRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/admin/seo/overview` | GET | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/seo/keywords` | GET | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/seo/synonyms` | GET | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/seo/synonyms` | PUT | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/seo/pages` | GET | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/seo/pages` | PUT | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/seo/search-analytics` | GET | seoGrowthRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/auth/refresh` | POST | sessionRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/customer/auth/refresh` | POST | sessionRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/auth/refresh` | POST | sessionRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/customer/sessions` | GET | sessionRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/sessions/:sessionId` | DELETE | sessionRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/sessions/revoke-all` | POST | sessionRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/sessions` | GET | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/sessions/:sessionId` | DELETE | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/sessions/revoke-actor` | POST | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/sessions/cleanup` | POST | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/security/trusted-ips` | GET | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/security/trusted-ips` | PUT | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/security/events` | GET | sessionRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/measurements` | GET | tailoringWorkflowRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/measurements` | POST | tailoringWorkflowRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/tailoring/appointments` | GET | tailoringWorkflowRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/appointments` | POST | tailoringWorkflowRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/appointments/:id` | PATCH | tailoringWorkflowRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/public/tailoring/requests` | POST | tailoringWorkflowRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/public/tailoring/requests` | GET | tailoringWorkflowRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/requests/:requestId` | GET | tailoringWorkflowRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/requests/:requestId/pay-advance` | POST | tailoringWorkflowRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/public/tailoring/requests/:requestId/quotation-action` | POST | tailoringWorkflowRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/commerce/admin/tailoring-requests` | GET | tailoringWorkflowRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/commerce/admin/tailoring-requests/:requestId/quotation` | PATCH | tailoringWorkflowRoutes | Required (COMMERCE_OR_ERP) | - | Global Admin | Standard | Confidential | Audited |
| `/api/webhooks/wati/:webhookToken` | POST | whatsappAutomationRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/webhooks/meta` | GET | whatsappAutomationRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/webhooks/meta` | POST | whatsappAutomationRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/webhooks/waapi/:webhookToken` | POST | whatsappAutomationRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/whatsapp/waapi/status` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/waapi/qr` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/waapi/reconnect` | POST | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/waapi/test-send` | POST | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/waapi/send-document` | POST | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/communication/providers/health` | GET | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/status` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/config` | PUT | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/logs` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/erp/whatsapp/test-connection` | POST | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/preview-template` | POST | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/retry/:notificationId` | POST | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/resend` | POST | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/status-lookup/:notificationId` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/consent/:phone` | GET | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/consent` | PUT | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/whatsapp-consent` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/customer/whatsapp-consent` | PUT | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/inbox/conversations` | GET | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/inbox/conversations/:conversationId` | GET | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/inbox/conversations/:conversationId/reply` | POST | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/inbox/conversations/:conversationId` | PATCH | whatsappAutomationRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/cost-summary` | GET | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/erp/whatsapp/rate-cards` | PUT | whatsappAutomationRoutes | Required (AUTH) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/dashboard` | GET | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/customers/preview` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/csv/preview` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/templates` | GET | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/templates/sync` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/templates/validate` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/estimate` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/cost-report` | GET | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/provider-settings` | GET | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/provider-settings/test` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns` | GET | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId` | GET | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId/approve` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId/send` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId/pause` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId/resume` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId/cancel` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/campaigns/:campaignId/retry-failed` | POST | whatsappCampaignRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Internal | Audited |
| `/api/whatsapp/webhooks/msg91` | POST | whatsappCampaignRoutes | PUBLIC | - | Public | Standard | Public | Audited |
| `/api/worker-auth/login` | POST | workerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/worker-auth/register` | POST | workerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/worker-auth/verify-email` | POST | workerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/worker-auth/forgot-password` | POST | workerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/worker-auth/reset-password` | POST | workerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/worker-auth/activate-admin` | POST | workerAuthRoutes | PUBLIC | - | Public | Rate-limited | Public | Audited |
| `/api/worker-auth/tab-access/:tabKey/:action` | GET | workerAuthRoutes | Required (ERP_STAFF) | - | Branch / Staff | Standard | Confidential | Audited |
| `/api/admin/workers` | GET | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId` | GET | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId/approve` | POST | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId/reject` | POST | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId/suspend` | POST | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId/reactivate` | POST | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId/deactivate` | POST | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/workers/:userId/permissions` | PUT | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/roles` | GET | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/roles` | POST | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
| `/api/admin/roles/:roleCode` | PUT | workerAuthRoutes | Required (SUPER_ADMIN) | - | Global Admin | Standard | Confidential | Audited |
