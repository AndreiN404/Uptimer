import type { UptimeColorTier, UptimeRatingLevel } from '../api/types';

// ──────── Thresholds ────────

export const UPTIME_THRESHOLDS_BY_LEVEL: Record<
  UptimeRatingLevel,
  {
    emerald: number;
    green: number;
    lime: number;
    yellow: number;
    amber: number;
    orange: number;
    red: number;
  }
> = {
  1: { emerald: 99.0, green: 98.0, lime: 97.0, yellow: 96.0, amber: 95.0, orange: 90.0, red: 80.0 },
  2: { emerald: 99.9, green: 99.5, lime: 99.0, yellow: 98.5, amber: 98.0, orange: 97.0, red: 95.0 },
  3: {
    emerald: 99.99,
    green: 99.95,
    lime: 99.9,
    yellow: 99.5,
    amber: 99.0,
    orange: 98.0,
    red: 97.0,
  },
  4: {
    emerald: 99.999,
    green: 99.995,
    lime: 99.99,
    yellow: 99.95,
    amber: 99.9,
    orange: 99.5,
    red: 99.0,
  },
  5: {
    emerald: 100.0,
    green: 99.999,
    lime: 99.995,
    yellow: 99.99,
    amber: 99.95,
    orange: 99.9,
    red: 99.5,
  },
};

// ──────── Tier resolution ────────

export function getUptimeTier(uptimePct: number, level: UptimeRatingLevel): UptimeColorTier {
  if (!Number.isFinite(uptimePct)) return 'slate';

  const t = UPTIME_THRESHOLDS_BY_LEVEL[level] ?? UPTIME_THRESHOLDS_BY_LEVEL[3];

  if (uptimePct >= t.emerald) return 'emerald';
  if (uptimePct >= t.green) return 'green';
  if (uptimePct >= t.lime) return 'lime';
  if (uptimePct >= t.yellow) return 'yellow';
  if (uptimePct >= t.amber) return 'amber';
  if (uptimePct >= t.orange) return 'orange';
  if (uptimePct >= t.red) return 'red';
  return 'rose';
}

// ──────── Display health ────────

/** What people see: the nine rating tiers folded into four levels. */
export type UptimeHealth = 'healthy' | 'reduced' | 'poor' | 'none';

export const UPTIME_HEALTH_LEVELS: readonly UptimeHealth[] = ['healthy', 'reduced', 'poor', 'none'];

export function getUptimeHealth(uptimePct: number | null, level: UptimeRatingLevel): UptimeHealth {
  if (uptimePct === null) return 'none';
  switch (getUptimeTier(uptimePct, level)) {
    case 'emerald':
    case 'green':
    case 'lime':
      return 'healthy';
    case 'yellow':
    case 'amber':
    case 'orange':
      return 'reduced';
    case 'red':
    case 'rose':
      return 'poor';
    case 'slate':
    default:
      return 'none';
  }
}

export const UPTIME_HEALTH_BG: Record<UptimeHealth, string> = {
  healthy: 'bg-status-up',
  reduced: 'bg-status-degraded',
  poor: 'bg-status-down',
  none: 'bg-status-none',
};

export const UPTIME_HEALTH_TEXT: Record<UptimeHealth, string> = {
  healthy: 'text-primary',
  reduced: 'text-warning',
  poor: 'text-danger',
  none: 'text-muted',
};

// ──────── Formatting ────────

export function formatPct(v: number): string {
  if (!Number.isFinite(v)) return '-';
  return `${v.toFixed(3)}%`;
}

export function formatLatency(v: number | null): string {
  return v === null ? '-' : `${v}ms`;
}
