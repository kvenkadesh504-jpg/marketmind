import type { ReactNode } from 'react';
import { cn } from '@/lib';
import { Skeleton } from './Skeleton';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  numeric?: boolean;
  className?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  getRowKey: (row: T, index: number) => string;
  caption?: string;
  isLoading?: boolean;
  loadingRows?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

const alignClasses: Record<'left' | 'center' | 'right', string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  caption,
  isLoading = false,
  loadingRows = 4,
  emptyTitle = 'No records available',
  emptyDescription = 'Records will appear here once data is loaded.',
  className,
}: DataTableProps<T>) {
  return (
    <div
      className={cn(
        'w-full min-w-0 max-w-full overflow-x-auto rounded-[6px] border border-deep-blue bg-surface',
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-deep-blue bg-surface-elevated/75">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.07em] text-text-secondary',
                  alignClasses[column.align ?? 'left'],
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-deep-blue/75">
          {isLoading ? (
            Array.from({ length: loadingRows }).map((_, rowIndex) => (
              <tr key={`skeleton-${rowIndex}`}>
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3.5">
                    <Skeleton variant="text" className="h-4 w-3/4" />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center">
                <p className="text-sm font-medium text-text-primary">{emptyTitle}</p>
                <p className="mt-1 text-xs text-text-secondary">{emptyDescription}</p>
              </td>
            </tr>
          ) : (
            data.map((row, index) => (
              <tr
                key={getRowKey(row, index)}
                className="transition-colors duration-100 hover:bg-canvas/70"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      'px-4 py-3.5 text-sm text-text-primary align-top',
                      alignClasses[column.align ?? 'left'],
                      column.numeric && 'font-mono tabular-nums',
                      column.className,
                    )}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
