import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { useI18n } from '../app/I18nContext';
import { useApplyServerLocaleSetting } from '../app/useApplyServerLocaleSetting';
import { fetchPublicMaintenanceWindows, fetchStatus } from '../api/client';
import type { MaintenanceWindow } from '../api/types';
import { HistoryList, type HistoryEntry } from '../components/HistoryList';
import { PublicLayout } from '../components/layout';
import { Markdown } from '../components/Markdown';
import { Tag } from '../components/ui';
import { monitorNamesLabel } from '../i18n/labels';
import { formatDateTime, getBrowserTimeZone } from '../utils/datetime';

export function MaintenanceHistoryPage() {
  const { locale, t } = useI18n();

  const statusQuery = useQuery({ queryKey: ['status'], queryFn: fetchStatus });
  const timeZone = getBrowserTimeZone() ?? statusQuery.data?.site_timezone ?? 'UTC';
  useApplyServerLocaleSetting(statusQuery.data?.site_locale);

  const query = useInfiniteQuery({
    queryKey: ['public-maintenance-windows', 'history'],
    queryFn: ({ pageParam }) => fetchPublicMaintenanceWindows(20, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });

  useEffect(() => {
    document.title = t('maintenance_history.title');
  }, [t]);

  const { upcoming, entries } = useMemo(() => {
    const names = new Map((statusQuery.data?.monitors ?? []).map((m) => [m.id, m.name] as const));
    const toEntry = (
      window: MaintenanceWindow,
      state: 'active' | 'upcoming' | 'ended',
    ): HistoryEntry => ({
      id: `maintenance-${window.id}`,
      title: window.title,
      startedAt: window.starts_at,
      endedAt: window.ends_at,
      tag: <Tag tone={state === 'ended' ? 'neutral' : 'info'}>{t(`common.${state}`)}</Tag>,
      facts: [
        {
          label: t('common.affected'),
          value: monitorNamesLabel(window.monitor_ids, names, locale) || '-',
        },
        {
          label: t('common.starts'),
          value: formatDateTime(window.starts_at, timeZone, locale),
        },
        { label: t('common.ends'), value: formatDateTime(window.ends_at, timeZone, locale) },
      ],
      detail: window.message && <Markdown text={window.message} />,
    });

    const planned = statusQuery.data?.maintenance_windows;
    const past = new Map(
      (query.data?.pages ?? [])
        .flatMap((page) => page.maintenance_windows)
        .map((window) => [window.id, window] as const),
    );
    return {
      upcoming: [
        ...(planned?.active ?? []).map((window) => toEntry(window, 'active')),
        ...(planned?.upcoming ?? []).map((window) => toEntry(window, 'upcoming')),
      ],
      entries: [...past.values()].map((window) => toEntry(window, 'ended')),
    };
  }, [
    locale,
    query.data?.pages,
    statusQuery.data?.maintenance_windows,
    statusQuery.data?.monitors,
    t,
    timeZone,
  ]);

  return (
    <PublicLayout
      siteTitle={statusQuery.data?.site_title || 'Uptimer'}
      siteDescription={statusQuery.data?.site_description}
    >
      <HistoryList
        title={t('maintenance_history.title')}
        lede={t('maintenance_history.lede')}
        upcoming={upcoming}
        entries={entries}
        timeZone={timeZone}
        emptyText={t('status_page.no_past_maintenance')}
        isLoading={query.isLoading}
        error={query.error}
        errorText={t('history.failed_load_maintenance')}
        hasMore={query.hasNextPage}
        isFetching={query.isFetching}
        onLoadMore={() => void query.fetchNextPage()}
      />
    </PublicLayout>
  );
}
