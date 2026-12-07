# GCG MSG91 SMS OTP Configuration Guide

*(Environment variable **names only** — never commit or expose secret values.)*

## 1. Required Server-Side Environment Variables
```env
MSG91_AUTH_KEY=
MSG91_OTP_WIDGET_ID=
MSG91_OTP_ENABLED=false
```

## 2. Activation Checklist Before Setting `MSG91_OTP_ENABLED=true`
1. Verify in the MSG91 Dashboard whether `SecureOTPWidgetV48D` is the display name or the exact `widgetId`, and set `MSG91_OTP_WIDGET_ID` to the exact Widget ID.
2. Confirm SMS channel and DLT template approval inside the MSG91 OTP Widget settings.
3. Ensure `MSG91_AUTH_KEY` is configured in the server environment (`.env` / Hostinger env, never in client bundle).
4. Perform an internal SMS OTP test on an authorised internal number.
5. Keep `MSG91_OTP_ENABLED=false` until all checks above are confirmed.
