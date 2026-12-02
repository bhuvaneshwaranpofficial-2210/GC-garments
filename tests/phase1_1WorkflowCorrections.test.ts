import { describe, it, expect } from 'vitest';
import {
  categoriesMatch,
  normalizeCategoryKey,
  selectChecklistTasksForOrder,
} from '../server/services/checklistCategoryService';
import {
  buildOrderMilestones,
  validateMilestoneTransition,
  PRODUCTION_MILESTONES,
} from '../server/services/milestoneService';

const SAMPLE_DEFAULT_CHECKLIST = [
  { taskId: 'FD-1', department: 'FRONT_DESK' as const, title: 'Customer selected or registered', mandatory: true, orderIndex: 1 },
  { taskId: 'CUT-4', department: 'CUTTING' as const, title: 'Cutting completed', mandatory: true, orderIndex: 2 },
];

describe('Phase 1.1.1 — Checklist Category Mapping', () => {
  it('matches confirmed tailoring aliases such as Blouse/Blouses and Chudidhar/Churidar', () => {
    expect(categoriesMatch('Blouse', 'Blouses')).toBe(true);
    expect(categoriesMatch('Chudidhar', 'Churidar')).toBe(true);
    expect(categoriesMatch('Kurthi', 'Kurtis')).toBe(true);
    expect(categoriesMatch('Saree', 'Sarees')).toBe(true);
  });

  it('keeps distinct storefront categories separate from tailoring categories', () => {
    expect(categoriesMatch('Gagra Top', 'Kurtis')).toBe(false);
    expect(categoriesMatch('Skirt Top', 'Blouses')).toBe(false);
    expect(normalizeCategoryKey('Jean Top')).toBe('jean_top');
  });

  it('selects matching category template and records templateId & templateVersion', () => {
    const templates = [
      {
        templateId: 'TPL-BLOUSE',
        name: 'Blouse Tailoring',
        department: 'STITCHING' as const,
        garmentCategories: ['Blouses'],
        isActive: true,
        version: 2,
        tasks: [{ taskId: 'BLS-1', title: 'Check blouse lining & piping', mandatory: true, orderIndex: 1 }],
      },
      {
        templateId: 'TPL-CHUDI',
        name: 'Chudidhar Cutting',
        department: 'CUTTING' as const,
        garmentCategories: ['Churidar'],
        isActive: true,
        version: 1,
        tasks: [{ taskId: 'CHD-1', title: 'Verify chudidhar bottom length', mandatory: true, orderIndex: 1 }],
      },
    ];

    const blouseResult = selectChecklistTasksForOrder('ORD-B1', ['Blouse'], templates, SAMPLE_DEFAULT_CHECKLIST);
    expect(blouseResult.usedFallback).toBe(false);
    expect(blouseResult.matchedTemplateIds).toEqual(['TPL-BLOUSE']);
    expect(blouseResult.tasks[0].taskId).toBe('BLS-1');
    expect(blouseResult.tasks[0].templateId).toBe('TPL-BLOUSE');
    expect(blouseResult.tasks[0].templateVersion).toBe(2);

    const chudiResult = selectChecklistTasksForOrder('ORD-C1', ['Chudidhar'], templates, SAMPLE_DEFAULT_CHECKLIST);
    expect(chudiResult.usedFallback).toBe(false);
    expect(chudiResult.matchedTemplateIds).toEqual(['TPL-CHUDI']);
    expect(chudiResult.tasks[0].taskId).toBe('CHD-1');
  });

  it('falls back safely to DEFAULT_ORDER_CHECKLIST for unknown or unmapped categories', () => {
    const templates = [
      {
        templateId: 'TPL-BLOUSE',
        department: 'STITCHING' as const,
        garmentCategories: ['Blouses'],
        isActive: true,
        version: 1,
        tasks: [{ taskId: 'BLS-1', title: 'Blouse task', mandatory: true, orderIndex: 1 }],
      },
    ];

    const fallbackResult = selectChecklistTasksForOrder('ORD-U1', ['Unknown Garment'], templates, SAMPLE_DEFAULT_CHECKLIST);
    expect(fallbackResult.usedFallback).toBe(true);
    expect(fallbackResult.matchedTemplateIds).toEqual([]);
    expect(fallbackResult.tasks.map((t) => t.taskId)).toEqual(['FD-1', 'CUT-4']);
    expect(fallbackResult.tasks[0].templateId).toBe('DEFAULT_ORDER_CHECKLIST');
  });
});

describe('Phase 1.1.2 — Production Milestones & FD-1 Separation', () => {
  it('never marks MS-MATERIAL-RECEIVED as completed just because FD-1 is completed', () => {
    const milestones = buildOrderMilestones({}, [
      { taskId: 'FD-1', status: 'COMPLETED', completedBy: 'FrontDesk' },
      { taskId: 'CUT-4', status: 'COMPLETED', completedBy: 'Master' },
    ]);

    expect(milestones).toHaveLength(PRODUCTION_MILESTONES.length);
    const materialReceived = milestones.find((m) => m.milestoneId === 'MS-MATERIAL-RECEIVED');
    const cuttingFinish = milestones.find((m) => m.milestoneId === 'MS-CUTTING-FINISH');

    expect(materialReceived?.status).toBe('PENDING');
    expect(materialReceived?.source).toBe('NONE');
    expect(cuttingFinish?.status).toBe('COMPLETED');
    expect(cuttingFinish?.source).toBe('LEGACY_TASK');
  });

  it('enforces role authorization and sequential milestone progression', () => {
    const initial = buildOrderMilestones({}, []);

    // Unauthorized role
    const unauth = validateMilestoneTransition('MS-MATERIAL-RECEIVED', 'COMPLETED', 'STITCHING', initial);
    expect(unauth.valid).toBe(false);
    expect(unauth.statusCode).toBe(403);

    // Out-of-sequence milestone
    const outOfSeq = validateMilestoneTransition('MS-CUTTING-FINISH', 'COMPLETED', 'CUTTING', initial);
    expect(outOfSeq.valid).toBe(false);
    expect(outOfSeq.statusCode).toBe(400);

    // Valid first milestone
    const validFirst = validateMilestoneTransition('MS-MATERIAL-RECEIVED', 'COMPLETED', 'FRONT_DESK', initial);
    expect(validFirst.valid).toBe(true);
  });
});
