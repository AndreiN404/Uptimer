import { useMemo, useState } from 'react';

import type { CheckStatus, Heartbeat, HomepageHeartbeatStrip } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { formatDateTime } from '../utils/datetime';
import { clampLatencyToCeiling, suggestLatencyAxisCeiling } from '../utils/latencyScale';
import { ChartTooltip, StripBars, type StripBar } from './StripBars';
import { StatusLabel } from './ui';

interface HeartbeatBarProps {
  strip: HomepageHeartbeatStrip;
  timeZone: string;
}

interface LatencyScale {
  min: number;
  span: number;
  ceiling: number | null;
}

export const HEARTBEAT_COUNT = 60;
const BAR_WIDTH = 3;
const BAR_GAP = 1;
const BAR_HEIGHT = 20;

const STATUS_FILL = {
  up: 'up',
  down: 'down',
  maintenance: 'maintenance',
  unknown: 'none',
} as const satisfies Record<CheckStatus, StripBar['fill']>;

function decodeStatusCode(code: string | undefined): CheckStatus {
  switch (code) {
    case 'u':
      return 'up';
    case 'd':
      return 'down';
    case 'm':
      return 'maintenance';
    case 'x':
    default:
      return 'unknown';
  }
}

function decodeHeartbeatStrip(strip: HomepageHeartbeatStrip | undefined): Heartbeat[] {
  if (!strip) return [];

  const out: Heartbeat[] = [];
  const count = Math.min(
    strip.checked_at.length,
    strip.latency_ms.length,
    strip.status_codes.length,
  );

  for (let index = 0; index < count; index += 1) {
    out.push({
      checked_at: strip.checked_at[index] ?? 0,
      status: decodeStatusCode(strip.status_codes[index]),
      latency_ms: strip.latency_ms[index] ?? null,
    });
  }

  return out;
}

function buildLatencyScale(heartbeats: Heartbeat[]): LatencyScale | null {
  const latencies: number[] = [];
  for (const hb of heartbeats) {
    if (hb.status !== 'up') continue;
    if (typeof hb.latency_ms !== 'number' || !Number.isFinite(hb.latency_ms)) continue;
    latencies.push(hb.latency_ms);
  }

  if (latencies.length === 0) return null;

  const ceiling = suggestLatencyAxisCeiling(latencies);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const latency of latencies) {
    const display = clampLatencyToCeiling(latency, ceiling);
    if (display < min) min = display;
    if (display > max) max = display;
  }

  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return { min, span: Math.max(1, max - min), ceiling };
}

function getBarHeight(heartbeat: Heartbeat, scale: LatencyScale | null): number {
  if (heartbeat.status === 'down') return BAR_HEIGHT;
  if (heartbeat.status !== 'up' || heartbeat.latency_ms === null || !scale) return 10;

  const latency = clampLatencyToCeiling(heartbeat.latency_ms, scale.ceiling);
  const normalized = Math.max(0, Math.min(1, (latency - scale.min) / scale.span));
  return 8 + normalized * (BAR_HEIGHT - 8);
}

export function HeartbeatBar({ strip, timeZone }: HeartbeatBarProps) {
  const { locale, t } = useI18n();
  const [active, setActive] = useState<{ index: number; x: number; y: number } | null>(null);

  // The API returns the newest check first; the strip reads left to right in time.
  const heartbeats = useMemo(
    () => decodeHeartbeatStrip(strip).slice(0, HEARTBEAT_COUNT).reverse(),
    [strip],
  );
  const offset = HEARTBEAT_COUNT - heartbeats.length;
  const bars = useMemo<StripBar[]>(() => {
    const scale = buildLatencyScale(heartbeats);
    return [
      ...Array.from({ length: offset }, () => ({ fill: 'none' as const, height: 4 })),
      ...heartbeats.map((heartbeat) => ({
        fill: STATUS_FILL[heartbeat.status],
        height: getBarHeight(heartbeat, scale),
      })),
    ];
  }, [heartbeats, offset]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999999, (event.clientX - rect.left) / rect.width));
    const slot = Math.floor(ratio * HEARTBEAT_COUNT);
    if (slot < offset) {
      setActive(null);
      return;
    }
    setActive({
      index: slot - offset,
      x: rect.left + ((slot + 0.5) / HEARTBEAT_COUNT) * rect.width,
      y: rect.top,
    });
  };

  const activeHeartbeat = active ? heartbeats[active.index] : undefined;

  return (
    <div
      className="h-5"
      role="img"
      aria-label={t('monitor_card.last_checks', { count: heartbeats.length })}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setActive(null)}
    >
      <StripBars bars={bars} barWidth={BAR_WIDTH} gap={BAR_GAP} height={BAR_HEIGHT} radius={0.5} />
      {active && activeHeartbeat && (
        <ChartTooltip x={active.x} y={active.y}>
          <div className="type-small-strong text-primary">
            {formatDateTime(activeHeartbeat.checked_at, timeZone, locale)}
          </div>
          <div className="flex items-center gap-3">
            <StatusLabel status={activeHeartbeat.status} />
            {activeHeartbeat.latency_ms !== null && <span>{activeHeartbeat.latency_ms}ms</span>}
          </div>
        </ChartTooltip>
      )}
    </div>
  );
}
