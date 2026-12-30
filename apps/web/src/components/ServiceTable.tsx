import type { HomepageMonitorCard, UptimeRatingLevel } from '../api/types';
import { useI18n } from '../app/I18nContext';
import {
  formatLatency,
  formatPct,
  getUptimeHealth,
  UPTIME_HEALTH_BG,
  UPTIME_HEALTH_LEVELS,
  UPTIME_HEALTH_TEXT,
} from '../utils/uptime';
import { HEARTBEAT_COUNT, HeartbeatBar } from './HeartbeatBar';
import { Icon } from './icons';
import { UptimeBar30d } from './UptimeBar30d';
import { cn, EmptyState, StatusLabel } from './ui';

export interface ServiceGroup {
  name: string;
  monitors: HomepageMonitorCard[];
}

const GRID_CLASS =
  'md:grid md:items-center md:gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_64px_72px_16px] lg:grid-cols-[minmax(0,240fr)_minmax(0,327fr)_minmax(0,239fr)_64px_72px_16px]';

function averageLatency(strip: HomepageMonitorCard['heartbeat_strip']): number | null {
  const latencies = strip.latency_ms.filter(
    (latency, index): latency is number =>
      strip.status_codes[index] === 'u' && typeof latency === 'number' && Number.isFinite(latency),
  );
  if (latencies.length === 0) return null;
  return Math.round(latencies.reduce((sum, latency) => sum + latency, 0) / latencies.length);
}

export function ServiceLegend() {
  const { t } = useI18n();
  return (
    <ul className="type-small flex flex-wrap gap-x-5 gap-y-1 text-muted">
      {UPTIME_HEALTH_LEVELS.map((health) => (
        <li key={health} className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('h-3 w-2 rounded-sm', UPTIME_HEALTH_BG[health])} />
          {t(`uptime_health.${health}`)}
        </li>
      ))}
    </ul>
  );
}

function ServiceRow({
  monitor,
  ratingLevel,
  timeZone,
  onSelect,
  onDayClick,
}: {
  monitor: HomepageMonitorCard;
  ratingLevel: UptimeRatingLevel;
  timeZone: string;
  onSelect: () => void;
  onDayClick: (dayStartAt: number) => void;
}) {
  const { t } = useI18n();
  const uptimePct = monitor.uptime_30d?.uptime_pct ?? null;
  const latency = formatLatency(averageLatency(monitor.heartbeat_strip));
  const uptime = uptimePct === null ? '-' : formatPct(uptimePct);
  const uptimeClass = UPTIME_HEALTH_TEXT[getUptimeHealth(uptimePct, ratingLevel)];

  return (
    <li
      className={cn(
        'relative px-4 py-4 transition-colors hover:bg-panel md:px-5 [&:not(:last-child)]:border-b',
        GRID_CLASS,
      )}
    >
      <div className="flex items-center justify-between gap-3 md:block">
        <h4 className="min-w-0">
          <button
            type="button"
            onClick={onSelect}
            className="type-ui-strong block w-full truncate text-left text-primary after:absolute after:inset-0"
          >
            {monitor.name}
          </button>
        </h4>
        <div className="flex shrink-0 items-center gap-3 md:mt-1">
          <StatusLabel status={monitor.status} />
          <span className="type-small hidden uppercase text-muted md:inline">{monitor.type}</span>
          {monitor.is_stale && (
            <span className="type-small text-warning">{t('monitor_card.stale')}</span>
          )}
          <Icon name="chevron-right" className="text-muted md:hidden" />
        </div>
      </div>

      <div className="mt-3 md:mt-0">
        <div className="mb-2 flex items-center justify-between gap-3 md:hidden">
          <span className="type-small text-muted">{t('monitor_card.availability_30d')}</span>
          <span className={cn('type-code', uptimeClass)}>{uptime}</span>
        </div>
        <div className="relative z-10">
          <UptimeBar30d
            strip={monitor.uptime_day_strip}
            ratingLevel={ratingLevel}
            timeZone={timeZone}
            onDayClick={onDayClick}
          />
        </div>
      </div>

      <div className="mt-3 md:hidden lg:mt-0 lg:block">
        <div className="mb-2 flex items-center justify-between gap-3 lg:hidden">
          <span className="type-small text-muted">
            {t('monitor_card.last_checks', { count: HEARTBEAT_COUNT })}
          </span>
          <span className="type-code text-secondary">{latency}</span>
        </div>
        <div className="relative z-10 cursor-pointer" onClick={onSelect}>
          <HeartbeatBar strip={monitor.heartbeat_strip} timeZone={timeZone} />
        </div>
      </div>

      <div className="type-code hidden text-right text-secondary md:block">
        <span className="sr-only">{t('status_page.average')}: </span>
        {latency}
      </div>
      <div className={cn('type-code hidden text-right md:block', uptimeClass)}>
        <span className="sr-only">{t('status_page.uptime')}: </span>
        {uptime}
      </div>
      <Icon name="chevron-right" className="hidden text-muted md:block" />
    </li>
  );
}

export function ServiceTable({
  groups,
  ratingLevel,
  timeZone,
  onSelect,
  onDayClick,
}: {
  groups: ServiceGroup[];
  ratingLevel: UptimeRatingLevel;
  timeZone: string;
  onSelect: (monitorId: number) => void;
  onDayClick: (monitorId: number, dayStartAt: number) => void;
}) {
  const { t } = useI18n();
  if (groups.length === 0) return <EmptyState>{t('status_page.no_monitors')}</EmptyState>;

  return (
    <div className="overflow-hidden rounded-control border">
      <div
        aria-hidden="true"
        className={cn(
          'type-small-strong hidden border-b bg-panel px-5 py-3 text-muted',
          GRID_CLASS,
        )}
      >
        <span>{t('status_page.service')}</span>
        <span>{t('monitor_card.availability_30d')}</span>
        <span className="hidden lg:inline">
          {t('monitor_card.last_checks', { count: HEARTBEAT_COUNT })}
        </span>
        <span className="text-right">{t('status_page.average')}</span>
        <span className="text-right">{t('status_page.uptime')}</span>
      </div>
      {groups.map((group) => (
        <section key={group.name} className="[&:not(:last-child)]:border-b">
          <h3 className="type-card flex items-baseline gap-2 px-4 pb-2 pt-5 text-primary md:px-5">
            {group.name}
            <span className="type-small font-sans font-normal tracking-normal text-muted">
              {group.monitors.length}
            </span>
          </h3>
          <ul>
            {group.monitors.map((monitor) => (
              <ServiceRow
                key={monitor.id}
                monitor={monitor}
                ratingLevel={ratingLevel}
                timeZone={timeZone}
                onSelect={() => onSelect(monitor.id)}
                onDayClick={(dayStartAt) => onDayClick(monitor.id, dayStartAt)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
