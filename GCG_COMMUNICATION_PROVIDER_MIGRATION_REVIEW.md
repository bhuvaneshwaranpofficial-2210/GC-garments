# GCG Communication Provider Migration Review

**Target Provider Architecture:**
- **MSG91**: SMS OTP exclusively
- **WAAPI QR**: WhatsApp exclusively
- **Hostinger SMTP**: Email OTP & transactional auth emails exclusively

---

## 1. Investigation of `20261207000004_msg91_whatsapp_campaigns`

### Findings in Repository
- **Migration SQL (`prisma/migrations/20261207000004_msg91_whatsapp_campaigns/migration.sql`)**: Creates `whatsapp_templates`, `whatsapp_campaigns`, `whatsapp_campaign_recipients`, and `whatsapp_message_events` with default `provider = 'MSG91'`.
- **Active Code References**:
  - `prisma/schema.prisma` (lines 2010–2122) defines `WhatsAppTemplate`, `WhatsAppCampaign`, `WhatsAppCampaignRecipient`, `WhatsAppMessageEvent`.
  - `server/routes/whatsappCampaignRoutes.ts` (mounted at `server/index.ts:247`) and `server/services/whatsapp/whatsappCampaignService.ts` / `msg91Provider.ts` reference these Prisma models.
  - Note: `ensureWhatsAppCampaignTables()` also creates these tables lazily if accessed.

### Risk Assessment & Recommended Action
- **Do NOT delete or rewrite `20261207000004_msg91_whatsapp_campaigns`**: Rewriting or removing an existing migration file while `prisma/schema.prisma` still defines those models causes Prisma schema drift and fails `migrate status` / `migrate deploy` consistency checks.
- **Do NOT activate MSG91 for WhatsApp**: Applying the additive DDL creates empty tables only; it does **not** enable MSG91 WhatsApp delivery unless `MSG91_WHATSAPP_*` credentials are configured and campaign routes are invoked.
- **Production Safeguard**: Keep `WHATSAPP_PROVIDER=WAAPI` and leave `MSG91_WHATSAPP_*` unset in production so MSG91 remains strictly scoped to SMS OTP.

## 2. Hostinger SMTP Verification (`server/services/emailOtpService.ts`)
- Updated `getHostingerSmtpHealth` (lines 134–144) and `dispatchTransactionalEmail` (lines 217–227) to explicitly enforce:
  - **Port 465**: `secure: true` (implicit TLS), `requireTLS: false`, `tls: { minVersion: 'TLSv1.2' }`.
  - **Port 587**: `secure: false`, `requireTLS: true` (mandatory STARTTLS, preventing plaintext downgrade), `tls: { minVersion: 'TLSv1.2' }`.
