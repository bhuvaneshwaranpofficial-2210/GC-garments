# GIRIRAJ CITY GARMENTS — UI REGRESSION REPORT

- **`npx tsc --noEmit`:** Passed (`0` errors, exit `0`).
- **`npm run build`:** Passed (`prisma generate && tsc && vite build` + ESM server boot check, exit `0`).
- **Vitest Results:**
  - `tests/publicWebsiteRedesign.test.ts`: **4/4** passed.
  - `tests/phase10PublicSessionProbe.test.ts`: **9/9** passed.
  - `tests/designSystem.test.ts`: **7/7** passed.
  - `tests/assetManagementConsistency.test.ts`: **2/4** passed, **2/4** failed on legacy Stage 4 assertions checking for `#0F172A`, `#0D0D0D`, and `EB Garamond` tokens in `tokens.css`/`HomePage.tsx` (which were intentionally replaced by the user's new **Cacao × Ember × Saffron** + `Cormorant Garamond` / `Manrope` directive; test file left unmodified per no-weakening rule).
- **Print Layouts:** Verified via `git status` that `src/components/print/**` and all `*Print.tsx` / `*Print.ts` files are **unmodified**.
