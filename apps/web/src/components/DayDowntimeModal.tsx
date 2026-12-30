import { useMemo, useState } from 'react';

import type { Incident, MaintenanceWindow, Outage } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { formatDate, formatTime } from '../utils/datetime';
import { formatDuration } from '../utils/duration';
import { Dialog, DialogBody, Tag } from './ui';
import { computeDayDowntimeIntervals, computeIntervalTotalSeconds } from './UptimeBar30d';

type DayInterval = { start: number; end: number };

type ContextInterval = {
  start: number;
  end: number;
  kind: 'maintenance' | 'incident';
  label: string;
};

type ContextGroup = {
  start: number;
  end: number;
  kind: 'maintenance' | 'incident';
  label: string;
  downtime: DayInterval[];
};

function mergeIntervals(intervals: DayInterval[]): DayInterval[] {
  if (intervals.length === 0) return [];

  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: DayInterval[] = [];

  for (const it of sorted) {
    const prev = merged[merged.length - 1];
    if (!prev) {
      merged.push({ start: it.start, end: it.end });
      continue;
    }

    if (it.start <= prev.end) {
      prev.end = Math.max(prev.end, it.end);
      continue;
    }

    merged.push({ start: it.start, end: it.end });
  }

  return merged;
}

function clipInterval(interval: DayInterval, range: DayInterval): DayInterval | null {
  const start = Math.max(interval.start, range.start);
  const end = Math.min(interval.end, range.end);
  return end > start ? { start, end } : null;
}

function groupDowntimeByContext(
  downtime: DayInterval[],
  contexts: ContextInterval[],
): { groups: ContextGroup[]; outside: DayInterval[] } {
  if (downtime.length === 0) return { groups: [], outside: [] };

  const mergedDowntime = mergeIntervals(downtime);

  const mergedContexts: Array<ContextInterval & DayInterval> = contexts
    .map((c) => ({ ...c, start: c.start, end: c.end }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const groups: ContextGroup[] = [];
  for (const ctx of mergedContexts) {
    const overlappedDowntime = mergedDowntime
      .map((d) => clipInterval(d, ctx))
      .filter((x): x is DayInterval => x !== null);
    if (overlappedDowntime.length === 0) continue;
    groups.push({
      start: ctx.start,
      end: ctx.end,
      kind: ctx.kind,
      label: ctx.label,
      downtime: overlappedDowntime,
    });
  }

  const outside: DayInterval[] = [];
  for (const d of mergedDowntime) {
    let cursor = d.start;
    for (const ctx of mergedContexts) {
      if (ctx.end <= cursor) continue;
      if (ctx.start >= d.end) break;

      if (ctx.start > cursor) {
        outside.push({ start: cursor, end: Math.min(ctx.start, d.end) });
      }

      cursor = Math.max(cursor, ctx.end);
      if (cursor >= d.end) break;
    }

    if (cursor < d.end) {
      outside.push({ start: cursor, end: d.end });
    }
  }

  return { groups, outside };
}

function buildContextIntervals(
  dayStartAt: number,
  nowSec: number,
  maintenanceWindows: MaintenanceWindow[],
  incidents: Incident[],
): ContextInterval[] {
  const dayEndAt = dayStartAt + 86400;
  const capEndAt = dayStartAt <= nowSec && nowSec < dayEndAt ? nowSec : dayEndAt;

  const out: ContextInterval[] = [];

  for (const mw of maintenanceWindows) {
    const clipped = clipInterval(
      { start: mw.starts_at, end: mw.ends_at },
      { start: dayStartAt, end: capEndAt },
    );
    if (!clipped) continue;
    out.push({ start: clipped.start, end: clipped.end, kind: 'maintenance', label: mw.title });
  }

  for (const it of incidents) {
    const clipped = clipInterval(
      { start: it.started_at, end: it.resolved_at ?? capEndAt },
      { start: dayStartAt, end: capEndAt },
    );
    if (!clipped) continue;
    out.push({ start: clipped.start, end: clipped.end, kind: 'incident', label: it.title });
  }

  return out.sort(
    (a, b) => a.start - b.start || (a.kind === b.kind ? 0 : a.kind === 'maintenance' ? -1 : 1),
  );
}

// NOTE: Downtime is grouped separately for maintenance and incidents.

function IntervalList({
  intervals,
  formatRange,
}: {
  intervals: DayInterval[];
  formatRange: (interval: DayInterval) => string;
}) {
  return (
    <ul className="divide-y border-t">
      {intervals.map((interval) => (
        <li key={interval.start} className="flex items-center justify-between gap-4 px-4 py-3">
          <span className="type-ui text-secondary">{formatRange(interval)}</span>
          <span className="type-code text-primary">
            {formatDuration(interval.end - interval.start)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DayDowntimeModal({
  monitorName,
  dayStartAt,
  outages,
  maintenanceWindows,
  incidents,
  isLoading,
  error,
  onClose,
  timeZone,
}: {
  monitorName: string;
  dayStartAt: number;
  outages: Outage[];
  maintenanceWindows: MaintenanceWindow[];
  incidents: Incident[];
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  timeZone: string;
}) {
  const { locale, t } = useI18n();
  const [nowSec] = useState(() => Math.floor(Date.now() / 1000));

  const intervals = useMemo(
    () => computeDayDowntimeIntervals(dayStartAt, outages, nowSec),
    [dayStartAt, nowSec, outages],
  );

  const totalDowntimeSec = useMemo(() => computeIntervalTotalSeconds(intervals), [intervals]);

  const contextIntervals = useMemo(
    () => buildContextIntervals(dayStartAt, nowSec, maintenanceWindows, incidents),
    [dayStartAt, nowSec, maintenanceWindows, incidents],
  );

  const allGrouped = useMemo(
    () => groupDowntimeByContext(intervals, contextIntervals),
    [intervals, contextIntervals],
  );

  const formatRange = (interval: DayInterval) =>
    t('common.range', {
      start: formatTime(interval.start, { timeZone, hour12: false, locale }),
      end: formatTime(interval.end, { timeZone, hour12: false, locale }),
    });
  const isReady = !isLoading && !error;

  return (
    <Dialog
      eyebrow={t('day_downtime.monitor_title', { name: monitorName })}
      title={formatDate(dayStartAt, timeZone, locale, { dateStyle: 'long' })}
      meta={isReady && `${t('common.total')}: ${formatDuration(totalDowntimeSec)}`}
      size="sm"
      dismissOnBackdrop
      onClose={onClose}
    >
      <DialogBody className="space-y-6">
        {isLoading && (
          <div className="ui-skeleton h-28" role="status" aria-label={t('common.loading')} />
        )}
        {error && (
          <p className="type-ui text-danger" role="alert">
            {error}
          </p>
        )}
        {isReady && intervals.length === 0 && (
          <p className="type-ui text-muted">{t('day_downtime.no_downtime')}</p>
        )}
        {isReady &&
          allGrouped.groups.map((group) => (
            <section
              key={`${group.kind}-${group.start}-${group.label}`}
              className="overflow-hidden rounded-control border"
            >
              <div className="flex items-center justify-between gap-3 bg-panel p-4">
                <div className="min-w-0">
                  <h3 className="type-ui-strong text-primary">{group.label}</h3>
                  <p className="type-small mt-1 text-muted">{formatRange(group)}</p>
                </div>
                <Tag tone={group.kind === 'maintenance' ? 'info' : 'warning'}>
                  {t(
                    group.kind === 'maintenance'
                      ? 'day_downtime.kind_maintenance'
                      : 'day_downtime.kind_incident',
                  )}
                </Tag>
              </div>
              <IntervalList intervals={group.downtime} formatRange={formatRange} />
            </section>
          ))}
        {isReady && allGrouped.outside.length > 0 && (
          <section className="overflow-hidden rounded-control border">
            <h3 className="type-ui-strong bg-panel p-4 text-primary">
              {t('day_downtime.no_context')}
            </h3>
            <IntervalList intervals={allGrouped.outside} formatRange={formatRange} />
          </section>
        )}
      </DialogBody>
    </Dialog>
  );
}
