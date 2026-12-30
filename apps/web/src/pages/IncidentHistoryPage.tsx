import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { useI18n } from '../app/I18nContext';
import { useApplyServerLocaleSetting } from '../app/useApplyServerLocaleSetting';
import { fetchPublicIncidents, fetchStatus } from '../api/client';
import { HistoryList, type HistoryEntry } from '../components/HistoryList';
import { IncidentTimeline } from '../components/IncidentTimeline';
import { PublicLayout } from '../components/layout';
import { Tag } from '../components/ui';
import { incidentImpactLabel, incidentImpactTone, monitorNamesLabel } from '../i18n/labels';
import { formatDateTime, getBrowserTimeZone } from '../utils/datetime';

export function IncidentHistoryPage() {
  const { locale, t } = useI18n();

  const statusQuery = useQuery({ queryKey: ['status'], queryFn: fetchStatus });
  const timeZone = getBrowserTimeZone() ?? statusQuery.data?.site_timezone ?? 'UTC';
  useApplyServerLocaleSetting(statusQuery.data?.site_locale);

  const query = useInfiniteQuery({
    queryKey: ['public-incidents', 'resolved'],
    queryFn: ({ pageParam }) => fetchPublicIncidents(20, pageParam, { resolvedOnly: true }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });

  useEffect(() => {
    document.title = t('incident_history.title');
  }, [t]);

  const entries = useMemo<HistoryEntry[]>(() => {
    const names = new Map((statusQuery.data?.monitors ?? []).map((m) => [m.id, m.name] as const));
    const incidents = new Map(
      (query.data?.pages ?? [])
        .flatMap((page) => page.incidents)
        .filter((incident) => incident.status === 'resolved')
        .map((incident) => [incident.id, incident] as const),
    );

    return [...incidents.values()].map((incident) => ({
      id: `incident-${incident.id}`,
      title: incident.title,
      startedAt: incident.started_at,
      endedAt: incident.resolved_at,
      tag: (
        <Tag tone={incidentImpactTone(incident.impact)}>
          {incidentImpactLabel(incident.impact, t)}
        </Tag>
      ),
      facts: [
        {
          label: t('common.affected'),
          value: monitorNamesLabel(incident.monitor_ids, names, locale) || '-',
        },
        {
          label: t('common.started'),
          value: formatDateTime(incident.started_at, timeZone, locale),
        },
        ...(incident.resolved_at
          ? [
              {
                label: t('common.resolved'),
                value: formatDateTime(incident.resolved_at, timeZone, locale),
              },
            ]
          : []),
      ],
      detail: <IncidentTimeline incident={incident} timeZone={timeZone} />,
    }));
  }, [locale, query.data?.pages, statusQuery.data?.monitors, t, timeZone]);

  return (
    <PublicLayout
      siteTitle={statusQuery.data?.site_title || 'Uptimer'}
      siteDescription={statusQuery.data?.site_description}
    >
      <HistoryList
        title={t('incident_history.title')}
        lede={t('incident_history.lede')}
        entries={entries}
        timeZone={timeZone}
        emptyText={t('status_page.no_past_incidents')}
        isLoading={query.isLoading}
        error={query.error}
        errorText={t('history.failed_load_incidents')}
        hasMore={query.hasNextPage}
        isFetching={query.isFetching}
        onLoadMore={() => void query.fetchNextPage()}
      />
    </PublicLayout>
  );
}
