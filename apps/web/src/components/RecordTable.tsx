import type { ReactNode } from 'react';

import { useI18n } from '../app/I18nContext';
import { cn } from './ui';

export interface RecordColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

/** A table on wide screens and a list of the same records on phones. */
export function RecordTable<T extends { id: number }>({
  label,
  rows,
  columns,
  card,
  actions,
}: {
  label: string;
  rows: T[];
  columns: ReadonlyArray<RecordColumn<T>>;
  card: (row: T) => { title: string; tag?: ReactNode; lines: ReactNode[] };
  actions?: (row: T) => ReactNode;
}) {
  const { t } = useI18n();

  return (
    <>
      <div className="ui-table-scroll hidden md:block">
        <table className="ui-table" aria-label={label}>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.header} scope="col">
                  {column.header}
                </th>
              ))}
              {actions && (
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => (
                  <td key={column.header} className={column.className}>
                    {column.cell(row)}
                  </td>
                ))}
                {actions && (
                  <td>
                    <div className="flex items-center justify-end">{actions(row)}</div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label={label} className="divide-y rounded-control border md:hidden">
        {rows.map((row) => {
          const { title, tag, lines } = card(row);
          return (
            <li key={row.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="type-ui-strong min-w-0 break-words text-primary">{title}</p>
                {tag}
              </div>
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className={cn(
                    'type-small mt-1 break-words',
                    idx ? 'text-muted' : 'text-secondary',
                  )}
                >
                  {line}
                </div>
              ))}
              {actions && <div className="mt-2 flex items-center justify-end">{actions(row)}</div>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
