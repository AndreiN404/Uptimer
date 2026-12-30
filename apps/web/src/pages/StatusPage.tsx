import { useQuery } from '@tanstack/react-query';
import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { useI18n } from '../app/I18nContext';
import { useApplyServerLocaleSetting } from '../app/useApplyServerLocaleSetting';
import {
  fetchLatency,
  fetchHomepage,
  fetchPublicDayContext,
  fetchPublicIncidents,
  fetchPublicMonitorOutages,
} from '../api/client';
import type {
  HomepageMonitorCard,
  Incident,
  IncidentSummary,
  MaintenanceWindowPreview,
  Outage,
  PublicHomepageResponse,
} from '../api/types';
import { DayDowntimeModal } from '../components/DayDowntimeModal';
import { Icon, type IconName } from '../components/icons';
import { IncidentTimeline } from '../components/IncidentTimeline';
import { PublicLayout } from '../components/layout';
import { Markdown } from '../components/Markdown';
import { ServiceLegend, ServiceTable } from '../components/ServiceTable';
import {
  buttonClass,
  cn,
  Dialog,
  DialogBody,
  EmptyState,
  Panel,
  StatTile,
  StatusLabel,
  Tag,
  type Tone,
} from '../components/ui';
import {
  incidentImpactLabel,
  incidentImpactTone,
  incidentStatusLabel,
  incidentStatusTone,
  monitorNamesLabel,
} from '../i18n/labels';
import type { MessageKey } from '../i18n/messages';
import { formatDateTime, formatRangeEnd, formatTime, getBrowserTimeZone } from '../utils/datetime';
import { formatLatency } from '../utils/uptime';

type BannerStatus = PublicHomepageResponse['banner']['status'];

const LatencyChart = lazy(async () => {
  const mod = await import('../components/LatencyChart');
  return { default: mod.LatencyChart };
});

const BANNERS: Record<
  BannerStatus,
  { box: string; icon: IconName; iconClass: string; title: MessageKey }
> = {
  operational: {
    box: 'border-success bg-success',
    icon: 'circle-check',
    iconClass: 'text-success',
    title: 'status_page.all_systems_operational',
  },
  partial_outage: {
    box: 'border-warning bg-warning',
    icon: 'triangle-alert',
    iconClass: 'text-warning',
    title: 'status_page.partial_system_outage',
  },
  major_outage: {
    box: 'border-danger bg-danger',
    icon: 'circle-x',
    iconClass: 'text-danger',
    title: 'status_page.major_system_outage',
  },
  maintenance: {
    box: 'border-info bg-info',
    icon: 'wrench',
    iconClass: 'text-info',
    title: 'status_page.scheduled_maintenance',
  },
  unknown: {
    box: 'border-subtle bg-panel',
    icon: 'circle-help',
    iconClass: 'text-muted',
    title: 'status_page.status_unknown',
  },
};

function StatusBanner({ data, timeZone }: { data: PublicHomepageResponse; timeZone: string }) {
  const { locale, t } = useI18n();
  const { banner } = data;
  const config = BANNERS[banner.status] ?? BANNERS.unknown;
  const reason =
    banner.source === 'incident' && banner.incident
      ? t('status_page.incident_prefix', { value: banner.incident.title })
      : banner.source === 'maintenance' && banner.maintenance_window
        ? t('status_page.maintenance_prefix', { value: banner.maintenance_window.title })
        : null;

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-surface border px-5 py-7 text-center lg:gap-4 lg:px-12 lg:py-10',
        config.box,
      )}
    >
      <Icon name={config.icon} size={40} strokeWidth={1} className={config.iconClass} />
      <div className="space-y-2 lg:space-y-3">
        <h1 className="type-display text-primary">{t(config.title)}</h1>
        <p className="type-lede text-secondary">
          {reason && `${reason}. `}
          {t('common.last_updated', { value: formatDateTime(data.generated_at, timeZone, locale) })}
        </p>
      </div>
    </div>
  );
}

function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 className="type-h2 text-primary">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function EventCard({
  title,
  tags,
  meta,
  className,
  children,
}: {
  title: ReactNode;
  tags: ReactNode;
  meta: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Panel className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <h3 className="type-card min-w-0 break-words text-primary">{title}</h3>
        <div className="flex gap-2">{tags}</div>
      </div>
      <p className="type-small mt-2 text-muted">{meta}</p>
      {children}
    </Panel>
  );
}

function ActiveIncident({
  incident,
  detail,
  isLoading,
  monitorNames,
  timeZone,
}: {
  incident: IncidentSummary;
  detail: Incident | undefined;
  isLoading: boolean;
  monitorNames: ReadonlyMap<number, string>;
  timeZone: string;
}) {
  const { locale, t } = useI18n();
  const started = t('status_page.started_at', {
    value: formatDateTime(incident.started_at, timeZone, locale),
  });
  const affects =
    detail && detail.monitor_ids.length > 0
      ? t('common.affects', { value: monitorNamesLabel(detail.monitor_ids, monitorNames, locale) })
      : '';

  return (
    <EventCard
      title={incident.title}
      className={
        incidentImpactTone(incident.impact) === 'neutral' ? 'border-control' : 'border-warning'
      }
      tags={
        <>
          <Tag tone={incidentImpactTone(incident.impact)}>
            {incidentImpactLabel(incident.impact, t)}
          </Tag>
          <Tag tone={incidentStatusTone(incident.status)}>
            {incidentStatusLabel(incident.status, t)}
          </Tag>
        </>
      }
      meta={`${started} ${affects}`}
    >
      <div className="mt-6">
        {isLoading && (
          <div className="ui-skeleton mb-6 h-12" role="status" aria-label={t('common.loading')} />
        )}
        {!isLoading && !detail && (
          <p className="type-ui mb-6 text-danger" role="alert">
            {t('status_page.failed_load_updates')}
          </p>
        )}
        <IncidentTimeline incident={detail ?? { ...incident, updates: [] }} timeZone={timeZone} />
      </div>
    </EventCard>
  );
}

function ResolvedIncidentCard({
  incident,
  timeZone,
}: {
  incident: IncidentSummary;
  timeZone: string;
}) {
  const { locale, t } = useI18n();
  const start = formatDateTime(incident.started_at, timeZone, locale);

  return (
    <EventCard
      title={
        <Link to={`/history/incidents#incident-${incident.id}`} className="hover:underline">
          {incident.title}
        </Link>
      }
      tags={
        <Tag tone={incidentStatusTone(incident.status)}>
          {incidentStatusLabel(incident.status, t)}
        </Tag>
      }
      meta={
        incident.resolved_at
          ? t('common.range', {
              start,
              end: formatRangeEnd(incident.started_at, incident.resolved_at, timeZone, locale),
            })
          : start
      }
    >
      {incident.message && (
        <div className="mt-3">
          <Markdown text={incident.message} />
        </div>
      )}
    </EventCard>
  );
}

function MaintenanceCard({
  window,
  state,
  monitorNames,
  timeZone,
}: {
  window: MaintenanceWindowPreview;
  state: 'active' | 'upcoming' | 'ended';
  monitorNames: ReadonlyMap<number, string>;
  timeZone: string;
}) {
  const { locale, t } = useI18n();
  const tone: Tone = state === 'ended' ? 'neutral' : 'info';
  const range = t('common.range', {
    start: formatDateTime(window.starts_at, timeZone, locale),
    end: formatRangeEnd(window.starts_at, window.ends_at, timeZone, locale),
  });
  const affects =
    window.monitor_ids.length > 0
      ? t('common.affects', { value: monitorNamesLabel(window.monitor_ids, monitorNames, locale) })
      : '';

  return (
    <EventCard
      title={window.title}
      tags={<Tag tone={tone}>{t(`common.${state}`)}</Tag>}
      meta={`${range}. ${affects}`}
    >
      {window.message && (
        <div className="mt-3">
          <Markdown text={window.message} />
        </div>
      )}
    </EventCard>
  );
}

function ViewAllLink({ to, label }: { to: string; label: string }) {
  const { t } = useI18n();
  return (
    <Link to={to} className={buttonClass('ghost', '-mr-3.5')} aria-label={label}>
      {t('common.view_all')}
      <Icon name="arrow-right" />
    </Link>
  );
}

function MonitorDetail({
  monitor,
  timeZone,
  onClose,
}: {
  monitor: HomepageMonitorCard;
  timeZone: string;
  onClose: () => void;
}) {
  const { locale, t } = useI18n();
  const { data, isLoading } = useQuery({
    queryKey: ['latency', monitor.id],
    queryFn: () => fetchLatency(monitor.id),
  });
  const latencies = (data?.points ?? [])
    .filter((point) => point.status === 'up' && point.latency_ms !== null)
    .map((point) => point.latency_ms as number);
  const chartFallback = (
    <div className="ui-skeleton h-60" role="status" aria-label={t('status_page.loading_chart')} />
  );

  return (
    <Dialog
      title={monitor.name}
      size="lg"
      dismissOnBackdrop
      onClose={onClose}
      meta={
        <div className="flex flex-wrap items-center gap-x-3">
          <StatusLabel status={monitor.status} />
          <span className="uppercase">{monitor.type}</span>
          <span>
            {monitor.last_checked_at
              ? t('monitor_card.last_check_at', {
                  value: formatTime(monitor.last_checked_at, { timeZone, hour12: false, locale }),
                })
              : t('monitor_card.never_checked')}
          </span>
        </div>
      }
    >
      <DialogBody className="space-y-6">
        {!isLoading && !data ? (
          <p className="type-ui text-danger" role="alert">
            {t('status_page.failed_load_data')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <StatTile
                label={t('status_page.average')}
                value={formatLatency(data?.avg_latency_ms ?? null)}
              />
              <StatTile
                label={t('status_page.p95')}
                value={formatLatency(data?.p95_latency_ms ?? null)}
              />
              <StatTile
                label={t('status_page.fastest')}
                value={formatLatency(latencies.length > 0 ? Math.min(...latencies) : null)}
              />
              <StatTile
                label={t('status_page.slowest')}
                value={formatLatency(latencies.length > 0 ? Math.max(...latencies) : null)}
              />
            </div>
            <section>
              <h3 className="type-card mb-4 text-primary">{t('status_page.latency_24h')}</h3>
              {data ? (
                <Suspense fallback={chartFallback}>
                  <LatencyChart points={data.points} height={240} timeZone={timeZone} />
                </Suspense>
              ) : (
                chartFallback
              )}
            </section>
          </>
        )}
      </DialogBody>
    </Dialog>
  );
}

function StatusPageSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t('common.loading')}>
      <div className="ui-skeleton h-48 !rounded-surface lg:h-[234px]" />
      <div className="ui-skeleton mb-4 mt-16 h-8 w-32" />
      <Panel className="divide-y">
        {Array.from({ length: 6 }, (_, idx) => (
          <div key={idx} className="flex items-center gap-6 px-5 py-6">
            <div className="ui-skeleton h-5 w-32" />
            <div className="ui-skeleton h-7 flex-1" />
          </div>
        ))}
      </Panel>
    </div>
  );
}

export function StatusPage() {
  const { t } = useI18n();
  const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null);
  const [selectedDay, setSelectedDay] = useState<{ monitorId: number; dayStartAt: number } | null>(
    null,
  );

  const homepageQuery = useQuery({
    queryKey: ['homepage'],
    queryFn: fetchHomepage,
    staleTime: 30_000,
    refetchInterval: 30_000,
    // Keep a recent injected homepage bootstrap stable through the current monitor window.
    // Immediate mount refetch can temporarily downgrade recent artifact data to UNKNOWN
    // before the next scheduled check has refreshed monitor_state/snapshots.
    refetchOnMount: (query) => {
      const data = query.state.data as PublicHomepageResponse | undefined;
      if (!data || typeof data.generated_at !== 'number') {
        return true;
      }
      return Date.now() - data.generated_at * 1000 > 60_000;
    },
  });

  const data = homepageQuery.data;
  const siteTitle = data?.site_title || 'Uptimer';
  const timeZone = getBrowserTimeZone() || data?.site_timezone || 'UTC';

  useApplyServerLocaleSetting(data?.site_locale);

  useEffect(() => {
    document.title = siteTitle;
  }, [siteTitle]);

  const outagesQuery = useQuery({
    queryKey: ['public-monitor-outages', selectedDay?.monitorId, selectedDay?.dayStartAt],
    queryFn: () =>
      fetchPublicMonitorOutages(selectedDay?.monitorId as number, { range: '30d', limit: 200 }),
    enabled: selectedDay !== null,
  });

  const dayContextQuery = useQuery({
    queryKey: ['public-day-context', selectedDay?.monitorId, selectedDay?.dayStartAt],
    queryFn: () =>
      fetchPublicDayContext(selectedDay?.monitorId as number, selectedDay?.dayStartAt as number),
    enabled: selectedDay !== null,
  });

  const activeIncidentsQuery = useQuery({
    queryKey: ['public-incidents', 'active'],
    queryFn: () => fetchPublicIncidents(20),
    enabled: (data?.active_incidents.length ?? 0) > 0,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  const currentDayOutages = useMemo((): Outage[] => {
    if (!selectedDay) return [];
    const all = outagesQuery.data?.outages ?? [];
    const dayStart = selectedDay.dayStartAt;
    const dayEnd = dayStart + 86400;
    return all.filter((o) => o.started_at < dayEnd && (o.ended_at ?? dayEnd) > dayStart);
  }, [outagesQuery.data?.outages, selectedDay]);

  const groupedMonitors = useMemo(() => {
    const groups = new Map<string, HomepageMonitorCard[]>();
    for (const monitor of data?.monitors ?? []) {
      const key = monitor.group_name?.trim() || t('status_page.group_ungrouped');
      const list = groups.get(key) ?? [];
      list.push(monitor);
      groups.set(key, list);
    }

    return [...groups.entries()].map(([name, monitors]) => ({ name, monitors }));
  }, [data?.monitors, t]);
  const monitorNames = useMemo(
    () => new Map((data?.monitors ?? []).map((m) => [m.id, m.name] as const)),
    [data?.monitors],
  );

  if (!data) {
    return (
      <PublicLayout siteTitle={siteTitle}>
        {homepageQuery.isLoading ? (
          <StatusPageSkeleton />
        ) : (
          <Panel className="px-6 py-16 text-center">
            <h1 className="type-h2 text-primary">{t('status_page.unable_to_load_status')}</h1>
            <p className="type-ui mt-2 text-muted">{t('status_page.check_connection')}</p>
          </Panel>
        )}
      </PublicLayout>
    );
  }

  const { active, upcoming } = data.maintenance_windows;
  const maintenanceWindows = [
    ...active.map((window) => ({ window, state: 'active' as const })),
    ...upcoming.map((window) => ({ window, state: 'upcoming' as const })),
  ];
  const resolvedIncident = data.resolved_incident_preview;
  const pastMaintenance = data.maintenance_history_preview;
  const selectedMonitor = data.monitors.find((monitor) => monitor.id === selectedMonitorId);
  const dayError = outagesQuery.isError
    ? t('status_page.failed_load_outages')
    : dayContextQuery.isError
      ? t('status_page.failed_load_context')
      : null;

  return (
    <PublicLayout siteTitle={siteTitle} siteDescription={data.site_description}>
      <div className="space-y-12 lg:space-y-16">
        <StatusBanner data={data} timeZone={timeZone} />

        {data.active_incidents.length > 0 && (
          <Section title={t('status_page.active_incidents')}>
            <div className="space-y-4">
              {data.active_incidents.map((incident) => (
                <ActiveIncident
                  key={incident.id}
                  incident={incident}
                  detail={activeIncidentsQuery.data?.incidents.find((it) => it.id === incident.id)}
                  isLoading={activeIncidentsQuery.isLoading}
                  monitorNames={monitorNames}
                  timeZone={timeZone}
                />
              ))}
            </div>
          </Section>
        )}

        <Section title={t('status_page.services')} aside={<ServiceLegend />}>
          <ServiceTable
            groups={groupedMonitors}
            ratingLevel={data.uptime_rating_level}
            timeZone={timeZone}
            onSelect={setSelectedMonitorId}
            onDayClick={(monitorId, dayStartAt) => setSelectedDay({ monitorId, dayStartAt })}
          />
        </Section>

        {maintenanceWindows.length > 0 && (
          <Section title={t('status_page.scheduled_maintenance')}>
            <div className="space-y-4">
              {maintenanceWindows.map(({ window, state }) => (
                <MaintenanceCard
                  key={window.id}
                  window={window}
                  state={state}
                  monitorNames={monitorNames}
                  timeZone={timeZone}
                />
              ))}
            </div>
          </Section>
        )}

        <div className="grid gap-12 md:grid-cols-2 md:gap-6">
          <Section
            title={t('status_page.incident_history')}
            aside={
              <ViewAllLink to="/history/incidents" label={t('status_page.view_all_incidents')} />
            }
          >
            {resolvedIncident ? (
              <ResolvedIncidentCard incident={resolvedIncident} timeZone={timeZone} />
            ) : (
              <EmptyState>{t('status_page.no_past_incidents')}</EmptyState>
            )}
          </Section>

          <Section
            title={t('status_page.maintenance_history')}
            aside={
              <ViewAllLink
                to="/history/maintenance"
                label={t('status_page.view_all_maintenance')}
              />
            }
          >
            {pastMaintenance ? (
              <MaintenanceCard
                window={pastMaintenance}
                state="ended"
                monitorNames={monitorNames}
                timeZone={timeZone}
              />
            ) : (
              <EmptyState>{t('status_page.no_past_maintenance')}</EmptyState>
            )}
          </Section>
        </div>
      </div>

      {selectedMonitor && (
        <MonitorDetail
          monitor={selectedMonitor}
          timeZone={timeZone}
          onClose={() => setSelectedMonitorId(null)}
        />
      )}

      {selectedDay && (
        <DayDowntimeModal
          monitorName={monitorNames.get(selectedDay.monitorId) ?? `#${selectedDay.monitorId}`}
          dayStartAt={selectedDay.dayStartAt}
          outages={currentDayOutages}
          maintenanceWindows={dayContextQuery.data?.maintenance_windows ?? []}
          incidents={dayContextQuery.data?.incidents ?? []}
          isLoading={outagesQuery.isLoading || dayContextQuery.isLoading}
          error={dayError}
          timeZone={timeZone}
          onClose={() => setSelectedDay(null)}
        />
      )}
    </PublicLayout>
  );
}
