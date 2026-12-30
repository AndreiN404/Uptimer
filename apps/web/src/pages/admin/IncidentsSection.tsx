import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { useI18n } from '../../app/I18nContext';

import {
  addIncidentUpdate,
  createIncident,
  deleteIncident,
  fetchAdminIncidents,
  fetchAdminMonitors,
  resolveIncident,
} from '../../api/client';
import type { Incident } from '../../api/types';
import { AdminPageHeader } from '../../components/AdminLayout';
import { ConfirmDeleteDialog } from '../../components/ConfirmDialog';
import { IncidentForm } from '../../components/IncidentForm';
import { IncidentUpdateForm } from '../../components/IncidentUpdateForm';
import { RecordTable } from '../../components/RecordTable';
import { ResolveIncidentForm } from '../../components/ResolveIncidentForm';
import { Button, Dialog, EmptyState, MenuButton, Notice, Tag } from '../../components/ui';
import {
  incidentImpactLabel,
  incidentImpactTone,
  incidentStatusLabel,
  incidentStatusTone,
  monitorNamesLabel,
} from '../../i18n/labels';
import { formatError } from '../../utils/errors';

type ModalState =
  | { type: 'none' }
  | { type: 'create' }
  | { type: 'update'; incident: Incident }
  | { type: 'resolve'; incident: Incident }
  | { type: 'delete'; incident: Incident };

export function IncidentsSection() {
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<ModalState>({ type: 'none' });

  const incidentsQuery = useQuery({
    queryKey: ['admin-incidents'],
    queryFn: () => fetchAdminIncidents(),
  });
  const monitorsQuery = useQuery({
    queryKey: ['admin-monitors'],
    queryFn: () => fetchAdminMonitors(),
  });

  const closeModal = () => setModal({ type: 'none' });

  const createIncidentMut = useMutation({
    mutationFn: createIncident,
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-incidents'],
        (old: { incidents: Incident[] } | undefined) => ({
          incidents: [data.incident, ...(old?.incidents ?? [])],
        }),
      );
      closeModal();
    },
  });
  const addIncidentUpdateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof addIncidentUpdate>[1] }) =>
      addIncidentUpdate(id, data),
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-incidents'],
        (old: { incidents: Incident[] } | undefined) => ({
          incidents: (old?.incidents ?? []).map((it) =>
            it.id === data.incident.id ? data.incident : it,
          ),
        }),
      );
      closeModal();
    },
  });
  const resolveIncidentMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Parameters<typeof resolveIncident>[1] }) =>
      resolveIncident(id, data),
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-incidents'],
        (old: { incidents: Incident[] } | undefined) => ({
          incidents: (old?.incidents ?? []).map((it) =>
            it.id === data.incident.id ? data.incident : it,
          ),
        }),
      );
      closeModal();
    },
  });
  const deleteIncidentMut = useMutation({
    mutationFn: deleteIncident,
    onSuccess: (_data, id) => {
      queryClient.setQueryData(
        ['admin-incidents'],
        (old: { incidents: Incident[] } | undefined) => ({
          incidents: (old?.incidents ?? []).filter((it) => it.id !== id),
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
    createIncidentMut.reset();
    addIncidentUpdateMut.reset();
    resolveIncidentMut.reset();
    deleteIncidentMut.reset();
    setModal(next);
  };

  const stateTag = (incident: Incident) => (
    <Tag tone={incidentStatusTone(incident.status)}>{incidentStatusLabel(incident.status, t)}</Tag>
  );
  const impactTag = (incident: Incident) => (
    <Tag tone={incidentImpactTone(incident.impact)}>{incidentImpactLabel(incident.impact, t)}</Tag>
  );

  return (
    <div className="space-y-6 lg:space-y-8">
      <AdminPageHeader
        title={t('admin_dashboard.tab.incidents')}
        lede={t('admin_dashboard.lede.incidents')}
        action={{
          label: t('admin_dashboard.create_incident'),
          onClick: () => openModal({ type: 'create' }),
        }}
      />
      {incidentsQuery.isLoading ? (
        <div className="ui-skeleton h-48" role="status" aria-label={t('common.loading')} />
      ) : incidentsQuery.isError ? (
        <Notice tone="danger" title={t('admin_dashboard.failed_load')}>
          {formatError(incidentsQuery.error)}
        </Notice>
      ) : !incidentsQuery.data?.incidents.length ? (
        <EmptyState>{t('admin_dashboard.no_incidents_yet')}</EmptyState>
      ) : (
        <RecordTable
          label={t('admin_dashboard.tab.incidents')}
          rows={incidentsQuery.data.incidents}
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
            { header: t('common.state'), cell: stateTag },
            { header: t('common.impact'), cell: impactTag },
          ]}
          card={(it) => ({
            title: it.title,
            tag: stateTag(it),
            lines: [
              monitorNamesLabel(it.monitor_ids, monitorNames, locale),
              `${t('common.impact')}: ${incidentImpactLabel(it.impact, t)}`,
            ],
          })}
          actions={(it) => (
            <>
              <Button
                variant="ghost"
                aria-label={`${t('common.update')}: ${it.title}`}
                disabled={it.status === 'resolved'}
                onClick={() => openModal({ type: 'update', incident: it })}
              >
                {t('common.update')}
              </Button>
              <Button
                variant="ghost"
                aria-label={`${t('resolve_incident.resolve')}: ${it.title}`}
                disabled={it.status === 'resolved'}
                onClick={() => openModal({ type: 'resolve', incident: it })}
              >
                {t('resolve_incident.resolve')}
              </Button>
              <MenuButton
                label={t('common.more_actions', { name: it.title })}
                items={[
                  {
                    label: t('common.delete'),
                    tone: 'danger',
                    onSelect: () => openModal({ type: 'delete', incident: it }),
                  },
                ]}
              />
            </>
          )}
        />
      )}

      {modal.type === 'create' && (
        <Dialog title={t('admin_dashboard.create_incident')} onClose={closeModal}>
          <IncidentForm
            monitors={monitorOptions}
            onSubmit={(data) => createIncidentMut.mutate(data)}
            onCancel={closeModal}
            isLoading={createIncidentMut.isPending}
            error={formatError(createIncidentMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'update' && (
        <Dialog
          title={t('admin_dashboard.post_update')}
          meta={modal.incident.title}
          onClose={closeModal}
        >
          <IncidentUpdateForm
            onSubmit={(data) => addIncidentUpdateMut.mutate({ id: modal.incident.id, data })}
            onCancel={closeModal}
            isLoading={addIncidentUpdateMut.isPending}
            error={formatError(addIncidentUpdateMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'resolve' && (
        <Dialog
          title={t('admin_dashboard.resolve_incident')}
          meta={modal.incident.title}
          onClose={closeModal}
        >
          <ResolveIncidentForm
            onSubmit={(data) => resolveIncidentMut.mutate({ id: modal.incident.id, data })}
            onCancel={closeModal}
            isLoading={resolveIncidentMut.isPending}
            error={formatError(resolveIncidentMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'delete' && (
        <ConfirmDeleteDialog
          name={modal.incident.title}
          description={t('confirm_delete.incident')}
          isPending={deleteIncidentMut.isPending}
          error={formatError(deleteIncidentMut.error)}
          onConfirm={() => deleteIncidentMut.mutate(modal.incident.id)}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
