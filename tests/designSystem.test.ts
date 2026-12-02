import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GIRIRAJ_TOKENS } from '../src/styles/designTokens';
import {
  Button,
  Input,
  Select,
  Textarea,
  FormField,
  StatusBadge,
  DataTable,
  Pagination,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../src/components/ui';

describe('Phase 2B — Design System & Reusable UI Components', () => {
  it('exports approved Giriraj brand colour tokens', () => {
    expect(GIRIRAJ_TOKENS.colors.burgundy).toBe('#571B2A');
    expect(GIRIRAJ_TOKENS.colors.warmIvory).toBe('#F8F5EF');
    expect(GIRIRAJ_TOKENS.colors.champagneGold).toBe('#B99A67');
  });

  it('renders Button variants and disabled loading state', () => {
    const html = renderToStaticMarkup(
      React.createElement(Button, { variant: 'primary', loading: true }, 'Save Order')
    );
    expect(html).toContain('Save Order');
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-busy="true"');
  });

  it('renders FormField with required indicator and validation error', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        FormField,
        { label: 'Mobile', htmlFor: 'mob', required: true, error: 'Invalid mobile' },
        React.createElement(Input, { id: 'mob', hasError: true })
      )
    );
    expect(html).toContain('Mobile');
    expect(html).toContain('*');
    expect(html).toContain('Invalid mobile');
    expect(html).toContain('aria-invalid="true"');
  });

  it('renders Select and Textarea cleanly', () => {
    const selHtml = renderToStaticMarkup(
      React.createElement(Select, {}, React.createElement('option', { value: 'A' }, 'Opt A'))
    );
    const txtHtml = renderToStaticMarkup(React.createElement(Textarea, { rows: 2 }));
    expect(selHtml).toContain('Opt A');
    expect(txtHtml).toContain('rows="2"');
  });

  it('maps known and unknown StatusBadge statuses safely', () => {
    const okHtml = renderToStaticMarkup(React.createElement(StatusBadge, { status: 'COMPLETED' }));
    const unkHtml = renderToStaticMarkup(React.createElement(StatusBadge, { status: 'CUSTOM_NEW' }));
    expect(okHtml).toContain('COMPLETED');
    expect(unkHtml).toContain('CUSTOM_NEW');
  });

  it('renders DataTable loading, empty, error, and data states', () => {
    const cols = [{ key: 'id', header: 'ID', render: (r: any) => r.id }];
    const emptyHtml = renderToStaticMarkup(
      React.createElement(DataTable, { columns: cols, data: [], getRowKey: (r: any) => r.id, emptyTitle: 'Nothing here' })
    );
    const errHtml = renderToStaticMarkup(
      React.createElement(DataTable, { columns: cols, data: [], error: 'API Down', getRowKey: (r: any) => r.id })
    );
    const dataHtml = renderToStaticMarkup(
      React.createElement(DataTable, { columns: cols, data: [{ id: 'ORD-1' }], getRowKey: (r: any) => r.id })
    );
    expect(emptyHtml).toContain('Nothing here');
    expect(errHtml).toContain('API Down');
    expect(dataHtml).toContain('ORD-1');
  });

  it('renders Pagination, LoadingState, EmptyState, and ErrorState', () => {
    const pagHtml = renderToStaticMarkup(
      React.createElement(Pagination, { page: 1, totalPages: 4, totalRecords: 100, onPageChange: () => {} })
    );
    const loadHtml = renderToStaticMarkup(React.createElement(LoadingState, { message: 'Fetching...' }));
    const empHtml = renderToStaticMarkup(React.createElement(EmptyState, { title: 'Empty' }));
    const errHtml = renderToStaticMarkup(React.createElement(ErrorState, { message: 'Failed', onRetry: () => {} }));
    expect(pagHtml).toContain('100 records');
    expect(loadHtml).toContain('Fetching...');
    expect(empHtml).toContain('Empty');
    expect(errHtml).toContain('Retry');
  });
});
