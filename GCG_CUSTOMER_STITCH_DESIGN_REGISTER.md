# GIRIRAJ CITY GARMENTS — GOOGLE STITCH DESIGN REGISTER (PHASE 3)

**Stitch Project:** `projects/13977689577202610486` — *GCG Customer Experience — Modern Luxury Redesign*  
**Design System Asset:** `assets/14043394759863920910` — *GCG Modern Luxury Customer Design System* (`LIGHT`, `#171717` / `#0D0D0D` / `#F7F5EF` / `#EEEAE1` / `#C8B88A` / `#FFFFFF`, `EB_GARAMOND` headings + `DM_SANS` body/UI/prices, `ROUND_EIGHT`)

---

## 1. Screen Register

| # | Customer Journey / Page | Stitch Screen ID (`projects/13977689577202610486/screens/...`) | Device | Desktop Status | Mobile Status | Target React Component(s) | Implementation Status |
|---|---|---|---|---|---|---|---|
| **1** | Storefront Homepage | `1a1209450b814567b7bc4af23ce24efb` | DESKTOP | Generated | Linked (`d4592c7786f846279214e6f6fb44fc5e`) | `HomePage.tsx`, `PublicHeader.tsx`, `PublicFooter.tsx` | COMPLETED |
| **2** | Mobile Homepage | `d4592c7786f846279214e6f6fb44fc5e` | MOBILE | Linked | Generated | `HomePage.tsx` | COMPLETED |
| **3** | Mobile Navigation Drawer | `c0a808cfd96743068c625808b7561e3e` | MOBILE | N/A (Drawer) | Generated | `PublicHeader.tsx` | COMPLETED |
| **4** | Category Listing, Catalogue & Search | `5d31550a2b964841a432fd502129b3c2` | DESKTOP | Generated | Responsive grid via `ShopPage.tsx` | `ShopPage.tsx`, `CollectionsDirectoryPage.tsx`, `CollectionDetailPage.tsx`, `ProductCard.tsx` | COMPLETED |
| **5** | Product Detail Page (Desktop) | `4f4f746faa604f37ba64aa9ec810f36f` | DESKTOP | Generated | Linked (`ed0626e7d13343d5adac7184dbeb56e5`) | `ProductDetailPage.tsx`, `ProductQuickViewModal.tsx` | COMPLETED |
| **6** | Product Detail Page (Mobile) | `ed0626e7d13343d5adac7184dbeb56e5` | MOBILE | Linked | Generated | `ProductDetailPage.tsx` | COMPLETED |
| **7** | Shopping Bag & Checkout (Desktop) | `80f828bb380b4f7fb6b4c41a452e255f` | DESKTOP | Generated | Linked (`6017bf9704c64c36be5d6e22b89f9d73`) | `CartDrawer.tsx`, `CheckoutPage.tsx`, `PublicAddressForm.tsx`, `InfoPages.tsx` (`CartPage`) | COMPLETED |
| **8** | Checkout Summary (Mobile) | `6017bf9704c64c36be5d6e22b89f9d73` | MOBILE | Linked | Generated | `CheckoutPage.tsx` | COMPLETED |
| **9** | Custom Tailoring & Measurement Workflow | `913702dc812842f6b9f264d714f0655c` | DESKTOP | Generated | Responsive via `TailoringPage.tsx` | `TailoringLandingPage.tsx`, `TailoringPage.tsx`, `TailoringAppointmentPage.tsx`, `DesignStudioPage.tsx` | COMPLETED |
| **10** | Customer Account, Orders, Tracking & Consent | `b171fb118ade418a8962f2ceb243a3e5` | DESKTOP | Generated | Responsive via `CustomerAccountPage.tsx` | `CustomerAccountPage.tsx`, `OrderTrackingPage.tsx`, `WishlistPage.tsx`, `PolicyPage.tsx`, `InfoPages.tsx` | COMPLETED |

---

## 2. Shared Component Kit Mapping (`src/public-site/components/LuxuryUI.tsx`)

All screens inherit tokens from `.luxury-root` (`src/public-site/luxuryTheme.css`) and compose shared primitives:
- `LuxuryButton`, `LuxuryInput`, `LuxurySelect` (`6px–8px` radius, `44px` min-height, `#C8B88A` focus ring)
- `LuxuryBadge`, `LuxuryAlert`, `LuxuryBreadcrumbs`, `LuxurySectionHeader`, `LuxuryEmptyState`, `LuxurySkeleton`
- Selective frosted glass header (`.glass-luxury`) and Bento containers (`.bento-luxury`, `.panel-luxury`, `.card-luxury`, `.modal-luxury`)
