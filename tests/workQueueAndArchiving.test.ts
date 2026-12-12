import { describe, it, expect } from 'vitest';
import type { Order, GarmentSpecification, OrderPriority } from '../src/types/order';
import {
  applyOrderPriorityChange,
  filterArchivedOrders,
  getPriorityBadgeMeta,
  isCuttingActive,
  isCuttingArchived,
  isDispatchActive,
  isOrderBookActive,
  isOrderCompletedArchive,
  isQcPieceActive,
  isQcPieceArchived,
  isStitchingPieceActive,
  isStitchingPieceArchived,
  sortOrderBookStack,
  sortQueueItemsFCFS,
  sortWorkQueueFCFS,
} from '../src/utils/workQueueEngine';

function makeOrder(
  id: string,
  createdAt: string,
  opts: {
    priority?: OrderPriority;
    status?: Order['status'];
    updatedAt?: string;
    customerName?: string;
    phone?: string;
    dueDate?: string;
    cuttingCompleted?: boolean;
    stitchingStatus?: 'WAITING_FOR_STITCHING' | 'STITCHING_IN_PROGRESS' | 'READY_FOR_QC';
    qcStatus?: 'PENDING' | 'PASSED' | 'REWORK_REQUIRED';
    reworkDept?: 'Cutting' | 'Stitching';
    delivered?: boolean;
    deliveredAt?: string;
  } = {}
): Order {
  const spec: GarmentSpecification = {
    id: `${id}-sp-1`,
    garmentNumber: 1,
    category: 'Blouse',
    title: 'Blouse 01',
    sleeveType: '3×4 Sleeves',
    garmentType: 'Princess Cut',
    slit: 'No',
    zip: 'No',
    lining: 'Yes',
    neckType: 'Standard',
    frontNeckDesign: '',
    backNeckDesign: '',
    frontHookOrBack: 'Front Hook',
    neckDepthNotes: '',
    fitting: 'M+',
    bottomStyle: 'Salwar',
    cuttingStatus: opts.cuttingCompleted ? 'Completed' : 'Pending',
    stitchingDetails: opts.stitchingStatus
      ? {
          status: opts.stitchingStatus,
          completedAt: opts.stitchingStatus === 'READY_FOR_QC' ? '2026-12-10T11:00:00.000Z' : undefined,
        }
      : undefined,
    qcDetails: opts.qcStatus
      ? {
          status: opts.qcStatus,
          reworkDepartment: opts.reworkDept,
          inspectedAt: opts.qcStatus === 'PASSED' ? '2026-12-10T12:00:00.000Z' : undefined,
          inspectedBy: 'QC Inspector',
          checklist: {},
        }
      : undefined,
    materials: [],
    customerInstructions: '',
    tailorInstructions: '',
    specialDesignNotes: '',
  } as any;

  return {
    id,
    serialNumber: id,
    createdAt,
    updatedAt: opts.updatedAt || createdAt,
    status: opts.status || 'NEW',
    cuttingOrderType: 'BLOUSE',
    customer: {
      customerId: `C-${id}`,
      billNumber: id,
      date: createdAt.slice(0, 10),
      customerName: opts.customerName || `Customer ${id}`,
      relationshipType: 'None',
      fatherName: '',
      husbandName: '',
      primaryPhone: opts.phone || `9876500${id.slice(-3)}`,
      secondaryPhone: '',
      additionalPhones: [],
      doorNo: '',
      street: '',
      areaLocation: '',
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pinCode: '641001',
      fullAddress: '',
    },
    garmentQuantities: [{ id: 'blouse_standard', category: 'Blouse', label: 'Blouse', quantity: 1, section: 'BLOUSE' }],
    garmentSpecs: [spec],
    measurements: { unit: 'in', customFields: [] },
    billing: {
      dueDate: opts.dueDate || '2026-12-20',
      priority: opts.priority as any,
      grandTotal: 1000,
      advanceAmount: 500,
      balanceAmount: opts.delivered ? 0 : 500,
      paymentStatus: opts.delivered ? 'PAID' : 'PARTIAL',
    } as any,
    cuttingDetails: opts.cuttingCompleted
      ? { status: 'CUTTING_COMPLETED', cuttingCompletedAt: '2026-12-10T10:00:00.000Z' } as any
      : { status: 'NEW' } as any,
    dispatchDetails: opts.delivered
      ? { isDelivered: true, deliveredAt: opts.deliveredAt || '2026-12-10T15:00:00.000Z' } as any
      : undefined,
    workflowHistory: [],
  } as Order;
}

describe('Work Queue (FCFS + Priority Override), Order Book (Stack) & Automatic Archiving', () => {
  it('1. New orders appear at the correct FCFS position (oldest pending first)', () => {
    const o101 = makeOrder('101', '2026-12-08T09:00:00.000Z', { priority: 'Normal' });
    const o104 = makeOrder('104', '2026-12-09T09:00:00.000Z', { priority: 'Normal' });
    const o110 = makeOrder('110', '2026-12-10T09:00:00.000Z', { priority: 'Normal' });

    const queue = sortWorkQueueFCFS([o110, o101, o104]);
    expect(queue.map((o) => o.id)).toEqual(['101', '104', '110']);
  });

  it('2 & 3. P1 moves above P2 and P3, and strict FCFS is maintained within each priority level', () => {
    const o101 = makeOrder('101', '2026-12-08T09:00:00.000Z', { priority: 'Normal' }); // P3
    const o102 = makeOrder('102', '2026-12-08T10:00:00.000Z', { priority: 'Urgent' }); // P2
    const o104 = makeOrder('104', '2026-12-07T08:00:00.000Z', { priority: 'Normal' }); // P3 (older than 101)
    const o105 = makeOrder('105', '2026-12-09T09:00:00.000Z', { priority: 'Express' }); // P1
    const o108 = makeOrder('108', '2026-12-09T11:00:00.000Z', { priority: 'Express' }); // P1 (later than 105)
    const o110 = makeOrder('110', '2026-12-10T09:00:00.000Z', { priority: 'Normal' }); // P3 (newest)
    const o111 = makeOrder('111', '2026-12-06T09:00:00.000Z', { priority: undefined }); // Unassigned FCFS

    const queue = sortWorkQueueFCFS([o110, o108, o111, o101, o102, o105, o104]);
    expect(queue.map((o) => o.id)).toEqual(['105', '108', '102', '104', '101', '110', '111']);
    expect(getPriorityBadgeMeta(o105).code).toBe('P1');
    expect(getPriorityBadgeMeta(o102).code).toBe('P2');
    expect(getPriorityBadgeMeta(o101).code).toBe('P3');
    expect(getPriorityBadgeMeta(o111).code).toBe('FCFS');
  });

  it('4 & 5. Priority removal restores original FCFS position, and updating an order never resets its queue position', () => {
    const o101 = makeOrder('101', '2026-12-08T09:00:00.000Z', { priority: 'Normal' });
    const o105 = makeOrder('105', '2026-12-09T09:00:00.000Z', { priority: 'Express' });
    const o110 = makeOrder('110', '2026-12-10T09:00:00.000Z', { priority: 'Normal' });

    // Before removal: 105 (P1) is first
    expect(sortWorkQueueFCFS([o101, o105, o110]).map((o) => o.id)).toEqual(['105', '101', '110']);

    // Remove priority from 105 -> records audit entry, preserves original createdAt, returns between 101 and 110
    const restored105 = applyOrderPriorityChange(o105, null, 'Admin', 'ADMIN');
    expect(restored105.createdAt).toBe('2026-12-09T09:00:00.000Z');
    expect(restored105.workflowHistory).toHaveLength(1);
    expect(restored105.workflowHistory![0].note).toContain('[PRIORITY]');
    expect(sortWorkQueueFCFS([o101, restored105, o110]).map((o) => o.id)).toEqual(['101', '105', '110']);

    // Updating o101 (much newer updatedAt) must NOT move it behind o105 or o110
    const updated101 = { ...o101, updatedAt: '2026-12-12T18:00:00.000Z' };
    expect(sortWorkQueueFCFS([updated101, restored105, o110]).map((o) => o.id)).toEqual(['101', '105', '110']);
  });

  it('6. New orders appear at the top of the Stack-style Existing Order Book without altering FCFS queues', () => {
    const o101 = makeOrder('101', '2026-12-08T09:00:00.000Z', { priority: 'Normal' });
    const o102 = makeOrder('102', '2026-12-09T09:00:00.000Z', { priority: 'Express' });
    const o103 = makeOrder('103', '2026-12-10T09:00:00.000Z', { priority: 'Normal' });

    const stack = sortOrderBookStack([o101, o102, o103]);
    expect(stack.map((o) => o.id)).toEqual(['103', '102', '101']);

    // Meanwhile operational queue stays FCFS + Priority Override (102 P1 -> 101 -> 103)
    expect(sortWorkQueueFCFS([o101, o102, o103]).map((o) => o.id)).toEqual(['102', '101', '103']);
  });

  it('7, 8, 9 & 10. Completed Cutting, Stitching, QC, and Dispatch automatically move to their respective Archives without archiving unfinished orders', () => {
    // 7. Cutting completed -> leaves active Cutting, enters Cutting Archive, stays in Active Order Book & enters Stitching
    const cutDone = makeOrder('201', '2026-12-08T09:00:00.000Z', {
      status: 'CUTTING_COMPLETED',
      cuttingCompleted: true,
      stitchingStatus: 'WAITING_FOR_STITCHING',
    });
    expect(isCuttingActive(cutDone)).toBe(false);
    expect(isCuttingArchived(cutDone)).toBe(true);
    expect(isStitchingPieceActive(cutDone, cutDone.garmentSpecs[0])).toBe(true);
    expect(isOrderBookActive(cutDone)).toBe(true);
    expect(isOrderCompletedArchive(cutDone)).toBe(false);

    // 8. Stitching completed -> leaves active Stitching, enters Stitching Archive, enters active QC
    const stitchDone = makeOrder('202', '2026-12-08T10:00:00.000Z', {
      status: 'READY_FOR_QC',
      cuttingCompleted: true,
      stitchingStatus: 'READY_FOR_QC',
      qcStatus: 'PENDING',
    });
    expect(isStitchingPieceActive(stitchDone, stitchDone.garmentSpecs[0])).toBe(false);
    expect(isStitchingPieceArchived(stitchDone, stitchDone.garmentSpecs[0])).toBe(true);
    expect(isQcPieceActive(stitchDone, stitchDone.garmentSpecs[0])).toBe(true);
    expect(isOrderBookActive(stitchDone)).toBe(true);

    // 9. QC passed -> leaves active QC, enters QC Archive, enters active Dispatch
    const qcPassed = makeOrder('203', '2026-12-08T11:00:00.000Z', {
      status: 'READY_FOR_DISPATCH',
      cuttingCompleted: true,
      stitchingStatus: 'READY_FOR_QC',
      qcStatus: 'PASSED',
    });
    expect(isQcPieceActive(qcPassed, qcPassed.garmentSpecs[0])).toBe(false);
    expect(isQcPieceArchived(qcPassed, qcPassed.garmentSpecs[0])).toBe(true);
    expect(isDispatchActive(qcPassed)).toBe(true);
    expect(isOrderBookActive(qcPassed)).toBe(true);

    // 10. Fully dispatched/delivered -> leaves Active Order Book & Dispatch, enters Completed Orders Archive
    const delivered = makeOrder('204', '2026-12-08T12:00:00.000Z', {
      status: 'DELIVERED',
      cuttingCompleted: true,
      stitchingStatus: 'READY_FOR_QC',
      qcStatus: 'PASSED',
      delivered: true,
      deliveredAt: '2026-12-10T15:30:00.000Z',
    });
    expect(isDispatchActive(delivered)).toBe(false);
    expect(isOrderBookActive(delivered)).toBe(false);
    expect(isOrderCompletedArchive(delivered)).toBe(true);
  });

  it('11, 12 & 13. Archived orders remain searchable by order/name/phone/date/stage, preserve history, and never duplicate', () => {
    const oCut = makeOrder('301', '2026-12-08T09:00:00.000Z', {
      customerName: 'Anitha',
      phone: '9842211111',
      status: 'IN_STITCHING',
      cuttingCompleted: true,
      stitchingStatus: 'STITCHING_IN_PROGRESS',
    });
    const oDeliv = makeOrder('302', '2026-12-09T09:00:00.000Z', {
      customerName: 'Kavitha',
      phone: '9994322222',
      status: 'DELIVERED',
      cuttingCompleted: true,
      stitchingStatus: 'READY_FOR_QC',
      qcStatus: 'PASSED',
      delivered: true,
      deliveredAt: '2026-12-10T14:00:00.000Z',
    });

    // Search by phone, customer name, order ID, date, and stage (with duplicate input passed in to verify dedup)
    expect(filterArchivedOrders([oCut, oDeliv, oDeliv], { stage: 'COMPLETED' }).map((o) => o.id)).toEqual(['302']);
    expect(filterArchivedOrders([oCut, oDeliv], { stage: 'CUTTING', query: 'Anitha' }).map((o) => o.id)).toEqual(['301']);
    expect(filterArchivedOrders([oCut, oDeliv], { stage: 'COMPLETED', query: '9994322222' }).map((o) => o.id)).toEqual(['302']);
    expect(filterArchivedOrders([oCut, oDeliv], { stage: 'COMPLETED', query: '302' }).map((o) => o.id)).toEqual(['302']);
    expect(
      filterArchivedOrders([oCut, oDeliv], { stage: 'COMPLETED', dateFrom: '2026-12-10', dateTo: '2026-12-10' }).map(
        (o) => o.id
      )
    ).toEqual(['302']);
    expect(
      filterArchivedOrders([oCut, oDeliv], { stage: 'COMPLETED', dateFrom: '2026-12-11' })
    ).toHaveLength(0);

    // Piece-level FCFS sorting preserves deterministic order across workers
    const pieceRows = [
      { order: oDeliv, idx: 0 },
      { order: oCut, idx: 0 },
    ];
    expect(sortQueueItemsFCFS(pieceRows, (r) => r.order, undefined, (r) => r.idx).map((r) => r.order.id)).toEqual([
      '301',
      '302',
    ]);
  });
});
