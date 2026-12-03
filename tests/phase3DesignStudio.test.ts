import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';

const schema = fs.readFileSync(path.resolve('prisma/schema.prisma'), 'utf8');

describe('Phase 3 — SavedDesign Prisma MySQL Schema & Validation', () => {
  it('defines SavedDesign model with DRAFT default status and version 1', () => {
    expect(schema).toContain('model SavedDesign');
    expect(schema).toMatch(/model SavedDesign[\s\S]*?status\s+String\s+@default\("DRAFT"\)/);
    expect(schema).toMatch(/model SavedDesign[\s\S]*?version\s+Int\s+@default\(1\)/);
  });

  it('requires customerId, garmentId, and designProjectId primary key', () => {
    expect(schema).toMatch(/model SavedDesign[\s\S]*?designProjectId\s+String\s+@id/);
    expect(schema).toMatch(/model SavedDesign[\s\S]*?customerId\s+String/);
    expect(schema).toMatch(/model SavedDesign[\s\S]*?garmentId\s+String/);
  });
});
