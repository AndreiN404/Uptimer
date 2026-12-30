import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { useI18n } from '../app/I18nContext';
import { useAdminSettings } from '../app/useAdminSettings';
import {
  fetchAdminAnalyticsOverview,
  fetchAdminMonitorAnalytics,
  fetchAdminMonitorOutages,
  fetchAdminMonitors,
} from '../api/client';
import type { AnalyticsOverviewRange, AnalyticsRange, Outage } from '../api/types';
import { AdminLayout, AdminPageHeader } from '../components/AdminLayout';
import { ChartEmpty, ChartLegend } from '../components/ChartFrame';
import { DailyLatencyChart } from '../components/DailyLatencyChart';
import { DailyUptimeChart } from '../components/DailyUptimeChart';
import { LatencyChart } from '../components/LatencyChart';
import { RecordTable } from '../components/RecordTable';
import {
  Button,
  EmptyState,
  Field,
  Notice,
  Panel,
  Segmented,
  SELECT_CLASS,
  StatTile,
} from '../components/ui';
import { formatDateTime } from '../utils/datetime';
import { formatDuration } from '../utils/duration';
import { formatLatency, formatPct } from '../utils/uptime';

const OVERVIEW_RANGES = (['24h', '7d'] as const).map((value) => ({ value, label: value }));
const MONITOR_RANGES = (['24h', '7d', '30d', '90d'] as const).map((value) => ({
  value,
  label: value,
}));

function formatOptionalDuration(seconds: number | null): string {
  return seconds === null ? '-' : formatDuration(seconds);
}

function TileSkeletons({ count }: { count: number }) {
  return Array.from({ length: count }, (_, idx) => (
    <div key={idx} className="ui-skeleton h-[102px]" />
  ));
}

function ChartPanel({
  title,
  legend,
  children,
}: {
  title: string;
  legend?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel className="min-w-0 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="type-card text-primary">{title}</h3>
        {legend}
      </div>
      {children}
    </Panel>
  );
}

export function AdminAnalytics() {
  const { locale, t } = useI18n();
  const { settings, timeZone } = useAdminSettings();

  const [overviewRange, setOverviewRange] = useState<AnalyticsOverviewRange>('24h');
  const [monitorRange, setMonitorRange] = useState<AnalyticsRange>('24h');
  const [selectedMonitorId, setSelectedMonitorId] = useState<number | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['admin-analytics-overview', overviewRange],
    queryFn: () => fetchAdminAnalyticsOverview(overviewRange),
  });

  const monitorsQuery = useQuery({
    queryKey: ['admin-monitors', 'for-analytics'],
    queryFn: () => fetchAdminMonitors(200),
  });

  const monitors = useMemo(
    () => monitorsQuery.data?.monitors ?? [],
    [monitorsQuery.data?.monitors],
  );

  useEffect(() => {
    if (!settings) return;
    setOverviewRange(settings.admin_default_overview_range);
    setMonitorRange(settings.admin_default_monitor_range);
  }, [settings]);

  useEffect(() => {
    if (monitors.length === 0) {
      setSelectedMonitorId(null);
      return;
    }

    const exists =
      selectedMonitorId !== null && monitors.some((monitor) => monitor.id === selectedMonitorId);

    if (!exists) {
      setSelectedMonitorId(monitors[0]?.id ?? null);
    }
  }, [monitors, selectedMonitorId]);

  const selectedMonitor = useMemo(
    () => monitors.find((monitor) => monitor.id === selectedMonitorId) ?? null,
    [monitors, selectedMonitorId],
  );

  const monitorAnalyticsQuery = useQuery({
    queryKey: ['admin-monitor-analytics', selectedMonitorId, monitorRange],
    queryFn: () => fetchAdminMonitorAnalytics(selectedMonitorId as number, monitorRange),
    enabled: selectedMonitorId !== null,
  });

  const outagesQuery = useInfiniteQuery({
    queryKey: ['admin-monitor-outages', selectedMonitorId, monitorRange],
    queryFn: ({ pageParam }) => {
      const opts: { range: AnalyticsRange; limit: number; cursor?: number } = {
        range: monitorRange,
        limit: 50,
      };
      if (typeof pageParam === 'number') opts.cursor = pageParam;
      return fetchAdminMonitorOutages(selectedMonitorId as number, opts);
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    enabled: selectedMonitorId !== null,
  });

  const outages = outagesQuery.data?.pages.flatMap((page) => page.outages) ?? [];

  const outageEnd = (outage: Outage) =>
    outage.ended_at ? (
      formatDateTime(outage.ended_at, timeZone, locale)
    ) : (
      <span className="text-danger">{t('admin_analytics.ongoing')}</span>
    );
  const overview = overviewQuery.data;
  const analytics = monitorAnalyticsQuery.data;

  return (
    <AdminLayout page="analytics" documentTitle={t('admin_analytics.analytics_title')}>
      <div className="space-y-10 lg:space-y-12">
        <AdminPageHeader
          title={t('admin_analytics.analytics_title')}
          lede={t('admin_dashboard.lede.analytics')}
        />

        <section aria-labelledby="analytics-overview" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="analytics-overview" className="type-h2 text-primary">
                {t('admin_analytics.overview_title')}
              </h2>
              <p className="type-small text-muted">{t('admin_analytics.overview_desc')}</p>
            </div>
            <Segmented
              label={t('admin_analytics.range')}
              value={overviewRange}
              options={OVERVIEW_RANGES}
              onChange={setOverviewRange}
            />
          </div>
          {overviewQuery.isError ? (
            <Notice tone="danger" title={t('admin_analytics.failed_overview')} />
          ) : (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              {overview ? (
                <>
                  <StatTile
                    label={t('admin_analytics.uptime')}
                    value={formatPct(overview.totals.uptime_pct)}
                  />
                  <StatTile label={t('admin_analytics.alerts')} value={overview.alerts.count} />
                  <StatTile
                    label={t('admin_analytics.longest_outage')}
                    value={formatOptionalDuration(overview.outages.longest_sec)}
                  />
                  <StatTile
                    label={t('admin_analytics.mttr')}
                    value={formatOptionalDuration(overview.outages.mttr_sec)}
                  />
                </>
              ) : (
                <TileSkeletons count={4} />
              )}
            </div>
          )}
        </section>

        <section aria-labelledby="analytics-monitor" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="analytics-monitor" className="type-h2 text-primary">
                {t('admin_analytics.monitor_title')}
              </h2>
              <p className="type-small text-muted">{t('admin_analytics.monitor_desc')}</p>
            </div>
            <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
              <Field label={t('admin_analytics.monitor_label')} className="w-full sm:w-[220px]">
                {(control) => (
                  <select
                    {...control}
                    value={selectedMonitorId ?? ''}
                    onChange={(e) => setSelectedMonitorId(Number(e.target.value))}
                    className={SELECT_CLASS}
                    disabled={monitors.length === 0}
                  >
                    {monitors.length === 0 && (
                      <option value="">{t('admin_analytics.no_monitors_available')}</option>
                    )}
                    {monitors.map((monitor) => (
                      <option key={monitor.id} value={monitor.id}>
                        {monitor.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Segmented
                label={t('admin_analytics.range')}
                value={monitorRange}
                options={MONITOR_RANGES}
                onChange={setMonitorRange}
              />
            </div>
          </div>

          {monitorsQuery.isSuccess && !selectedMonitor ? (
            <EmptyState>{t('admin_analytics.create_monitor_first')}</EmptyState>
          ) : monitorsQuery.isError || monitorAnalyticsQuery.isError ? (
            <Notice tone="danger" title={t('admin_analytics.failed_monitor')} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4 xl:grid-cols-5">
                {analytics ? (
                  <>
                    <StatTile
                      label={t('admin_analytics.uptime')}
                      value={formatPct(analytics.uptime_pct)}
                    />
                    <StatTile
                      label={t('admin_analytics.unknown')}
                      value={formatPct(analytics.unknown_pct)}
                    />
                    <StatTile
                      label={t('admin_analytics.downtime')}
                      value={formatDuration(analytics.downtime_sec)}
                    />
                    <StatTile
                      label={t('admin_analytics.p95')}
                      value={formatLatency(analytics.p95_latency_ms)}
                    />
                    <StatTile
                      label={t('admin_analytics.p50')}
                      value={formatLatency(analytics.p50_latency_ms)}
                    />
                  </>
                ) : (
                  <TileSkeletons count={5} />
                )}
              </div>
              {analytics ? (
                <div className="grid gap-3 lg:gap-4 xl:grid-cols-2">
                  <ChartPanel title={t('admin_analytics.daily_uptime')}>
                    {monitorRange === '24h' ? (
                      <ChartEmpty height={220}>{t('admin_analytics.daily_rollup_hint')}</ChartEmpty>
                    ) : (
                      <DailyUptimeChart points={analytics.daily} timeZone={timeZone} />
                    )}
                  </ChartPanel>
                  <ChartPanel
                    title={t('admin_analytics.latency')}
                    legend={monitorRange !== '24h' && <ChartLegend primary="P95" secondary="P50" />}
                  >
                    {monitorRange === '24h' ? (
                      <LatencyChart points={analytics.points} timeZone={timeZone} />
                    ) : (
                      <DailyLatencyChart points={analytics.daily} timeZone={timeZone} />
                    )}
                  </ChartPanel>
                </div>
              ) : (
                <div className="ui-skeleton h-72" />
              )}
            </>
          )}
        </section>

        {selectedMonitor && (
          <section aria-labelledby="analytics-outages" className="space-y-4">
            <h2 id="analytics-outages" className="type-h3 text-primary">
              {t('admin_analytics.outages')}
            </h2>
            {outagesQuery.isLoading ? (
              <div
                className="ui-skeleton h-40"
                role="status"
                aria-label={t('admin_analytics.loading_outages')}
              />
            ) : outagesQuery.isError ? (
              <Notice tone="danger" title={t('admin_analytics.failed_monitor')} />
            ) : outages.length === 0 ? (
              <EmptyState>{t('admin_analytics.no_outages')}</EmptyState>
            ) : (
              <RecordTable
                label={t('admin_analytics.outages')}
                rows={outages}
                columns={[
                  {
                    header: t('admin_analytics.outage_start'),
                    cell: (outage) => formatDateTime(outage.started_at, timeZone, locale),
                    className: 'whitespace-nowrap !text-primary',
                  },
                  {
                    header: t('admin_analytics.outage_end'),
                    cell: outageEnd,
                    className: 'whitespace-nowrap',
                  },
                  {
                    header: t('admin_analytics.initial_error'),
                    cell: (outage) => outage.initial_error ?? '-',
                  },
                  {
                    header: t('admin_analytics.last_error'),
                    cell: (outage) => outage.last_error ?? '-',
                  },
                ]}
                card={(outage) => ({
                  title: formatDateTime(outage.started_at, timeZone, locale),
                  lines: [
                    <>
                      {t('admin_analytics.outage_end')}: {outageEnd(outage)}
                    </>,
                    outage.last_error ?? outage.initial_error ?? '-',
                  ],
                })}
              />
            )}
            {outagesQuery.hasNextPage && (
              <Button
                variant="secondary"
                onClick={() => void outagesQuery.fetchNextPage()}
                disabled={outagesQuery.isFetchingNextPage}
              >
                {outagesQuery.isFetchingNextPage
                  ? t('common.loading_ellipsis')
                  : t('common.load_more')}
              </Button>
            )}
          </section>
        )}
      </div>
    </AdminLayout>
  );
}
