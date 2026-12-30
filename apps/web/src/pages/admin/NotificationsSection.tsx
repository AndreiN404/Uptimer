import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useI18n } from '../../app/I18nContext';
import { useAdminSettings } from '../../app/useAdminSettings';
import {
  createNotificationChannel,
  deleteNotificationChannel,
  fetchNotificationChannels,
  testNotificationChannel,
  updateNotificationChannel,
} from '../../api/client';
import type { NotificationChannel } from '../../api/types';
import { AdminPageHeader } from '../../components/AdminLayout';
import { ConfirmDeleteDialog } from '../../components/ConfirmDialog';
import { NotificationChannelForm } from '../../components/NotificationChannelForm';
import { RecordTable } from '../../components/RecordTable';
import { Button, Dialog, EmptyState, MenuButton, Notice, Tag } from '../../components/ui';
import { formatDateTime } from '../../utils/datetime';
import { formatError } from '../../utils/errors';

type ModalState =
  | { type: 'none' }
  | { type: 'create' }
  | { type: 'edit'; channel: NotificationChannel }
  | { type: 'delete'; channel: NotificationChannel };

type ChannelTestFeedback = {
  at: number;
  channelId: number;
  eventKey: Awaited<ReturnType<typeof testNotificationChannel>>['event_key'];
  delivery: Awaited<ReturnType<typeof testNotificationChannel>>['delivery'];
};

type ChannelTestErrorState = {
  channelId: number;
  at: number;
  message: string;
};

export function NotificationsSection() {
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const { timeZone } = useAdminSettings();
  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [testingChannelId, setTestingChannelId] = useState<number | null>(null);
  const [channelTestFeedback, setChannelTestFeedback] = useState<ChannelTestFeedback | null>(null);
  const [channelTestError, setChannelTestError] = useState<ChannelTestErrorState | null>(null);

  const channelsQuery = useQuery({
    queryKey: ['admin-channels'],
    queryFn: () => fetchNotificationChannels(),
  });

  const closeModal = () => setModal({ type: 'none' });

  const createChannelMut = useMutation({
    mutationFn: createNotificationChannel,
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-channels'],
        (old: { notification_channels: NotificationChannel[] } | undefined) => ({
          notification_channels: [
            ...(old?.notification_channels ?? []),
            data.notification_channel,
          ].sort((a, b) => a.id - b.id),
        }),
      );
      closeModal();
    },
  });
  const updateChannelMut = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Parameters<typeof updateNotificationChannel>[1];
    }) => updateNotificationChannel(id, data),
    onSuccess: (data) => {
      queryClient.setQueryData(
        ['admin-channels'],
        (old: { notification_channels: NotificationChannel[] } | undefined) => ({
          notification_channels: (old?.notification_channels ?? []).map((ch) =>
            ch.id === data.notification_channel.id ? data.notification_channel : ch,
          ),
        }),
      );
      closeModal();
    },
  });
  const testChannelMut = useMutation({
    mutationFn: testNotificationChannel,
    onSuccess: (data, channelId) => {
      setChannelTestFeedback({
        at: Math.floor(Date.now() / 1000),
        channelId,
        eventKey: data.event_key,
        delivery: data.delivery,
      });
      setChannelTestError(null);
    },
    onError: (err, channelId) => {
      setChannelTestError({
        channelId,
        at: Math.floor(Date.now() / 1000),
        message: formatError(err) ?? t('admin_dashboard.webhook_test_failed_default'),
      });
      setChannelTestFeedback(null);
    },
    onSettled: () => setTestingChannelId(null),
  });

  const deleteChannelMut = useMutation({
    mutationFn: deleteNotificationChannel,
    onSuccess: (_data, id) => {
      queryClient.setQueryData(
        ['admin-channels'],
        (old: { notification_channels: NotificationChannel[] } | undefined) => ({
          notification_channels: (old?.notification_channels ?? []).filter((ch) => ch.id !== id),
        }),
      );
      closeModal();
    },
  });

  const openModal = (next: ModalState) => {
    createChannelMut.reset();
    updateChannelMut.reset();
    deleteChannelMut.reset();
    setModal(next);
  };

  const channelName = (id: number) =>
    channelsQuery.data?.notification_channels.find((ch) => ch.id === id)?.name ?? `#${id}`;
  const delivery = channelTestFeedback?.delivery;

  return (
    <div className="space-y-6 lg:space-y-8">
      <AdminPageHeader
        title={t('admin_dashboard.notification_channels_title')}
        lede={t('admin_dashboard.lede.notifications')}
        action={{
          label: t('admin_dashboard.create_channel'),
          onClick: () => openModal({ type: 'create' }),
        }}
      />

      {testingChannelId !== null && (
        <Notice
          tone="info"
          title={t('admin_dashboard.webhook_test_running', { name: channelName(testingChannelId) })}
        />
      )}
      {channelTestFeedback && (
        <Notice
          tone={
            delivery?.status === 'success'
              ? 'success'
              : delivery?.status === 'failed'
                ? 'danger'
                : 'neutral'
          }
          title={t('admin_dashboard.webhook_test_last', {
            name: channelName(channelTestFeedback.channelId),
          })}
        >
          <p>
            {delivery?.error ??
              (delivery
                ? t('admin_dashboard.webhook_delivery_success')
                : t('admin_dashboard.webhook_delivery_missing'))}
          </p>
          <p>
            {[
              t('admin_dashboard.webhook_test_http', { value: delivery?.http_status ?? '-' }),
              formatDateTime(channelTestFeedback.at, timeZone, locale),
              t('admin_dashboard.webhook_test_event_key', { value: channelTestFeedback.eventKey }),
            ].join(' · ')}
          </p>
        </Notice>
      )}
      {channelTestError && (
        <Notice
          tone="danger"
          title={t('admin_dashboard.webhook_test_failed', {
            name: channelName(channelTestError.channelId),
          })}
        >
          {channelTestError.message}
        </Notice>
      )}

      {channelsQuery.isLoading ? (
        <div className="ui-skeleton h-48" role="status" aria-label={t('common.loading')} />
      ) : channelsQuery.isError ? (
        <Notice tone="danger" title={t('admin_dashboard.failed_load')}>
          {formatError(channelsQuery.error)}
        </Notice>
      ) : !channelsQuery.data?.notification_channels.length ? (
        <EmptyState>{t('admin_dashboard.no_channels_yet')}</EmptyState>
      ) : (
        <RecordTable
          label={t('admin_dashboard.notification_channels_title')}
          rows={channelsQuery.data.notification_channels}
          columns={[
            {
              header: t('common.name'),
              cell: (ch) => ch.name,
              className: 'min-w-40 font-medium !text-primary',
            },
            { header: t('common.type'), cell: (ch) => <Tag>{ch.type}</Tag> },
            {
              header: t('common.url'),
              cell: (ch) => (
                <div className="max-w-[360px] truncate" title={ch.config_json.url}>
                  {ch.config_json.url}
                </div>
              ),
            },
          ]}
          card={(ch) => ({
            title: ch.name,
            tag: <Tag>{ch.type}</Tag>,
            lines: [
              <span key="url" className="break-all">
                {ch.config_json.url}
              </span>,
            ],
          })}
          actions={(ch) => (
            <>
              <Button
                variant="ghost"
                aria-label={`${t('common.test')}: ${ch.name}`}
                disabled={testChannelMut.isPending}
                onClick={() => {
                  setTestingChannelId(ch.id);
                  setChannelTestFeedback(null);
                  setChannelTestError(null);
                  testChannelMut.mutate(ch.id);
                }}
              >
                {testingChannelId === ch.id ? t('common.testing') : t('common.test')}
              </Button>
              <Button
                variant="ghost"
                aria-label={`${t('common.edit')}: ${ch.name}`}
                onClick={() => openModal({ type: 'edit', channel: ch })}
              >
                {t('common.edit')}
              </Button>
              <MenuButton
                label={t('common.more_actions', { name: ch.name })}
                items={[
                  {
                    label: t('common.delete'),
                    tone: 'danger',
                    onSelect: () => openModal({ type: 'delete', channel: ch }),
                  },
                ]}
              />
            </>
          )}
        />
      )}

      {modal.type === 'create' && (
        <Dialog title={t('admin_dashboard.create_channel')} onClose={closeModal}>
          <NotificationChannelForm
            onSubmit={(data) => createChannelMut.mutate(data)}
            onCancel={closeModal}
            isLoading={createChannelMut.isPending}
            error={formatError(createChannelMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'edit' && (
        <Dialog title={t('admin_dashboard.edit_channel')} onClose={closeModal}>
          <NotificationChannelForm
            channel={modal.channel}
            onSubmit={(data) => updateChannelMut.mutate({ id: modal.channel.id, data })}
            onCancel={closeModal}
            isLoading={updateChannelMut.isPending}
            error={formatError(updateChannelMut.error)}
          />
        </Dialog>
      )}
      {modal.type === 'delete' && (
        <ConfirmDeleteDialog
          name={modal.channel.name}
          description={t('confirm_delete.channel')}
          isPending={deleteChannelMut.isPending}
          error={formatError(deleteChannelMut.error)}
          onConfirm={() => deleteChannelMut.mutate(modal.channel.id)}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
