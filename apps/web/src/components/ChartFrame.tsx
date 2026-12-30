import type { ReactNode } from 'react';

const TICK = { fontSize: 12, fill: 'var(--text-muted)' };

export const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };
export const CHART_LINE = 'var(--chart-line)';
export const CHART_LINE_SECONDARY = 'var(--chart-line-secondary)';
export const CHART_GRID = { stroke: 'var(--border-subtle)', vertical: false };
export const CHART_CURSOR = { stroke: 'var(--border-strong)', strokeWidth: 1 };
export const CHART_X_AXIS = {
  tick: TICK,
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  minTickGap: 48,
};
export const CHART_Y_AXIS = { tick: TICK, tickLine: false, axisLine: false, width: 56 };
export const CHART_ACTIVE_DOT = { r: 5, strokeWidth: 0, fill: CHART_LINE };

export function ChartEmpty({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div className="type-ui flex items-center justify-center text-muted" style={{ height }}>
      {children}
    </div>
  );
}

export function ChartReadout({
  rows,
  label,
}: {
  rows: Array<{ name?: string; value: string }>;
  label: string;
}) {
  return (
    <div className="rounded-control border border-control bg-subtle px-3 py-2 shadow-raised">
      {rows.map((row) => (
        <div key={row.name ?? row.value} className="type-ui flex justify-between gap-4">
          {row.name && <span className="text-secondary">{row.name}</span>}
          <span className="font-medium text-primary">{row.value}</span>
        </div>
      ))}
      <div className="type-small text-muted">{label}</div>
    </div>
  );
}

export function ChartLegend({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <ul className="type-small flex gap-4 text-muted">
      {[
        { label: primary, color: CHART_LINE },
        { label: secondary, color: CHART_LINE_SECONDARY },
      ].map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-0.5 w-4 rounded-full"
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
