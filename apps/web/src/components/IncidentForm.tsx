import { useState } from 'react';

import type { CreateIncidentInput, IncidentImpact, IncidentStatus } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { incidentImpactLabel, incidentStatusLabel } from '../i18n/labels';
import { FormActions, MarkdownField, MonitorPicker, type MonitorOption } from './formFields';
import { DialogBody, Field, INPUT_CLASS, Notice, SELECT_CLASS } from './ui';

export type OpenIncidentStatus = Exclude<IncidentStatus, 'resolved'>;

export const OPEN_INCIDENT_STATUSES: OpenIncidentStatus[] = [
  'investigating',
  'identified',
  'monitoring',
];
const impactOptions: IncidentImpact[] = ['none', 'minor', 'major', 'critical'];

export function IncidentForm({
  monitors,
  onSubmit,
  onCancel,
  isLoading,
  error,
}: {
  monitors: MonitorOption[];
  onSubmit: (input: CreateIncidentInput) => void;
  onCancel: () => void;
  isLoading: boolean;
  error?: string | undefined;
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [impact, setImpact] = useState<IncidentImpact>('minor');
  const [status, setStatus] = useState<OpenIncidentStatus>('investigating');
  const [message, setMessage] = useState('');
  const [selectedMonitorIds, setSelectedMonitorIds] = useState<number[]>([]);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (selectedMonitorIds.length === 0) return;
        const normalized = message.trim();
        onSubmit({
          title: title.trim(),
          impact,
          status,
          monitor_ids: selectedMonitorIds,
          ...(normalized ? { message: normalized } : {}),
        });
      }}
    >
      <DialogBody className="space-y-5">
        {error && <Notice tone="danger" title={error} />}
        <Field label={t('common.title_label')}>
          {(control) => (
            <input
              {...control}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={INPUT_CLASS}
              placeholder={t('incident_form.title_placeholder')}
              autoFocus
              required
            />
          )}
        </Field>
        <MonitorPicker
          label={t('incident_form.affected_monitors')}
          monitors={monitors}
          selected={selectedMonitorIds}
          emptyText={t('incident_form.no_monitors_available')}
          error={
            monitors.length > 0 && selectedMonitorIds.length === 0
              ? t('incident_form.select_at_least_one')
              : null
          }
          onChange={setSelectedMonitorIds}
        />
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t('common.impact')}>
            {(control) => (
              <select
                {...control}
                value={impact}
                onChange={(e) => setImpact(e.target.value as IncidentImpact)}
                className={SELECT_CLASS}
              >
                {impactOptions.map((it) => (
                  <option key={it} value={it}>
                    {incidentImpactLabel(it, t)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t('incident_update.status')}>
            {(control) => (
              <select
                {...control}
                value={status}
                onChange={(e) => setStatus(e.target.value as OpenIncidentStatus)}
                className={SELECT_CLASS}
              >
                {OPEN_INCIDENT_STATUSES.map((it) => (
                  <option key={it} value={it}>
                    {incidentStatusLabel(it, t)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <MarkdownField
          label={t('incident_form.message_markdown')}
          value={message}
          placeholder={t('incident_form.message_placeholder')}
          onChange={setMessage}
        />
      </DialogBody>
      <FormActions
        submitLabel={isLoading ? t('common.saving') : t('common.create')}
        disabled={isLoading || !title.trim() || selectedMonitorIds.length === 0}
        onCancel={onCancel}
      />
    </form>
  );
}
