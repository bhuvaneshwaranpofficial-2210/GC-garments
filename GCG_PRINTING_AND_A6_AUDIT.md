# GCG Printing and A6 Audit

## 1. Print Architecture Verification
**Status:** Implemented & Unit tested (`tests/printHtmlDocument.test.ts`, `tests/customerInvoicePrint.test.ts`, `tests/stitchingJobCardPrint.test.ts`)

- **Zero Extra Browser Tabs:** All printouts (`CustomerMeasurementPrint.tsx`, `CustomerBookingFormPrint.tsx`, `GarmentConversionPrint.ts`, `CustomerReceiptPrint.ts`, `DedicatedDressPrint.ts`, `PrintAllThree.ts`, `StitchingJobCardPrint.tsx`, `OrderReferenceImageSection.tsx`, `OrderDetailModal.tsx`) route through `src/utils/printHtmlDocument.ts`.
- **Direct Iframe Printing:** Uses an in-viewport `1px × 1px` invisible iframe (`opacity: 0.01`, `z-index: -1`) with no `window.open` / `about:blank` popup and a `1500ms` max safety timeout for images.
- **Paper Format Support:**
  - **A4 (`210mm × 297mm`):** Customer Measurement Chart, Booking Form, Garment Conversion Sheet, Customer Invoice/Receipt.
  - **A6 (`105mm × 148mm`):** Stitching Conversion Slip (`@page { size: 105mm 148mm; margin: 0; }`, verified in `GarmentConversionPrint.ts`).
  - **4×6 in:** Stitching Job Card (`4in × 6in`).
- **OS Driver Note:** Chrome's Paper Size dropdown (`Letter`, `A4` vs `A6`) is populated by the Windows printer driver (e.g., HP Smart Tank 580–590 Full Feature Driver vs generic Microsoft IPP Class Driver). Physical HP Smart Tank 585 printing was **not executed** from this session (**Not verified** physically).
