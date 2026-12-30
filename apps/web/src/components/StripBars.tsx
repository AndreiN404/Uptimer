import { useMemo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface StripBar {
  fill: 'up' | 'degraded' | 'down' | 'maintenance' | 'none';
  height: number;
}

interface StripBarsProps {
  bars: StripBar[];
  barWidth: number;
  gap: number;
  height: number;
  radius: number;
}

function barPath(x: number, y: number, width: number, height: number, r: number): string {
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  const w = width - 2 * r;
  const h = height - 2 * r;
  return `M${x + r} ${y}h${w}${arc(r, r)}v${h}${arc(-r, r)}h${-w}${arc(-r, -r)}v${-h}${arc(r, -r)}z`;
}

/** One path per colour, so long strips stay cheap and follow the theme without re-rendering. */
export function StripBars({ bars, barWidth, gap, height, radius }: StripBarsProps) {
  const paths = useMemo(() => {
    const byFill = new Map<StripBar['fill'], string>();
    bars.forEach((bar, index) => {
      const barHeight = Math.round(bar.height * 10) / 10;
      const y = Math.round((height - barHeight) * 10) / 10;
      const path = barPath(index * (barWidth + gap), y, barWidth, barHeight, radius);
      byFill.set(bar.fill, (byFill.get(bar.fill) ?? '') + path);
    });
    return [...byFill.entries()];
  }, [barWidth, bars, gap, height, radius]);

  return (
    <svg
      viewBox={`0 0 ${bars.length * (barWidth + gap) - gap} ${height}`}
      preserveAspectRatio="none"
      className="block h-full w-full"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map(([fill, d]) => (
        <path key={fill} d={d} fill={`var(--status-${fill})`} />
      ))}
    </svg>
  );
}

const TOOLTIP_EDGE = 110;

export function ChartTooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  const left = Math.max(TOOLTIP_EDGE, Math.min(window.innerWidth - TOOLTIP_EDGE, x));
  return createPortal(
    <div
      className="type-small pointer-events-none fixed z-50 w-max max-w-[220px] rounded-control border border-control bg-subtle px-3 py-2 text-muted shadow-raised"
      style={{ left, top: y, transform: 'translate(-50%, calc(-100% - 8px))' }}
    >
      {children}
    </div>,
    document.body,
  );
}
