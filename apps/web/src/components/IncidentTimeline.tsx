import type { ReactNode } from 'react';

import type { Incident } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { incidentStatusLabel } from '../i18n/labels';
import { formatDateTime } from '../utils/datetime';
import { Markdown } from './Markdown';
import { cn } from './ui';

export function IncidentTimeline({
  incident,
  timeZone,
}: {
  incident: Pick<Incident, 'message' | 'started_at' | 'updates'>;
  timeZone: string;
}) {
  const { locale, t } = useI18n();
  const entries: Array<{ key: string; label: ReactNode; at: number; message: string }> = [
    ...[...incident.updates]
      .sort((a, b) => b.created_at - a.created_at || b.id - a.id)
      .map((update) => ({
        key: `update-${update.id}`,
        label: update.status ? incidentStatusLabel(update.status, t) : t('common.update'),
        at: update.created_at,
        message: update.message,
      })),
    ...(incident.message
      ? [
          {
            key: 'initial',
            label: t('status_page.initial_report'),
            at: incident.started_at,
            message: incident.message,
          },
        ]
      : []),
  ];

  return (
    <ol>
      {entries.map((entry, index) => {
        const isLast = index === entries.length - 1;
        return (
          <li key={entry.key} className={cn('relative pl-7', !isLast && 'pb-6')}>
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute bottom-[-2px] left-[5.5px] top-5 w-px bg-status-none"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'absolute left-0.5 top-1.5 h-2 w-2 rounded-full',
                index === 0 ? 'bg-[var(--text-primary)]' : 'bg-status-none',
              )}
            />
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="type-ui-strong text-primary">{entry.label}</span>
              <time
                dateTime={new Date(entry.at * 1000).toISOString()}
                className="type-small text-muted"
              >
                {formatDateTime(entry.at, timeZone, locale)}
              </time>
            </div>
            <div className="mt-1">
              <Markdown text={entry.message} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
