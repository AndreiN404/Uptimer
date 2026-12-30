import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';

import { useI18n } from '../app/I18nContext';
import { formatDate } from '../utils/datetime';
import { formatDuration } from '../utils/duration';
import { formatError } from '../utils/errors';
import { Icon } from './icons';
import { Button, cn, EmptyState } from './ui';

export interface HistoryEntry {
  id: string;
  title: string;
  startedAt: number;
  endedAt: number | null;
  tag: ReactNode;
  facts: Array<{ label: string; value: string }>;
  detail: ReactNode;
}

interface HistorySection {
  id: string;
  title: string;
  entries: HistoryEntry[];
}

function HistoryRow({ entry, timeZone }: { entry: HistoryEntry; timeZone: string }) {
  const { locale } = useI18n();
  const panelId = useId();
  const [open, setOpen] = useState(() => window.location.hash === `#${entry.id}`);
  const day = formatDate(entry.startedAt, timeZone, locale, { month: 'short', day: 'numeric' });
  const duration = entry.endedAt === null ? null : formatDuration(entry.endedAt - entry.startedAt);

  return (
    <li id={entry.id}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 p-4 text-left hover:bg-panel sm:flex-nowrap"
        >
          <span className="type-code hidden w-[52px] shrink-0 text-accent sm:block">{day}</span>
          <span className="type-ui-strong min-w-0 flex-1 basis-3/4 break-words text-primary sm:basis-0">
            {entry.title}
          </span>
          <span className="type-ui order-3 flex-1 basis-3/5 text-muted sm:order-none sm:flex-none sm:basis-auto">
            <span className="sm:hidden">
              {day}
              {duration && ', '}
            </span>
            {duration}
          </span>
          <span className="order-4 sm:order-none">{entry.tag}</span>
          <Icon
            name="chevron-down"
            className={cn(
              'shrink-0 text-muted transition-transform sm:order-none',
              open && 'rotate-180',
            )}
          />
        </button>
      </h3>
      {open && (
        <div id={panelId} className="space-y-6 px-4 pb-6 pt-2 sm:pl-[84px]">
          <dl className="type-ui grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-1">
            {entry.facts.map((fact) => (
              <div key={fact.label} className="contents">
                <dt className="text-muted">{fact.label}</dt>
                <dd className="text-secondary">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {entry.detail}
        </div>
      )}
    </li>
  );
}

function OnThisPage({ sections }: { sections: HistorySection[] }) {
  const { t } = useI18n();
  const [activeId, setActiveId] = useState(sections[0]?.id);

  useEffect(() => {
    const update = () => {
      const passed = sections.filter(
        (section) => (document.getElementById(section.id)?.getBoundingClientRect().top ?? 1) <= 120,
      );
      setActiveId((passed.at(-1) ?? sections[0])?.id);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [sections]);

  return (
    <nav aria-label={t('history.on_this_page')} className="sticky top-[108px]">
      <p className="type-ui-strong mb-2 border-b pb-2.5 text-primary">
        {t('history.on_this_page')}
      </p>
      <ul>
        {sections.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              aria-current={section.id === activeId ? 'true' : undefined}
              className={cn(
                'type-small block py-[5px]',
                section.id === activeId ? 'text-accent' : 'text-muted hover:text-primary',
              )}
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function HistoryList({
  title,
  lede,
  upcoming = [],
  entries,
  timeZone,
  emptyText,
  isLoading,
  error,
  errorText,
  hasMore,
  isFetching,
  onLoadMore,
}: {
  title: string;
  lede: string;
  upcoming?: HistoryEntry[];
  entries: HistoryEntry[];
  timeZone: string;
  emptyText: string;
  isLoading: boolean;
  error: unknown;
  errorText: string;
  hasMore: boolean;
  isFetching: boolean;
  onLoadMore: () => void;
}) {
  const { locale, t } = useI18n();

  const sections = useMemo<HistorySection[]>(() => {
    const months = new Map<string, HistorySection>();
    for (const entry of entries) {
      const key = formatDate(entry.startedAt, timeZone, 'en-CA', {
        year: 'numeric',
        month: '2-digit',
      });
      const section = months.get(key) ?? {
        id: `month-${key}`,
        title: formatDate(entry.startedAt, timeZone, locale, { year: 'numeric', month: 'long' }),
        entries: [],
      };
      section.entries.push(entry);
      months.set(key, section);
    }
    return [
      ...(upcoming.length > 0
        ? [{ id: 'upcoming', title: t('common.upcoming'), entries: upcoming }]
        : []),
      ...[...months.values()].sort((a, b) => b.id.localeCompare(a.id)),
    ];
  }, [entries, locale, t, timeZone, upcoming]);

  const hasSections = sections.length > 0;
  useEffect(() => {
    if (!hasSections || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [hasSections]);

  return (
    <div className="flex justify-between gap-12">
      <div className="min-w-0 max-w-[752px] flex-1">
        <h1 className="type-h1 text-primary">{title}</h1>
        <p className="type-lede mt-2 text-secondary lg:mt-4">{lede}</p>

        <div className="mt-10 space-y-10 lg:mt-12 lg:space-y-12">
          {sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2 className="type-h2 mb-4 text-primary">{section.title}</h2>
              <ul className="divide-y overflow-hidden rounded-control border">
                {section.entries.map((entry) => (
                  <HistoryRow key={entry.id} entry={entry} timeZone={timeZone} />
                ))}
              </ul>
            </section>
          ))}

          {isLoading ? (
            <div className="space-y-px" role="status" aria-label={t('common.loading')}>
              {Array.from({ length: 4 }, (_, idx) => (
                <div key={idx} className="ui-skeleton h-14" />
              ))}
            </div>
          ) : error ? (
            <p className="type-ui text-danger" role="alert">
              {formatError(error) ?? errorText}
            </p>
          ) : (
            entries.length === 0 && <EmptyState>{emptyText}</EmptyState>
          )}

          {hasMore && (
            <Button variant="secondary" onClick={onLoadMore} disabled={isFetching}>
              {isFetching ? t('common.loading_ellipsis') : t('common.load_more')}
            </Button>
          )}
        </div>
      </div>

      {hasSections && (
        <aside className="hidden w-56 shrink-0 lg:block">
          <OnThisPage sections={sections} />
        </aside>
      )}
    </div>
  );
}
