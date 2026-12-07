# GIRIRAJ CITY GARMENTS — AUTHENTICATION CONFIGURATION GUIDE

## 1. Environment Variables (`.env`, gitignored)
Add/verify the following keys in `e:\Garments\.env` on the server (never commit `.env` to Git):

```env
# MSG91 SMS OTP
MSG91_AUTH_KEY=<your-msg91-auth-key>
MSG91_OTP_WIDGET_ID=<your-msg91-widget-id>
MSG91_OTP_ENABLED=false

# Google Identity Services
GOOGLE_CLIENT_ID=<your-google-oauth-web-client-id>.apps.googleusercontent.com
GOOGLE_AUTH_ENABLED=false
```

## 2. Database Migration
Apply `prisma/migrations/20261207000005_complete_customer_auth/migration.sql` during your planned production deployment window (or via `npx prisma migrate deploy` when ready) to create:
- `external_auth_accounts`
- `password_reset_sessions`

## 3. Enabling Live Authentication
1. **Google Sign-In:**
   - Create an OAuth 2.0 Web Client ID in Google Cloud Console with authorized JavaScript origins matching your storefront domain(s).
   - Set `GOOGLE_CLIENT_ID=<client-id>` and `GOOGLE_AUTH_ENABLED=true` in `.env`, then restart the server.
2. **MSG91 SMS OTP:**
   - Verify `MSG91_OTP_WIDGET_ID` in MSG91 Dashboard matches the actual Widget ID (not only its display name).
   - Set `MSG91_OTP_ENABLED=true` in `.env` and restart the server.
