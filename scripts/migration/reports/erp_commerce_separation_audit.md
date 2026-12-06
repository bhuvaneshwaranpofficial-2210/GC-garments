# Giriraj City Garments — ERP & E-Commerce Separation & Migration Audit Report

**Database:** `u728224207_City_garments` (MariaDB 11.8.9, single `PrismaClient`)  
**Architecture:** One MySQL database, two completely independent business datasets and authentication sessions.

---

## 1. Table Ownership Classification

### A. Walk-in ERP Dataset (`erp_*` & physical shop core)
- **Customers:** `customers` (`Customer`), `customer_phones`, `customer_addresses`, `customer_measurements`, `customer_history`
- **Orders & Specs:** `orders` (`Order`), `order_items`, `order_garment_specs`, `order_garment_materials`, `measurement_snapshots`, `measurement_custom_fields`, `order_notes`, `order_status_history`, `bottom_wear_records`, `manual_conversions`
- **Production & Workshop:** `production_jobs`, `production_milestones`, `tailors`, `checklist_templates`, `checklist_template_tasks`, `order_checklist_tasks`, `operational_alerts`, `inventory_items`, `stock_movements`, `order_reference_media`
- **ERP Finance & Auth:** `payments`, `erp_revenue_ledger`, `erp_expenses`, `staff_users`, `user_branch_access`, `roles`, `permissions`, `role_permissions`, `branches`, `activity_logs`

### B. E-Commerce Dataset (`commerce_*` & online storefront)
- **Commerce Admin Auth:** `commerce_admin_users` (`CommerceAdminUser`, session cookie `gcg_commerce_session`)
- **Online Customers:** `commerce_customers`, `commerce_customer_phones`, `commerce_customer_addresses`, `commerce_customer_measurements`, `commerce_customer_history`, `commerce_wishlists`
- **Online Orders & Fulfilment:** `commerce_orders`, `commerce_order_items`, `commerce_order_addresses`, `commerce_order_status_history`, `commerce_order_notes`, `commerce_order_fulfillment_records`, `commerce_shipments`, `commerce_returns`, `commerce_return_items`
- **Online Catalogue, Inventory & Inbound:** `categories`, `collections`, `catalog_products`, `product_variants`, `product_gallery_images`, `product_reviews`, `product_media`, `commerce_inventory_items`, `commerce_inventory_ledger`, `commerce_inbound_shipments`, `commerce_inbound_shipment_items`
- **Online Finance:** `commerce_payments`, `commerce_payment_transactions`, `commerce_refunds`, `commerce_gateway_settlements`, `commerce_revenue_ledger`, `commerce_expenses`, `commerce_coupons`
- **Website & Editorial:** `site_contents`, `enquiries`, `saved_designs`, `design_approval_history`, `tailoring_garments`, `tailoring_fabrics`, `tailoring_designs`, `tailoring_works`, `tailoring_settings`

### C. Explicit Manual Integration Bridge Only
- `erp_commerce_handoffs`, `erp_commerce_work_items`, `erp_commerce_customer_snapshots`, `erp_commerce_handoff_history`
- Populated **only** when an authorized E-commerce administrator confirms an online order and clicks **SEND TO ERP**.
- Never creates ERP sales revenue, ERP payments, or ERP customer master records.

---

## 2. Migration Safety Guarantees
1. Existing physical shop customer IDs (`A001`, `G124`, `C0101`, etc.) and historical measurement snapshots remain untouched.
2. No automatic customer merging by name or phone number between `customers` and `commerce_customers`.
3. `giriraj_session` (ERP) and `gcg_commerce_session` (E-Commerce) are cryptographically scoped and mutually rejected across workspace boundaries.
