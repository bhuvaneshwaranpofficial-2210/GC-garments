# GCG Production Register Implementation

**Sidebar Position:** `PRODUCTION_REGISTER` (`/erp/production-register`), positioned immediately below `CUTTING_DEPT` (`Cutting Admin Panel`) in `src/components/SidebarNav.tsx`.

---

## 1. 10 Subtabs Implemented (`src/modules/production-register/ProductionRegisterView.tsx`)
1. **Daily Entry:** Order selector, auto-populated Order/Customer/Garment details, garment-specific work branches (`Saree Falls` & `Blouse Embroidery` for BLOUSE; `Bottoms` for KURTHI), 15-stage workflow tracker, 15-point checklist, and auditable event history.
2. **Daily Overview:** Event-based counts including `Opening Pending Cutting`, `Blouse Orders Cut Today`, `Kurthi Orders Cut Today`, `Cutting In Progress`, `Opening Pending Stitching`, `Stitching Started/Completed Today`, `Physically Returned Today`, and closing pending counts.
3. **Blouse Production:** Dedicated BLOUSE workspace table showing Saree Falls, Embroidery, and 15-stage progress.
4. **Kurthi Production:** Dedicated KURTHI workspace table showing Bottoms branch and 15-stage progress.
5. **Cutting List**
6. **Stitching Handover**
7. **Stitching List**
8. **Pending Work** (8 mutually exclusive pending categories with pending duration)
9. **Employee Report** (event-based: Cutting Completed, Pieces Cut, Saree Falls, Embroidery, Bottoms, Handovers, Stitching Completed, Returns Verified, Pending Workload, Rework)
10. **Production Archive** (mutually exclusive archived records with rework restoration)
