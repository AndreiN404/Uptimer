import { useState } from 'react';

import type { CreateIncidentUpdateInput } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { incidentStatusLabel } from '../i18n/labels';
import { FormActions, MarkdownField } from './formFields';
import { OPEN_INCIDENT_STATUSES, type OpenIncidentStatus } from './IncidentForm';
import { DialogBody, Field, Notice, SELECT_CLASS } from './ui';

export function IncidentUpdateForm({
  onSubmit,
  onCancel,
  isLoading,
  error,
}: {
  onSubmit: (input: CreateIncidentUpdateInput) => void;
  onCancel: () => void;
  isLoading: boolean;
  error?: string | undefined;
}) {
  const { t } = useI18n();
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<OpenIncidentStatus | ''>('');
  const normalized = message.trim();

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(status === '' ? { message: normalized } : { message: normalized, status });
      }}
    >
      <DialogBody className="space-y-5">
        {error && <Notice tone="danger" title={error} />}
        <Field label={t('incident_update.status')}>
          {(control) => (
            <select
              {...control}
              value={status}
              onChange={(e) => setStatus(e.target.value as OpenIncidentStatus | '')}
              className={SELECT_CLASS}
            >
              <option value="">{t('incident_update.status_placeholder')}</option>
              {OPEN_INCIDENT_STATUSES.map((it) => (
                <option key={it} value={it}>
                  {incidentStatusLabel(it, t)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <MarkdownField
          label={t('incident_update.message')}
          value={message}
          placeholder={t('incident_update.message_placeholder')}
          onChange={setMessage}
          required
        />
      </DialogBody>
      <FormActions
        submitLabel={isLoading ? t('common.saving') : t('incident_update.post_update')}
        disabled={isLoading || !normalized}
        onCancel={onCancel}
      />
    </form>
  );
}
