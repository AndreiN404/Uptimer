import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { useI18n } from '../../app/I18nContext';
import { useAdminSettings } from '../../app/useAdminSettings';
import {
  createMaintenanceWindow,
  deleteMaintenanceWindow,
  fetchAdminMonitors,
  fetchMaintenanceWindows,
  updateMaintenanceWindow,
} from '../../api/client';
import type { MaintenanceWindow } from '../../api/types';
import { AdminPageHeader } from '../../components/AdminLayout';
import { ConfirmDeleteDialog } from '../../components/ConfirmDialog';
import { MaintenanceWindowForm } from '../../components/MaintenanceWindowForm';
import { RecordTable } from '../../components/RecordTable';
import { Button, Dialog, EmptyState, MenuButton, Notice, Tag } from '../../components/ui';
import { monitorNamesLabel } from '../../i18n/labels';
import { formatDateTime, formatRangeEnd } from '../../utils/datetime';
import { formatError } from '../../utils/errors';

type ModalState =
  | { type: 'none' }
  | { type: 'create' }
  | { type: 'edit'; window: MaintenanceWindow }
  | { type: 'delete'; window: MaintenanceWindow };

export function MaintenanceSection() {
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const { timeZone } = useAdminSettings();
  const [modal, setModal] = useState<ModalState>({ type: 'none' });

  const maintenanceQuery = useQuery({
    queryKey: ['admin-maintenance-windows'],
    queryFn: () => fetchMaintenanceWindows(),
  });
  const monitorsQuery = useQuery({
    queryKey: ['admin-monitors'],
    queryFn: () => fetchAdminMonitors(),
  });

  const closeModal = () => setModal({ type: 'none' });

  const createMaintenanceMut = useMutation({
    mutationFn: createMaintenanceWindow,
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-maintenance-windows'],
        (old: { maintenance_windows: MaintenanceWindow[] } | undefined) => ({
          maintenance_windows: [data.maintenance_window, ...(old?.maintenance_windows ?? [])],
        }),
      );
      closeModal();
    },
  });
  const updateMaintenanceMut = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Parameters<typeof updateMaintenanceWindow>[1];
    }) => updateMaintenanceWindow(id, data),
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-maintenance-windows'],
        (old: { maintenance_windows: MaintenanceWindow[] } | undefined) => ({
          maintenance_windows: (old?.maintenance_windows ?? []).map((w) =>
            w.id === data.maintenance_window.id ? data.maintenance_window : w,
          ),
        }),
      );
      closeModal();
    },
  });
  const deleteMaintenanceMut = useMutation({
    mutationFn: deleteMaintenanceWindow,
    onSuccess: (_data, id) => {
      queryClient.setQueryData(
        ['admin-maintenance-windows'],
        (old: { maintenance_windows: MaintenanceWindow[] } | undefined) => ({
          maintenance_windows: (old?.maintenance_windows ?? []).filter((w) => w.id !== id),
        }),
      );
      closeModal();
    },
  });
  const monitors = useMemo(() => monitorsQuery.data?.monitors ?? [], [monitorsQuery.data]);
  const monitorNames = useMemo(
    () => new Map(monitors.map((m) => [m.id, m.name] as const)),
    [monitors],
  );
  const monitorOptions = monitors.map((m) => ({ id: m.id, name: `${m.name} (#${m.id})` }));

  const openModal = (next: ModalState) => {
    createMaintenanceMut.reset();
    updateMaintenanceMut.reset();
    deleteMaintenanceMut.reset();
    setModal(next);
  };

  const schedule = (window: MaintenanceWindow) =>
    t('common.range', {
      start: formatDateTime(window.starts_at, timeZone, locale),
      end: formatRangeEnd(window.starts_at, window.ends_at, timeZone, locale),
    });
  const stateTag = (window: MaintenanceWindow) => {
    const now = Math.floor(Date.now() / 1000);
    if (window.ends_at <= now) return <Tag>{t('common.ended')}</Tag>;
    return (
      <Tag tone="info">{window.starts_at <= now ? t('common.active') : t('common.upcoming')}</Tag>
    );
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      <AdminPageHeader
        title={t('admin_dashboard.maintenance_windows_title')}
        lede={t('admin_dashboard.lede.maintenance')}
        action={{
          label: t('admin_dashboard.create_maintenance'),
          onClick: () => openModal({ type: 'create' }),
        }}
      />
      {maintenanceQuery.isLoading ? (
        <div className="ui-skeleton h-48" role="status" aria-label={t('common.loading')} />
      ) : maintenanceQuery.isError ? (
        <Notice tone="danger" title={t('admin_dashboard.failed_load')}>
          {formatError(maintenanceQuery.error)}
        </Notice>
      ) : !maintenanceQuery.data?.maintenance_windows.length ? (
        <EmptyState>{t('admin_dashboard.no_maintenance_yet')}</EmptyState>
      ) : (
        <RecordTable
          label={t('admin_dashboard.maintenance_windows_title')}
          rows={maintenanceQuery.data.maintenance_windows}
          columns={[
            {
              header: t('common.title_label'),
              cell: (it) => it.title,
              className: 'min-w-48 font-medium !text-primary',
            },
            {
              header: t('common.monitors'),
              cell: (it) => monitorNamesLabel(it.monitor_ids, monitorNames, locale),
            },
            { header: t('common.schedule'), cell: schedule },
            { header: t('common.state'), cell: stateTag },
          ]}
          card={(it) => ({
            title: it.title,
            tag: stateTag(it),
            lines: [monitorNamesLabel(it.monitor_ids, monitorNames, locale), schedule(it)],
          })}
          actions={(it) => (
            <>
              <Button
                variant="ghost"
                aria-label={`${t('common.edit')}: ${it.title}`}
                onClick={() => openModal({ type: 'edit', window: it })}
              >
                {t('common.edit')}
              </Button>
              <MenuButton
                label={t('common.more_actions', { name: it.title })}
                items={[
                  {
                    label: t('common.delete'),
                    tone: 'danger',
                    onSelect: () => openModal({ type: 'delete', window: it }),
                  },
                ]}
              />
            </>
          )}
        />
      )}

      {modal.type === 'create' && (
        <Dialog title={t('admin_dashboard.create_maintenance')} onClose={closeModal}>
          <MaintenanceWindowForm
            monitors={monitorOptions}
            onSubmit={(data) => createMaintenanceMut.mutate(data)}
            onCancel={closeModal}
            isLoading={createMaintenanceMut.isPending}
            error={formatError(createMaintenanceMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'edit' && (
        <Dialog title={t('admin_dashboard.edit_maintenance')} onClose={closeModal}>
          <MaintenanceWindowForm
            monitors={monitorOptions}
            window={modal.window}
            onSubmit={(data) => updateMaintenanceMut.mutate({ id: modal.window.id, data })}
            onCancel={closeModal}
            isLoading={updateMaintenanceMut.isPending}
            error={formatError(updateMaintenanceMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'delete' && (
        <ConfirmDeleteDialog
          name={modal.window.title}
          description={t('confirm_delete.maintenance')}
          isPending={deleteMaintenanceMut.isPending}
          error={formatError(deleteMaintenanceMut.error)}
          onConfirm={() => deleteMaintenanceMut.mutate(modal.window.id)}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
