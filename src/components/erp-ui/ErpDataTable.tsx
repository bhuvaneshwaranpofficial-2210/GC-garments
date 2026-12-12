import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';

export interface ErpTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T, index: number) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

export interface ErpDataTableProps<T> {
  data: T[];
  columns: ErpTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  loadingMessage?: string;
  pageSize?: number;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T, index: number) => string;
  toolbar?: React.ReactNode;
  initialSortKey?: string;
  initialSortDir?: 'asc' | 'desc';
  compact?: boolean;
}

export function ErpDataTable<T>({
  data,
  columns,
  rowKey,
  loading = false,
  error = null,
  emptyMessage = 'No records found.',
  loadingMessage = 'Loading records...',
  pageSize = 0,
  onRowClick,
  rowClassName,
  toolbar,
  initialSortKey,
  initialSortDir = 'asc',
  compact = true,
}: ErpDataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(initialSortKey || null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSortDir);
  const [page, setPage] = useState(1);

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return data;
    const getter = col.sortValue;
    return [...data].sort((a, b) => {
      const va = getter(a);
      const vb = getter(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      const sa = String(va ?? '').toLowerCase();
      const sb = String(vb ?? '').toLowerCase();
      return sortDir === 'asc' ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
  }, [data, columns, sortKey, sortDir]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(sortedData.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(() => {
    if (pageSize <= 0) return sortedData;
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, pageSize, safePage]);

  const handleSort = (col: ErpTableColumn<T>) => {
    if (!col.sortable || !col.sortValue) return;
    setPage(1);
    if (sortKey === col.key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  const thPad = compact ? 'px-3 py-2.5' : 'px-4 py-3';
  const tdPad = compact ? 'px-3 py-2' : 'px-4 py-2.5';

  return (
    <div className="bg-white rounded-[10px] border border-[#EFE8D8] shadow-[0_4px_14px_-10px_rgba(8,8,8,0.1)] overflow-hidden">
      {toolbar && (
        <div className="px-3.5 py-2.5 bg-white border-b border-[#EFE8D8] flex flex-wrap items-center justify-between gap-2.5">
          {toolbar}
        </div>
      )}

      {error ? (
        <div className="p-3.5 text-xs font-semibold text-[#B42335] bg-[#FCE8EB] border-b border-[#B42335]/30">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#111111] border-b-[1.5px] border-[#D6B66B] text-[12px] font-bold uppercase tracking-wider text-white">
              {columns.map((col) => {
                const alignCls =
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left';
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`${thPad} whitespace-nowrap select-none text-white ${alignCls} ${col.headerClassName || ''}`}
                  >
                    {col.sortable && col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider cursor-pointer text-white hover:text-[#D6B66B] ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-[#D6B66B]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-[#D6B66B]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-[#D6B66B]/65" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE8D8] text-[13px] text-[#080808]">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-[13px] text-[#4A3E2D]">
                  {loadingMessage}
                </td>
              </tr>
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-[13px] text-[#4A3E2D]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`bg-white even:bg-[#FFFDF7] hover:bg-[#F5EBD0]/50 transition-colors ${onRowClick ? 'cursor-pointer' : ''} ${
                    rowClassName ? rowClassName(row, idx) : ''
                  }`}
                >
                  {columns.map((col) => {
                    const alignCls =
                      col.align === 'right'
                        ? 'text-right tabular-nums'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    return (
                      <td
                        key={col.key}
                        className={`${tdPad} align-middle ${alignCls} ${col.cellClassName || ''}`}
                      >
                        {col.render(row, idx)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pageSize > 0 && totalPages > 1 && (
        <div className="px-3.5 py-2.5 bg-white border-t border-[#EFE8D8] flex items-center justify-between text-xs text-[#4A3E2D]">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sortedData.length)} of{' '}
            {sortedData.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2 rounded border border-[#EFE8D8] bg-white text-[#080808] hover:border-[#D6B66B] hover:bg-[#FFFDF7] disabled:opacity-40 cursor-pointer inline-flex items-center"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-semibold text-[#080808] px-1.5 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 px-2 rounded border border-[#EFE8D8] bg-white text-[#080808] hover:border-[#D6B66B] hover:bg-[#FFFDF7] disabled:opacity-40 cursor-pointer inline-flex items-center"
              aria-label="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
