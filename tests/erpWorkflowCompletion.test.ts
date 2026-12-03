import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const schema = fs.readFileSync(path.resolve('prisma/schema.prisma'), 'utf8');

describe('ERP Workflow Completion Models (Prisma MySQL)', () => {
  it('defines OrderChecklistTask model and composite (orderId, taskId) primary key', () => {
    expect(schema).toContain('model OrderChecklistTask');
    expect(schema).toMatch(/model OrderChecklistTask[\s\S]*?@@id\(\[orderId, taskId\]\)/);
  });

  it('defines ChecklistTemplate model with tasks relation', () => {
    expect(schema).toContain('model ChecklistTemplate');
    expect(schema).toMatch(/model ChecklistTemplate[\s\S]*?templateId\s+String\s+@id/);
    expect(schema).toMatch(/model ChecklistTemplate[\s\S]*?tasks\s+ChecklistTemplateTask\[\]/);
  });

  it('defines OperationalAlert model and alertKey primary key', () => {
    expect(schema).toContain('model OperationalAlert');
    expect(schema).toMatch(/model OperationalAlert[\s\S]*?alertKey\s+String\s+@id/);
  });
});
