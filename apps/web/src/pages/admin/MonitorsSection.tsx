import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useMemo, useState } from 'react';

import { useI18n } from '../../app/I18nContext';
import { useAdminSettings } from '../../app/useAdminSettings';
import {
  assignMonitorsToGroup,
  createMonitor,
  deleteMonitor,
  fetchAdminMonitors,
  pauseMonitor,
  reorderMonitorGroups,
  resumeMonitor,
  testMonitor,
  updateMonitor,
} from '../../api/client';
import type { AdminMonitor } from '../../api/types';
import { AdminPageHeader } from '../../components/AdminLayout';
import { ConfirmDeleteDialog } from '../../components/ConfirmDialog';
import { MonitorForm } from '../../components/MonitorForm';
import {
  Button,
  CHECKBOX_CLASS,
  cn,
  Dialog,
  EmptyState,
  Field,
  IconButton,
  INPUT_CLASS,
  MenuButton,
  Notice,
  Segmented,
  SELECT_CLASS,
  StatusLabel,
  Tag,
  type Tone,
} from '../../components/ui';
import { statusLabel } from '../../i18n/labels';
import { messages } from '../../i18n/messages';
import { formatDate, formatDateTime, formatTime } from '../../utils/datetime';
import { formatError } from '../../utils/errors';
import { formatLatency } from '../../utils/uptime';

type ModalState =
  | { type: 'none' }
  | { type: 'create' }
  | { type: 'edit'; monitor: AdminMonitor }
  | { type: 'delete'; monitor: AdminMonitor };

type MonitorTestFeedback = {
  at: number;
  monitor: Awaited<ReturnType<typeof testMonitor>>['monitor'];
  result: Awaited<ReturnType<typeof testMonitor>>['result'];
};

type MonitorTestErrorState = {
  monitorId: number;
  at: number;
  message: string;
};

type MonitorSortMode = 'configured' | 'name' | 'status' | 'last_checked_at' | 'created_at';
type MonitorSortDirection = 'asc' | 'desc';
type MonitorGroupMode = 'grouped' | 'flat';
type MonitorGroupMeta = {
  label: string;
  count: number;
  sortOrder: number;
};

const GROUP_ORDER_STEP = 10;
const UNGROUPED_LABEL = 'Ungrouped';
const UNGROUPED_LABEL_ALIASES = [
  UNGROUPED_LABEL,
  ...new Set(
    Object.values(messages).map(
      (localeMessages) =>
        localeMessages['status_page.group_ungrouped'] ?? messages.en['status_page.group_ungrouped'],
    ),
  ),
];
const ALL_GROUPS_FILTER = '__all_groups__';

function monitorGroupLabel(monitor: Pick<AdminMonitor, 'group_name'>): string {
  const trimmed = monitor.group_name?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : UNGROUPED_LABEL;
}

function displayGroupLabel(groupLabel: string, ungroupedLabel: string): string {
  return groupLabel === UNGROUPED_LABEL ? ungroupedLabel : groupLabel;
}

function normalizeGroupInput(value: string, ungroupedLabel: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const aliases = [ungroupedLabel, ...UNGROUPED_LABEL_ALIASES];
  if (
    aliases.some((alias) => trimmed.localeCompare(alias, undefined, { sensitivity: 'base' }) === 0)
  ) {
    return null;
  }
  return trimmed;
}

function monitorStatusRank(status: AdminMonitor['status']): number {
  switch (status) {
    case 'down':
      return 0;
    case 'unknown':
      return 1;
    case 'maintenance':
      return 2;
    case 'paused':
      return 3;
    case 'up':
      return 4;
    default:
      return 5;
  }
}

function compareMonitors(
  a: AdminMonitor,
  b: AdminMonitor,
  mode: MonitorSortMode,
  direction: MonitorSortDirection,
  ungroupedLabel: string,
): number {
  const dir = direction === 'asc' ? 1 : -1;
  let cmp = 0;

  switch (mode) {
    case 'configured':
      cmp = a.group_sort_order - b.group_sort_order;
      if (cmp === 0) {
        cmp = displayGroupLabel(monitorGroupLabel(a), ungroupedLabel).localeCompare(
          displayGroupLabel(monitorGroupLabel(b), ungroupedLabel),
          undefined,
          {
            sensitivity: 'base',
          },
        );
      }
      if (cmp === 0) {
        cmp = a.sort_order - b.sort_order;
      }
      break;
    case 'name':
      cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      break;
    case 'status':
      cmp = monitorStatusRank(a.status) - monitorStatusRank(b.status);
      break;
    case 'last_checked_at':
      cmp = (a.last_checked_at ?? 0) - (b.last_checked_at ?? 0);
      break;
    case 'created_at':
      cmp = a.created_at - b.created_at;
      break;
    default:
      cmp = 0;
  }

  if (cmp !== 0) return cmp * dir;
  return (a.id - b.id) * dir;
}

const TEST_TONES: Record<MonitorTestFeedback['result']['status'], Tone> = {
  up: 'success',
  down: 'danger',
  maintenance: 'info',
  unknown: 'neutral',
};

export function MonitorsSection() {
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const { timeZone } = useAdminSettings();
  const ungroupedLabel = t('status_page.group_ungrouped');
  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [testingMonitorId, setTestingMonitorId] = useState<number | null>(null);
  const [monitorTestFeedback, setMonitorTestFeedback] = useState<MonitorTestFeedback | null>(null);
  const [monitorTestError, setMonitorTestError] = useState<MonitorTestErrorState | null>(null);
  const [monitorGroupReorderError, setMonitorGroupReorderError] = useState<string | null>(null);
  const [monitorGroupManageError, setMonitorGroupManageError] = useState<string | null>(null);
  const [selectedMonitorIds, setSelectedMonitorIds] = useState<number[]>([]);
  const [bulkTargetGroup, setBulkTargetGroup] = useState<string>('');
  const [bulkTargetGroupSortOrderInput, setBulkTargetGroupSortOrderInput] = useState<string>('');
  const [monitorSortMode, setMonitorSortMode] = useState<MonitorSortMode>('configured');
  const [monitorSortDirection, setMonitorSortDirection] = useState<MonitorSortDirection>('asc');
  const [monitorGroupMode, setMonitorGroupMode] = useState<MonitorGroupMode>('grouped');
  const [monitorGroupFilter, setMonitorGroupFilter] = useState<string>(ALL_GROUPS_FILTER);

  const monitorsQuery = useQuery({
    queryKey: ['admin-monitors'],
    queryFn: () => fetchAdminMonitors(),
  });

  const closeModal = () => setModal({ type: 'none' });

  const createMonitorMut = useMutation({
    mutationFn: createMonitor,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-monitors'] });
      closeModal();
    },
  });
  const updateMonitorMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof updateMonitor>[1] }) =>
      updateMonitor(id, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-monitors'] });
      closeModal();
    },
  });
  const deleteMonitorMut = useMutation({
    mutationFn: deleteMonitor,
    onSuccess: (_data, id) => {
      queryClient.setQueryData(
        ['admin-monitors'],
        (old: { monitors: AdminMonitor[] } | undefined) => ({
          monitors: (old?.monitors ?? []).filter((m) => m.id !== id),
        }),
      );
      closeModal();
    },
  });
  const refreshMonitor = (data: { monitor: AdminMonitor }) => {
    queryClient.setQueryData<{ monitors: AdminMonitor[] }>(['admin-monitors'], (old) => ({
      monitors: (old?.monitors ?? []).map((m) => (m.id === data.monitor.id ? data.monitor : m)),
    }));
  };
  const togglePauseMut = useMutation({
    mutationFn: (monitor: AdminMonitor) =>
      monitor.status === 'paused' ? resumeMonitor(monitor.id) : pauseMonitor(monitor.id),
    onSuccess: refreshMonitor,
  });

  const testMonitorMut = useMutation({
    mutationFn: testMonitor,
    onSuccess: (data) => {
      setMonitorTestFeedback({
        at: Math.floor(Date.now() / 1000),
        monitor: data.monitor,
        result: data.result,
      });
      setMonitorTestError(null);
    },
    onError: (err, monitorId) => {
      setMonitorTestError({
        monitorId,
        at: Math.floor(Date.now() / 1000),
        message: formatError(err) ?? t('admin_dashboard.monitor_test_failed_default'),
      });
      setMonitorTestFeedback(null);
    },
    onSettled: () => setTestingMonitorId(null),
  });

  const monitorGroupMetaByLabel = useMemo(() => {
    const byLabel = new Map<string, MonitorGroupMeta>();

    for (const monitor of monitorsQuery.data?.monitors ?? []) {
      const label = monitorGroupLabel(monitor);
      const existing = byLabel.get(label);

      if (!existing) {
        byLabel.set(label, {
          label,
          count: 1,
          sortOrder: monitor.group_sort_order,
        });
        continue;
      }

      existing.count += 1;
      if (monitor.group_sort_order < existing.sortOrder) {
        existing.sortOrder = monitor.group_sort_order;
      }
    }

    return byLabel;
  }, [monitorsQuery.data?.monitors]);

  const orderedMonitorGroups = useMemo(() => {
    return [...monitorGroupMetaByLabel.values()].sort((a, b) => {
      const orderCmp = a.sortOrder - b.sortOrder;
      if (orderCmp !== 0) return orderCmp;
      return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' });
    });
  }, [monitorGroupMetaByLabel]);

  const monitorGroupIndexByLabel = useMemo(
    () => new Map(orderedMonitorGroups.map((group, index) => [group.label, index] as const)),
    [orderedMonitorGroups],
  );

  const monitorGroupLabels = useMemo(
    () => orderedMonitorGroups.map((group) => group.label),
    [orderedMonitorGroups],
  );

  useEffect(() => {
    const available = new Set((monitorsQuery.data?.monitors ?? []).map((m) => m.id));
    setSelectedMonitorIds((prev) => prev.filter((id) => available.has(id)));
  }, [monitorsQuery.data?.monitors]);

  useEffect(() => {
    if (monitorGroupFilter === ALL_GROUPS_FILTER) return;
    if (monitorGroupLabels.includes(monitorGroupFilter)) return;
    setMonitorGroupFilter(ALL_GROUPS_FILTER);
  }, [monitorGroupFilter, monitorGroupLabels]);

  const moveMonitorGroupMut = useMutation({
    mutationFn: async ({ groupLabel, direction }: { groupLabel: string; direction: -1 | 1 }) => {
      const fromIndex = monitorGroupIndexByLabel.get(groupLabel);
      if (fromIndex === undefined) return;

      const toIndex = fromIndex + direction;
      if (toIndex < 0 || toIndex >= orderedMonitorGroups.length) return;

      const reordered = [...orderedMonitorGroups];
      const [movedGroup] = reordered.splice(fromIndex, 1);
      if (!movedGroup) return;
      reordered.splice(toIndex, 0, movedGroup);

      const updates = reordered
        .map((group, index) => ({
          groupName: group.label === UNGROUPED_LABEL ? null : group.label,
          nextSortOrder: index * GROUP_ORDER_STEP,
        }))
        .filter((item, index) => item.nextSortOrder !== reordered[index]?.sortOrder);

      if (updates.length === 0) return;

      await reorderMonitorGroups({
        groups: updates.map((item) => ({
          group_name: item.groupName,
          group_sort_order: item.nextSortOrder,
        })),
      });
    },
    onMutate: () => {
      setMonitorGroupReorderError(null);
    },
    onError: (err) => {
      setMonitorGroupReorderError(formatError(err) ?? t('admin_dashboard.reorder_groups_failed'));
    },
    onSuccess: async () => {
      setMonitorGroupReorderError(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-monitors'] });
    },
  });

  const assignSelectedMonitorsMut = useMutation({
    mutationFn: async () => {
      const monitorIds = [...new Set(selectedMonitorIds)];
      if (monitorIds.length === 0) return;

      const targetGroupName = normalizeGroupInput(bulkTargetGroup, ungroupedLabel);
      const sortOrderTrimmed = bulkTargetGroupSortOrderInput.trim();
      const parsedSortOrder =
        sortOrderTrimmed.length > 0 ? Number.parseInt(sortOrderTrimmed, 10) : undefined;
      const groupSortOrder =
        parsedSortOrder !== undefined && Number.isFinite(parsedSortOrder)
          ? parsedSortOrder
          : undefined;

      await assignMonitorsToGroup({
        monitor_ids: monitorIds,
        group_name: targetGroupName,
        ...(groupSortOrder !== undefined ? { group_sort_order: groupSortOrder } : {}),
      });
    },
    onMutate: () => {
      setMonitorGroupManageError(null);
    },
    onError: (err) => {
      setMonitorGroupManageError(formatError(err) ?? t('admin_dashboard.move_selected_failed'));
    },
    onSuccess: async () => {
      setMonitorGroupManageError(null);
      setSelectedMonitorIds([]);
      setBulkTargetGroupSortOrderInput('');
      await queryClient.invalidateQueries({ queryKey: ['admin-monitors'] });
    },
  });

  const sortedMonitors = useMemo(() => {
    const list = [...(monitorsQuery.data?.monitors ?? [])];
    const dir = monitorSortDirection === 'asc' ? 1 : -1;

    list.sort((a, b) => {
      if (monitorGroupMode === 'grouped') {
        const groupA = monitorGroupLabel(a);
        const groupB = monitorGroupLabel(b);
        const groupOrderA = monitorGroupMetaByLabel.get(groupA)?.sortOrder ?? 0;
        const groupOrderB = monitorGroupMetaByLabel.get(groupB)?.sortOrder ?? 0;
        const groupOrderCmp = groupOrderA - groupOrderB;
        if (groupOrderCmp !== 0) return groupOrderCmp;

        const groupCmp = groupA.localeCompare(groupB, undefined, {
          sensitivity: 'base',
        });
        if (groupCmp !== 0) return groupCmp;

        if (monitorSortMode === 'configured') {
          const configuredCmp = a.sort_order - b.sort_order;
          if (configuredCmp !== 0) return configuredCmp * dir;
          return (a.id - b.id) * dir;
        }
      }

      return compareMonitors(a, b, monitorSortMode, monitorSortDirection, ungroupedLabel);
    });
    return list;
  }, [
    monitorGroupMetaByLabel,
    monitorGroupMode,
    monitorSortDirection,
    monitorSortMode,
    monitorsQuery.data?.monitors,
    ungroupedLabel,
  ]);

  const filteredMonitors = useMemo(() => {
    if (monitorGroupFilter === ALL_GROUPS_FILTER) return sortedMonitors;
    return sortedMonitors.filter((monitor) => monitorGroupLabel(monitor) === monitorGroupFilter);
  }, [monitorGroupFilter, sortedMonitors]);

  const selectedMonitorIdSet = useMemo(() => new Set(selectedMonitorIds), [selectedMonitorIds]);

  const visibleMonitorIds = filteredMonitors.map((monitor) => monitor.id);
  const allVisibleMonitorsSelected =
    visibleMonitorIds.length > 0 && visibleMonitorIds.every((id) => selectedMonitorIdSet.has(id));
  const someVisibleMonitorsSelected = visibleMonitorIds.some((id) => selectedMonitorIdSet.has(id));
  const monitorNameById = new Map(sortedMonitors.map((m) => [m.id, m.name] as const));
  const toUiGroupLabel = (groupLabel: string) => displayGroupLabel(groupLabel, ungroupedLabel);
  const groupOptions = monitorGroupLabels.filter((label) => label !== UNGROUPED_LABEL);

  const toggleMonitor = (id: number) =>
    setSelectedMonitorIds((prev) =>
      prev.includes(id) ? prev.filter((it) => it !== id) : [...prev, id],
    );
  const toggleVisibleMonitors = () =>
    setSelectedMonitorIds((prev) =>
      allVisibleMonitorsSelected
        ? prev.filter((id) => !visibleMonitorIds.includes(id))
        : [...new Set([...prev, ...visibleMonitorIds])],
    );

  const openForm = (next: ModalState) => {
    createMonitorMut.reset();
    updateMonitorMut.reset();
    deleteMonitorMut.reset();
    setModal(next);
  };

  const lastCheckLabel = (monitor: AdminMonitor) => {
    if (!monitor.last_checked_at) return '-';
    const today = formatDate(Date.now() / 1000, timeZone, locale);
    return formatDate(monitor.last_checked_at, timeZone, locale) === today
      ? formatTime(monitor.last_checked_at, { timeZone, locale, hour12: false, seconds: true })
      : formatDate(monitor.last_checked_at, timeZone, locale);
  };
  const lastCheckDetail = (monitor: AdminMonitor) =>
    monitor.last_checked_at
      ? `${formatDateTime(monitor.last_checked_at, timeZone, locale)} (${formatLatency(monitor.last_latency_ms)})`
      : undefined;

  const monitorTags = (monitor: AdminMonitor) => (
    <>
      {!monitor.show_on_status_page && <Tag>{t('admin_dashboard.monitor_visibility_hidden')}</Tag>}
      {!monitor.is_active && monitor.status !== 'paused' && <Tag>{t('common.inactive')}</Tag>}
    </>
  );

  const monitorActions = (monitor: AdminMonitor) => (
    <>
      <Button
        variant="ghost"
        disabled={testMonitorMut.isPending}
        aria-label={`${t('common.test')}: ${monitor.name}`}
        onClick={() => {
          setTestingMonitorId(monitor.id);
          setMonitorTestFeedback(null);
          setMonitorTestError(null);
          testMonitorMut.mutate(monitor.id);
        }}
      >
        {testingMonitorId === monitor.id ? t('common.testing') : t('common.test')}
      </Button>
      <Button
        variant="ghost"
        aria-label={`${t('common.edit')}: ${monitor.name}`}
        onClick={() => openForm({ type: 'edit', monitor })}
      >
        {t('common.edit')}
      </Button>
      <MenuButton
        label={t('common.more_actions', { name: monitor.name })}
        items={[
          {
            label: monitor.status === 'paused' ? t('common.resume') : t('common.pause'),
            disabled: togglePauseMut.isPending || testingMonitorId === monitor.id,
            onSelect: () => togglePauseMut.mutate(monitor),
          },
          {
            label: t('common.delete'),
            tone: 'danger',
            onSelect: () => openForm({ type: 'delete', monitor }),
          },
        ]}
      />
    </>
  );

  const groupMoveButtons = (groupLabel: string) => {
    const index = monitorGroupIndexByLabel.get(groupLabel) ?? 0;
    const name = toUiGroupLabel(groupLabel);
    return (
      <div className="flex shrink-0 gap-2">
        <IconButton
          icon="arrow-up"
          label={`${t('admin_dashboard.group_move_up')}: ${name}`}
          disabled={index === 0 || moveMonitorGroupMut.isPending}
          onClick={() => moveMonitorGroupMut.mutate({ groupLabel, direction: -1 })}
        />
        <IconButton
          icon="arrow-down"
          label={`${t('admin_dashboard.group_move_down')}: ${name}`}
          disabled={index === orderedMonitorGroups.length - 1 || moveMonitorGroupMut.isPending}
          onClick={() => moveMonitorGroupMut.mutate({ groupLabel, direction: 1 })}
        />
      </div>
    );
  };

  const monitorRows = filteredMonitors.map((monitor, index) => {
    const groupLabel = monitorGroupLabel(monitor);
    const previous = filteredMonitors[index - 1];
    return {
      monitor,
      groupLabel,
      startsGroup:
        monitorGroupMode === 'grouped' && (!previous || monitorGroupLabel(previous) !== groupLabel),
      lastError: monitor.status === 'down' ? monitor.last_error : null,
    };
  });

  return (
    <div className="space-y-6 lg:space-y-8">
      <AdminPageHeader
        title={t('admin_dashboard.tab.monitors')}
        lede={t('admin_dashboard.lede.monitors')}
        action={{
          label: t('admin_dashboard.create_monitor'),
          onClick: () => openForm({ type: 'create' }),
        }}
      />

      {testingMonitorId !== null && (
        <Notice
          tone="info"
          title={t('admin_dashboard.monitor_test_running', {
            name: monitorNameById.get(testingMonitorId) ?? `#${testingMonitorId}`,
          })}
        />
      )}
      {monitorTestFeedback && (
        <Notice
          tone={TEST_TONES[monitorTestFeedback.result.status]}
          title={t('admin_dashboard.monitor_test_last', {
            name: monitorTestFeedback.monitor.name,
          })}
        >
          <p>
            {[
              statusLabel(monitorTestFeedback.result.status, t),
              t('admin_dashboard.monitor_test_http', {
                value: monitorTestFeedback.result.http_status ?? '-',
              }),
              t('admin_dashboard.monitor_test_latency', {
                value: formatLatency(monitorTestFeedback.result.latency_ms),
              }),
              t('admin_dashboard.monitor_test_attempts', {
                value: monitorTestFeedback.result.attempts,
              }),
              formatDateTime(monitorTestFeedback.at, timeZone, locale),
            ].join(' · ')}
          </p>
          {monitorTestFeedback.result.error && <p>{monitorTestFeedback.result.error}</p>}
        </Notice>
      )}
      {monitorTestError && (
        <Notice
          tone="danger"
          title={t('admin_dashboard.monitor_test_failed', {
            name:
              monitorNameById.get(monitorTestError.monitorId) ?? `#${monitorTestError.monitorId}`,
          })}
        >
          {monitorTestError.message}
        </Notice>
      )}
      {togglePauseMut.isError && (
        <Notice tone="danger" title={t('admin_dashboard.monitor_pause_failed')}>
          {formatError(togglePauseMut.error)}
        </Notice>
      )}
      {monitorGroupReorderError && (
        <Notice tone="danger" title={t('admin_dashboard.reorder_groups_failed')}>
          {monitorGroupReorderError}
        </Notice>
      )}

      {monitorsQuery.isLoading ? (
        <div className="ui-skeleton h-96" role="status" aria-label={t('common.loading')} />
      ) : monitorsQuery.isError ? (
        <Notice tone="danger" title={t('admin_dashboard.failed_load')}>
          {formatError(monitorsQuery.error)}
        </Notice>
      ) : sortedMonitors.length === 0 ? (
        <EmptyState>{t('admin_dashboard.no_monitors_yet')}</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 items-end gap-3 md:flex md:flex-wrap md:gap-4">
            <Field label={t('common.group')} className="md:w-[200px]">
              {(control) => (
                <select
                  {...control}
                  value={monitorGroupFilter}
                  onChange={(e) => {
                    setMonitorGroupFilter(e.target.value);
                    if (e.target.value !== ALL_GROUPS_FILTER) {
                      setBulkTargetGroup(toUiGroupLabel(e.target.value));
                    }
                  }}
                  className={SELECT_CLASS}
                >
                  <option value={ALL_GROUPS_FILTER}>{t('admin_dashboard.group_all')}</option>
                  {monitorGroupLabels.map((label) => (
                    <option key={label} value={label}>
                      {toUiGroupLabel(label)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label={t('common.sort')} className="md:w-[200px]">
              {(control) => (
                <select
                  {...control}
                  value={monitorSortMode}
                  onChange={(e) => setMonitorSortMode(e.target.value as MonitorSortMode)}
                  className={SELECT_CLASS}
                >
                  <option value="configured">
                    {t('admin_dashboard.monitor_sort_mode_configured')}
                  </option>
                  <option value="status">{t('common.state')}</option>
                  <option value="name">{t('common.name')}</option>
                  <option value="last_checked_at">
                    {t('admin_dashboard.monitor_table_last_check')}
                  </option>
                  <option value="created_at">
                    {t('admin_dashboard.monitor_sort_mode_created_time')}
                  </option>
                </select>
              )}
            </Field>
            <Field label={t('common.direction')} className="hidden md:block md:w-40">
              {(control) => (
                <select
                  {...control}
                  value={monitorSortDirection}
                  onChange={(e) => setMonitorSortDirection(e.target.value as MonitorSortDirection)}
                  className={SELECT_CLASS}
                >
                  <option value="asc">{t('common.asc')}</option>
                  <option value="desc">{t('common.desc')}</option>
                </select>
              )}
            </Field>
            <div className="hidden md:block">
              <Segmented<MonitorGroupMode>
                label={t('admin_dashboard.monitor_group_mode')}
                value={monitorGroupMode}
                options={[
                  { value: 'grouped', label: t('admin_dashboard.monitor_group_mode_grouped') },
                  { value: 'flat', label: t('admin_dashboard.monitor_group_mode_flat') },
                ]}
                onChange={setMonitorGroupMode}
              />
            </div>
            <p className="type-small hidden text-muted md:ml-auto md:block">
              {t('admin_dashboard.monitor_list_summary', {
                filtered: filteredMonitors.length,
                total: sortedMonitors.length,
              })}
            </p>
          </div>

          {selectedMonitorIds.length > 0 && (
            <form
              aria-label={t('admin_dashboard.bulk_assign_title')}
              className="hidden rounded-control border bg-panel p-4 md:block"
              onSubmit={(e) => {
                e.preventDefault();
                assignSelectedMonitorsMut.mutate();
              }}
            >
              <div className="flex flex-wrap items-end gap-4">
                <Field label={t('admin_dashboard.bulk_assign_target_group')} className="w-[220px]">
                  {(control) => (
                    <>
                      <input
                        {...control}
                        value={bulkTargetGroup}
                        onChange={(e) => setBulkTargetGroup(e.target.value)}
                        list="monitor-groups-datalist"
                        placeholder={ungroupedLabel}
                        className={INPUT_CLASS}
                      />
                      <datalist id="monitor-groups-datalist">
                        <option value={ungroupedLabel} />
                        {groupOptions.map((label) => (
                          <option key={label} value={label} />
                        ))}
                      </datalist>
                    </>
                  )}
                </Field>
                <Field
                  label={t('admin_dashboard.bulk_assign_target_group_order')}
                  className="w-[180px]"
                >
                  {(control) => (
                    <input
                      {...control}
                      type="number"
                      value={bulkTargetGroupSortOrderInput}
                      onChange={(e) => setBulkTargetGroupSortOrderInput(e.target.value)}
                      min={-100000}
                      max={100000}
                      placeholder={t('admin_dashboard.bulk_assign_target_group_order_placeholder')}
                      className={INPUT_CLASS}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={assignSelectedMonitorsMut.isPending}
                  className="mb-0.5"
                >
                  {assignSelectedMonitorsMut.isPending
                    ? t('admin_dashboard.bulk_assign_apply_pending')
                    : t('admin_dashboard.bulk_assign_apply', { count: selectedMonitorIds.length })}
                </Button>
                <div className="mb-0.5 ml-auto flex items-center gap-2">
                  <span className="type-small text-muted" role="status">
                    {t('admin_dashboard.bulk_assign_selected', {
                      count: selectedMonitorIds.length,
                    })}
                  </span>
                  <Button variant="ghost" onClick={() => setSelectedMonitorIds([])}>
                    {t('admin_dashboard.bulk_assign_clear')}
                  </Button>
                </div>
              </div>
              <p className="type-small mt-2 text-muted">
                {t('admin_dashboard.bulk_assign_help', { label: ungroupedLabel })}
              </p>
              {monitorGroupManageError && (
                <p className="type-small mt-2 text-danger" role="alert">
                  {monitorGroupManageError}
                </p>
              )}
            </form>
          )}

          <div className="ui-table-scroll hidden md:block">
            <table className="ui-table" aria-label={t('admin_dashboard.tab.monitors')}>
              <thead>
                <tr>
                  <th scope="col" className="w-10">
                    <input
                      type="checkbox"
                      className={cn(CHECKBOX_CLASS, 'block')}
                      checked={allVisibleMonitorsSelected}
                      ref={(el) => {
                        if (el) {
                          el.indeterminate =
                            !allVisibleMonitorsSelected && someVisibleMonitorsSelected;
                        }
                      }}
                      onChange={toggleVisibleMonitors}
                      aria-label={t('admin_dashboard.monitor_select_visible')}
                    />
                  </th>
                  <th scope="col">{t('common.name')}</th>
                  <th scope="col" className="hidden xl:table-cell">
                    {t('common.type')}
                  </th>
                  <th scope="col">{t('common.target')}</th>
                  <th scope="col">{t('common.state')}</th>
                  <th scope="col" className="hidden xl:table-cell">
                    {t('admin_dashboard.monitor_table_last_check')}
                  </th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {monitorRows.map(({ monitor, groupLabel, startsGroup, lastError }) => {
                  const selected = selectedMonitorIdSet.has(monitor.id);
                  const group = monitorGroupMetaByLabel.get(groupLabel);
                  return (
                    <Fragment key={monitor.id}>
                      {startsGroup && (
                        <tr>
                          <td colSpan={7}>
                            <div className="flex items-center justify-between gap-4 py-1">
                              <div className="flex flex-wrap items-baseline gap-x-2">
                                <span className="type-card text-primary">
                                  {toUiGroupLabel(groupLabel)}
                                </span>
                                <span className="type-small text-muted">
                                  {t('admin_dashboard.monitor_group_summary', {
                                    count: group?.count ?? 0,
                                    order: group?.sortOrder ?? 0,
                                  })}
                                </span>
                              </div>
                              {groupMoveButtons(groupLabel)}
                            </div>
                          </td>
                        </tr>
                      )}
                      <tr className={selected ? 'bg-hover' : undefined}>
                        <td>
                          <input
                            type="checkbox"
                            className={cn(CHECKBOX_CLASS, 'block')}
                            checked={selected}
                            onChange={() => toggleMonitor(monitor.id)}
                            aria-label={t('admin_dashboard.monitor_select_row', {
                              name: monitor.name,
                            })}
                          />
                        </td>
                        <td className="min-w-32 xl:min-w-40">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium text-primary" title={`#${monitor.id}`}>
                              {monitor.name}
                            </span>
                            {monitorTags(monitor)}
                          </div>
                          {monitorGroupMode === 'flat' && (
                            <div className="type-small text-muted">
                              {toUiGroupLabel(groupLabel)}
                            </div>
                          )}
                        </td>
                        <td className="hidden uppercase xl:table-cell">{monitor.type}</td>
                        <td>
                          <div className="max-w-40 truncate xl:max-w-60" title={monitor.target}>
                            {monitor.target}
                          </div>
                          {lastError && (
                            <div
                              className="type-small max-w-40 truncate xl:max-w-60 text-danger"
                              title={lastError}
                            >
                              {lastError}
                            </div>
                          )}
                        </td>
                        <td>
                          <StatusLabel status={monitor.status} />
                        </td>
                        <td
                          className="type-small hidden whitespace-nowrap tabular-nums text-muted xl:table-cell"
                          title={lastCheckDetail(monitor)}
                        >
                          {lastCheckLabel(monitor)}
                        </td>
                        <td>
                          <div className="flex items-center justify-end">
                            {monitorActions(monitor)}
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul
            aria-label={t('admin_dashboard.tab.monitors')}
            className="divide-y rounded-control border md:hidden"
          >
            {monitorRows.map(({ monitor, groupLabel, startsGroup, lastError }) => (
              <li key={monitor.id} className="p-4">
                {startsGroup && (
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="flex items-baseline gap-2">
                      <span className="type-card text-primary">{toUiGroupLabel(groupLabel)}</span>
                      <span className="type-small text-muted">
                        {monitorGroupMetaByLabel.get(groupLabel)?.count ?? 0}
                      </span>
                    </p>
                    {groupMoveButtons(groupLabel)}
                  </div>
                )}
                <div className="flex items-start justify-between gap-3">
                  <p className="type-ui-strong min-w-0 break-words text-primary">{monitor.name}</p>
                  <div className="flex shrink-0 items-center gap-3">
                    {monitorTags(monitor)}
                    <StatusLabel status={monitor.status} />
                  </div>
                </div>
                <p className="type-small mt-2 break-all text-secondary">{monitor.target}</p>
                {lastError && (
                  <p className="type-small mt-1 break-words text-danger">{lastError}</p>
                )}
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="type-small text-muted">
                    <span className="uppercase">{monitor.type}</span>, {lastCheckLabel(monitor)}
                  </p>
                  <div className="flex items-center">{monitorActions(monitor)}</div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {modal.type === 'create' && (
        <Dialog title={t('admin_dashboard.create_monitor')} onClose={closeModal}>
          <MonitorForm
            onSubmit={(data) => createMonitorMut.mutate(data)}
            onCancel={closeModal}
            isLoading={createMonitorMut.isPending}
            error={formatError(createMonitorMut.error)}
            groupOptions={groupOptions}
          />
        </Dialog>
      )}
      {modal.type === 'edit' && (
        <Dialog
          title={t('admin_dashboard.edit_monitor')}
          meta={t('monitor_form.id_inline_edit', { id: `#${modal.monitor.id}` })}
          onClose={closeModal}
        >
          <MonitorForm
            monitor={modal.monitor}
            onSubmit={(data) => updateMonitorMut.mutate({ id: modal.monitor.id, data })}
            onCancel={closeModal}
            isLoading={updateMonitorMut.isPending}
            error={formatError(updateMonitorMut.error)}
            groupOptions={groupOptions}
          />
        </Dialog>
      )}
      {modal.type === 'delete' && (
        <ConfirmDeleteDialog
          name={modal.monitor.name}
          description={t('confirm_delete.monitor')}
          isPending={deleteMonitorMut.isPending}
          error={formatError(deleteMonitorMut.error)}
          onConfirm={() => deleteMonitorMut.mutate(modal.monitor.id)}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
