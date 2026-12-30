import { useMemo, useState } from 'react';
import type {
  CreateMaintenanceWindowInput,
  MaintenanceWindow,
  PatchMaintenanceWindowInput,
} from '../api/types';
import { useI18n } from '../app/I18nContext';
import { FormActions, MarkdownField, MonitorPicker, type MonitorOption } from './formFields';
import { cn, DialogBody, Field, INPUT_CLASS, Notice } from './ui';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDatetimeLocal(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fromDatetimeLocal(value: string): number | null {
  if (!value) return null;
  const d = new Date(value);
  const ms = d.getTime();
  if (!Number.isFinite(ms)) return null;
  return Math.floor(ms / 1000);
}

type CommonProps = {
  onCancel: () => void;
  isLoading: boolean;
  error?: string | undefined;
  monitors: MonitorOption[];
};
type CreateProps = CommonProps & {
  window?: undefined;
  onSubmit: (input: CreateMaintenanceWindowInput) => void;
};
type EditProps = CommonProps & {
  window: MaintenanceWindow;
  onSubmit: (input: PatchMaintenanceWindowInput) => void;
};

export function MaintenanceWindowForm(props: CreateProps | EditProps) {
  const { window, onCancel, isLoading, error, monitors } = props;
  const { t } = useI18n();

  const [title, setTitle] = useState(window?.title ?? '');
  const [message, setMessage] = useState(window?.message ?? '');
  const [startsAt, setStartsAt] = useState(window ? toDatetimeLocal(window.starts_at) : '');
  const [endsAt, setEndsAt] = useState(window ? toDatetimeLocal(window.ends_at) : '');
  const [selectedMonitorIds, setSelectedMonitorIds] = useState<number[]>(window?.monitor_ids ?? []);

  const normalized = useMemo(() => message.trim(), [message]);
  const parsed = useMemo(
    () => ({ starts_at: fromDatetimeLocal(startsAt), ends_at: fromDatetimeLocal(endsAt) }),
    [startsAt, endsAt],
  );

  const timeError =
    parsed.starts_at === null || parsed.ends_at === null
      ? t('maintenance_form.time_required')
      : parsed.starts_at >= parsed.ends_at
        ? t('maintenance_form.start_before_end')
        : null;

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          timeError ||
          parsed.starts_at === null ||
          parsed.ends_at === null ||
          selectedMonitorIds.length === 0
        )
          return;
        const base = {
          title: title.trim(),
          starts_at: parsed.starts_at,
          ends_at: parsed.ends_at,
          monitor_ids: selectedMonitorIds,
        };
        if (props.window) props.onSubmit({ ...base, message: normalized || null });
        else props.onSubmit(normalized ? { ...base, message: normalized } : base);
      }}
    >
      <DialogBody className="space-y-5">
        {error && <Notice tone="danger" title={error} />}
        <Field label={t('maintenance_form.title')}>
          {(control) => (
            <input
              {...control}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={INPUT_CLASS}
              placeholder={t('maintenance_form.title_placeholder')}
              autoFocus={!window}
              required
            />
          )}
        </Field>
        <MonitorPicker
          label={t('maintenance_form.affected_monitors')}
          monitors={monitors}
          selected={selectedMonitorIds}
          emptyText={t('maintenance_form.no_monitors')}
          error={
            monitors.length > 0 && selectedMonitorIds.length === 0
              ? t('maintenance_form.select_at_least_one')
              : null
          }
          onChange={setSelectedMonitorIds}
        />
        <div>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
            <Field label={t('maintenance_form.starts_at')}>
              {(control) => (
                <input
                  {...control}
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className={INPUT_CLASS}
                  required
                />
              )}
            </Field>
            <Field label={t('maintenance_form.ends_at')}>
              {(control) => (
                <input
                  {...control}
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className={INPUT_CLASS}
                  required
                />
              )}
            </Field>
          </div>
          {timeError && (
            <p
              className={cn('type-small mt-2', startsAt && endsAt ? 'text-danger' : 'text-muted')}
              role="status"
            >
              {timeError}
            </p>
          )}
        </div>
        <MarkdownField
          label={t('maintenance_form.message')}
          value={message}
          placeholder={t('maintenance_form.message_placeholder')}
          onChange={setMessage}
        />
      </DialogBody>
      <FormActions
        submitLabel={
          isLoading ? t('common.saving') : window ? t('common.save') : t('common.create')
        }
        disabled={isLoading || !title.trim() || !!timeError || !selectedMonitorIds.length}
        onCancel={onCancel}
      />
    </form>
  );
}
