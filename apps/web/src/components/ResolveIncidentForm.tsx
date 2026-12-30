import { useState } from 'react';

import type { ResolveIncidentInput } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { FormActions, MarkdownField } from './formFields';
import { DialogBody, Notice } from './ui';

export function ResolveIncidentForm({
  onSubmit,
  onCancel,
  isLoading,
  error,
}: {
  onSubmit: (input: ResolveIncidentInput) => void;
  onCancel: () => void;
  isLoading: boolean;
  error?: string | undefined;
}) {
  const { t } = useI18n();
  const [message, setMessage] = useState('');

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        const normalized = message.trim();
        onSubmit(normalized ? { message: normalized } : {});
      }}
    >
      <DialogBody className="space-y-5">
        {error && <Notice tone="danger" title={error} />}
        <MarkdownField
          label={t('resolve_incident.message')}
          value={message}
          placeholder={t('resolve_incident.message_placeholder')}
          onChange={setMessage}
        />
      </DialogBody>
      <FormActions
        submitLabel={isLoading ? t('resolve_incident.resolving') : t('resolve_incident.resolve')}
        disabled={isLoading}
        onCancel={onCancel}
      />
    </form>
  );
}
