import { describe, expect, it, vi } from 'vitest';
import { requirePermission } from '../server/middleware/auth';

function mockReqRes(method: string, user: any) {
  const req: any = { method, user };
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  const next = vi.fn();
  return { req, res, next };
}

describe('Phase 2.7 — RBAC Write-Action Enforcement', () => {
  it('blocks view-only SETTINGS worker from mutating admin endpoints (POST/PUT) while allowing GET', () => {
    const viewOnlyUser = {
      userId: 'U-1',
      username: 'viewer',
      fullName: 'Viewer',
      role: 'FRONT_DESK',
      branchIds: ['BR-001'],
      tokenVersion: 1,
      tabPermissions: {
        SETTINGS: { view: true, create: false, edit: false, delete: false, approve: false, export: false },
      },
    };

    const getCase = mockReqRes('GET', viewOnlyUser);
    requirePermission('admin')(getCase.req, getCase.res, getCase.next);
    expect(getCase.next).toHaveBeenCalledOnce();

    const putCase = mockReqRes('PUT', viewOnlyUser);
    requirePermission('admin')(putCase.req, putCase.res, putCase.next);
    expect(putCase.next).not.toHaveBeenCalled();
    expect(putCase.res.statusCode).toBe(403);
  });

  it('blocks view-only INVENTORY worker from mutating stock (POST) while allowing GET', () => {
    const viewOnlyInv = {
      userId: 'U-2',
      username: 'invview',
      fullName: 'Inv View',
      role: 'INVENTORY',
      branchIds: ['BR-001'],
      tokenVersion: 1,
      tabPermissions: {
        INVENTORY: { view: true, create: false, edit: false, delete: false, approve: false, export: false },
      },
    };

    const getCase = mockReqRes('GET', viewOnlyInv);
    requirePermission('inventory')(getCase.req, getCase.res, getCase.next);
    expect(getCase.next).toHaveBeenCalledOnce();

    const postCase = mockReqRes('POST', viewOnlyInv);
    requirePermission('inventory')(postCase.req, postCase.res, postCase.next);
    expect(postCase.next).not.toHaveBeenCalled();
    expect(postCase.res.statusCode).toBe(403);
  });
});
