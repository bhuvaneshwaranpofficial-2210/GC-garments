# GIRIRAJ CITY GARMENTS — ERP SIZE CORRECTION

**Files Updated:** `src/styles/erp-theme.css`, `src/components/SidebarNav.tsx`, `src/App.tsx`, `src/modules/orders/OrdersManagementView.tsx`

## Summary of Reductions
- **ERP Sidebar:** Reduced expanded width from `260px` to `224px` and collapsed width from `76px` to `64px` (matched in `src/App.tsx` `paddingLeft`), brand header from `h-16` to `h-12`, `New Order` button from `h-10` to `h-8`, and nav items to `py-1.5 px-2.5 text-[12px]`.
- **ERP Tables & Inputs:** Standardized `.management-shell` inputs to `min-height: 34px; font-size: 12.5px`, table headers to `34px` (`11px` font), and table rows to `42px` (`12.5px` font) with `tabular-nums`.
- **Orders Management Action Bar:** Compacted `15-Stage Workflow`, `Quick Drawer`, `Inspect`, and `Load Order` buttons to `h-8 px-2.5 text-[11.5px] whitespace-nowrap` with `w-8 h-8` delete button so actions stay crisp on a single row.
