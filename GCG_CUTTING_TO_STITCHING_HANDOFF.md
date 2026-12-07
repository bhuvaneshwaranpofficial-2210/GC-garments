# GCG Cutting-to-Stitching Handoff & Return Verification

**Implementation:** `applyProductionRegisterAction` in `server/services/productionRegisterService.ts` & `server/routes/productionRegisterRoutes.ts`.

---

## 1. Controlled Handoff Sequence
1. **Ready for Stitching (`CUTTING_COMPLETE`):** Records server timestamp, authenticated cutter (`cuttingCompletedBy`), `piecesCut`, and remarks.
2. **Sent for Stitching (`HANDOVER_INITIATE`):** Verifies cutting is completed AND all required garment branches (`Saree Falls`, `Blouse Embroidery`, `Bottoms`) are `COMPLETED`. Records `handoverAt`, `handedOverBy`, and `piecesHandedOver` (supports partial handovers). Prevents duplicate handovers (`409 DUPLICATE_HANDOVER`).
3. **Stitching Received (`HANDOVER_ACCEPT`):** Stitching employee explicitly confirms receipt (`receivedByStitching`, `receivedByStitchingAt`). Stitching cannot start (`400 HANDOVER_NOT_ACCEPTED`) until receipt is confirmed. Discrepancies can be flagged via `HANDOVER_DISCREPANCY`.
4. **Stitching In Progress (`STITCHING_START`) & Completed (`STITCHING_COMPLETE`):** Separate server timestamps & authenticated tailor identity.
5. **Physical Return (`PHYSICAL_RETURN`) & Verification (`RETURN_VERIFY`):** Recorded separately from stitching completion. Automatic archival runs only after return verification with zero unresolved rework/discrepancies and never marks the ERP order `DELIVERED`.
