import type { ReactNode } from 'react';

import { useI18n } from '../app/I18nContext';
import { Button, Dialog, DialogActions, DialogBody, Notice } from './ui';

export function ConfirmDeleteDialog({
  name,
  description,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  name: string;
  description: ReactNode;
  isPending: boolean;
  error?: string | undefined;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();

  return (
    <Dialog size="sm" title={t('confirm_delete.title', { name })} onClose={onClose}>
      <DialogBody className="space-y-4">
        <p className="type-ui-relaxed text-secondary">{description}</p>
        {error && (
          <Notice tone="danger" title={t('confirm_delete.failed')}>
            {error}
          </Notice>
        )}
      </DialogBody>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={isPending}>
          {isPending ? t('confirm_delete.pending') : t('common.delete')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
