import { describe, it, expect } from 'vitest';
import { OrderChecklistTaskModel } from '../server/models/OrderChecklistTask';
import { ChecklistTemplateModel } from '../server/models/ChecklistTemplate';
import { OperationalAlertModel } from '../server/models/OperationalAlert';

describe('ERP Workflow Completion Models', () => {
  it('validates OrderChecklistTaskModel schema and unique index', () => {
    const doc = new OrderChecklistTaskModel({
      taskId: 'CUT-1',
      orderId: 'GG-TEST-001',
      department: 'CUTTING',
      title: 'Order & measurements reviewed',
      mandatory: true,
      orderIndex: 1,
      status: 'PENDING',
    });
    expect(doc.validateSync()).toBeUndefined();
    const indexes = OrderChecklistTaskModel.schema.indexes();
    expect(indexes.some(([fields, opts]) => fields.orderId === 1 && fields.taskId === 1 && opts?.unique)).toBe(true);
  });

  it('validates ChecklistTemplateModel schema', () => {
    const tpl = new ChecklistTemplateModel({
      templateId: 'TPL-CUTTING-TEST',
      name: 'Standard Cutting',
      department: 'CUTTING',
      garmentCategories: ['Kurthi', 'Saree'],
      isActive: true,
      version: 1,
      tasks: [{ taskId: 'CUT-1', title: 'Check measurements', mandatory: true, orderIndex: 1 }],
    });
    expect(tpl.validateSync()).toBeUndefined();
  });

  it('validates OperationalAlertModel schema and deduplication key', () => {
    const alert = new OperationalAlertModel({
      alertKey: 'OVERDUE-GG-TEST-001-2026-11-29',
      orderId: 'GG-TEST-001',
      department: 'CUTTING',
      type: 'OVERDUE_ORDER',
      title: 'Overdue Order #GG-TEST-001',
      reason: 'Due date passed',
      isRead: false,
    });
    expect(alert.validateSync()).toBeUndefined();
  });
});
