# GIRIRAJ CITY GARMENTS — COMMUNICATION ARCHITECTURE AUDIT

**Project:** Giriraj City Garments ERP + E-Commerce (`E:\Garments`)  
**Exclusive Channel Architecture:**
- **SMS OTP:** MSG91 (`server/services/msg91SmsOtpService.ts`) — `IMPLEMENTED` / `TESTED`
- **WhatsApp:** WAAPI QR (`server/services/whatsapp/waapiProvider.ts`) — `IMPLEMENTED` / `TESTED` / `CONFIGURATION_PENDING`
- **Email OTP:** Hostinger Mail SMTP (`server/services/emailOtpService.ts`) — `IMPLEMENTED` / `TESTED` / `CONFIGURATION_PENDING`

## 1. Existing Architecture Preserved
- Reused `NotificationLog`, `WhatsappConsent`, `WhatsappConversation`, `WhatsappMessage`, `WhatsappRateCard`, `whatsappOutboxService.ts`, `whatsappCampaignService.ts`, `/erp/whatsapp-inbox`, and `CommerceCustomer` HTTP-only session auth without creating duplicate inboxes, logs, or auth systems.
- Preserved historical `metaProvider.ts`, `msg91Provider.ts`, and `watiProvider.ts` records in the database; no historical logs or consents were deleted.
- Enforced strict channel separation: zero automatic failover between SMS, WhatsApp, and Email providers.
