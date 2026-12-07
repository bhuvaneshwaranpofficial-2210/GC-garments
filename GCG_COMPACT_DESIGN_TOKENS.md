# GIRIRAJ CITY GARMENTS — COMPACT DESIGN TOKENS

**Primary Files:** `src/styles/tokens.css`, `src/styles/index.css`, `src/styles/erp-theme.css`, `src/public-site/luxuryTheme.css`

## 1. Root Typography & Rem Scale
- Mobile/Tablet (`< 1024px`): `html { font-size: 14px; }`
- Laptop/Desktop (`>= 1024px`): `html { font-size: 13.5px; }` (~15.6% global reduction across all Tailwind `rem` utilities)
- Print (`@media print`): Preserved at `12pt !important`.
- Tabular numerals enabled for `.management-shell table td` and `.luxury-price`.

## 2. Unified Spacing Scale (`src/styles/tokens.css`)
- `--space-1: 4px`, `--space-2: 6px`, `--space-3: 8px`, `--space-4: 12px`, `--space-5: 16px`, `--space-6: 20px`, `--space-7: 24px`, `--space-8: 32px`, `--space-9: 40px`

## 3. Control & Surface Tokens
- `--button-height: 36px` (`--button-height-compact: 32px`), `--button-radius: 8px`
- `--input-height: 36px` (`--input-height-compact: 32px`), `--input-radius: 8px`, `--input-padding-x: 10px`
- `--card-padding: 16px`, `--card-radius: 12px`, `--panel-radius: 14px`, `--modal-radius: 16px`, `--badge-radius: 6px`
