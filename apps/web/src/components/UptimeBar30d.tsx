import { useMemo, useState, type KeyboardEvent } from 'react';

import type { HomepageUptimeDayStrip, UptimeDayPreview, UptimeRatingLevel } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { formatDate } from '../utils/datetime';
import { formatDuration } from '../utils/duration';
import { formatPct, getUptimeHealth, UPTIME_HEALTH_BG } from '../utils/uptime';
import { ChartTooltip, StripBars, type StripBar } from './StripBars';

type DowntimeInterval = { start: number; end: number };

interface UptimeBar30dProps {
  strip: HomepageUptimeDayStrip;
  ratingLevel: UptimeRatingLevel;
  timeZone: string;
  onDayClick: (dayStartAt: number) => void;
}

const DAY_COUNT = 30;
const BAR_WIDTH = 8;
const BAR_GAP = 3;
const BAR_HEIGHT = 28;

const HEALTH_FILL = {
  healthy: 'up',
  reduced: 'degraded',
  poor: 'down',
  none: 'none',
} as const;

function decodeUptimeDayStrip(strip: HomepageUptimeDayStrip | undefined): UptimeDayPreview[] {
  if (!strip) return [];

  const count = Math.min(
    strip.day_start_at.length,
    strip.downtime_sec.length,
    strip.unknown_sec.length,
    strip.uptime_pct_milli.length,
  );
  const out: UptimeDayPreview[] = [];
  for (let index = 0; index < count; index += 1) {
    const milli = strip.uptime_pct_milli[index];
    out.push({
      day_start_at: strip.day_start_at[index] ?? 0,
      downtime_sec: strip.downtime_sec[index] ?? 0,
      unknown_sec: strip.unknown_sec[index] ?? 0,
      uptime_pct: milli === null || milli === undefined ? null : milli / 1000,
    });
  }
  return out;
}

function mergeIntervals(intervals: DowntimeInterval[]): DowntimeInterval[] {
  if (intervals.length === 0) return [];

  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: DowntimeInterval[] = [];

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

export function UptimeBar30d({ strip, ratingLevel, timeZone, onDayClick }: UptimeBar30dProps) {
  const { locale, t } = useI18n();
  const [active, setActive] = useState<{ index: number; x: number; y: number } | null>(null);
  const [tabIndexDay, setTabIndexDay] = useState<number | null>(null);

  const days = useMemo(() => decodeUptimeDayStrip(strip).slice(-DAY_COUNT), [strip]);
  const offset = DAY_COUNT - days.length;
  const bars = useMemo<StripBar[]>(
    () => [
      ...Array.from({ length: offset }, () => ({ fill: 'none' as const, height: BAR_HEIGHT })),
      ...days.map((day) => ({
        fill: HEALTH_FILL[getUptimeHealth(day.uptime_pct, ratingLevel)],
        height: BAR_HEIGHT,
      })),
    ],
    [days, offset, ratingLevel],
  );

  const show = (index: number, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    setActive({ index, x: rect.left + rect.width / 2, y: rect.top });
  };
  const hide = (index: number) =>
    setActive((current) => (current?.index === index ? null : current));

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...event.currentTarget.querySelectorAll('button')];
    const current = buttons.indexOf(event.target as HTMLButtonElement);
    const next = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    const target = next === undefined ? undefined : buttons[next];
    if (!target || next === undefined) return;
    event.preventDefault();
    setTabIndexDay(next);
    target.focus();
  };

  const activeDay = active ? days[active.index] : undefined;

  return (
    <div className="relative h-7" data-bar-chart>
      <StripBars bars={bars} barWidth={BAR_WIDTH} gap={BAR_GAP} height={BAR_HEIGHT} radius={1.5} />
      <div
        role="group"
        aria-label={t('monitor_card.availability_30d')}
        className="absolute inset-0 grid"
        style={{ gridTemplateColumns: `repeat(${DAY_COUNT}, minmax(0, 1fr))` }}
        onKeyDown={onKeyDown}
      >
        {days.map((day, index) => (
          <button
            key={day.day_start_at}
            type="button"
            tabIndex={index === (tabIndexDay ?? days.length - 1) ? 0 : -1}
            aria-label={`${formatDate(day.day_start_at, timeZone, locale)}: ${
              day.uptime_pct === null ? t('uptime.no_data') : formatPct(day.uptime_pct)
            }`}
            className="h-full w-full rounded-sm hover:ring-1 hover:ring-[var(--text-primary)]"
            style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
            onMouseEnter={(event) => show(index, event.currentTarget)}
            onMouseLeave={() => hide(index)}
            onFocus={(event) => show(index, event.currentTarget)}
            onBlur={() => hide(index)}
            onClick={() => onDayClick(day.day_start_at)}
          />
        ))}
      </div>
      {active && activeDay && (
        <ChartTooltip x={active.x} y={active.y}>
          <div className="type-small-strong text-primary">
            {formatDate(activeDay.day_start_at, timeZone, locale)}
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${UPTIME_HEALTH_BG[getUptimeHealth(activeDay.uptime_pct, ratingLevel)]}`}
            />
            {activeDay.uptime_pct === null
              ? t('uptime.no_data')
              : `${formatPct(activeDay.uptime_pct)} ${t('uptime.uptime')}`}
          </div>
          <div>
            {t('uptime.downtime')}: {formatDuration(activeDay.downtime_sec)}
          </div>
          {activeDay.unknown_sec > 0 && (
            <div>
              {t('uptime.unknown')}: {formatDuration(activeDay.unknown_sec)}
            </div>
          )}
        </ChartTooltip>
      )}
    </div>
  );
}

export function computeDayDowntimeIntervals(
  dayStartAt: number,
  outages: Array<{ started_at: number; ended_at: number | null }>,
  nowSec: number = Math.floor(Date.now() / 1000),
): DowntimeInterval[] {
  const dayEndAt = dayStartAt + 86400;
  const capEndAt = dayStartAt <= nowSec && nowSec < dayEndAt ? nowSec : dayEndAt;

  const intervals: DowntimeInterval[] = [];
  for (const o of outages) {
    const s = Math.max(o.started_at, dayStartAt);
    const e = Math.min(o.ended_at ?? capEndAt, capEndAt);
    if (e > s) intervals.push({ start: s, end: e });
  }

  return mergeIntervals(intervals);
}

export function computeIntervalTotalSeconds(intervals: DowntimeInterval[]): number {
  return intervals.reduce((acc, it) => acc + Math.max(0, it.end - it.start), 0);
}
