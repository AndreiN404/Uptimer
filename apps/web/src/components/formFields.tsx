import { useId, type ReactNode } from 'react';

import { useI18n } from '../app/I18nContext';
import { Markdown } from './Markdown';
import { Button, CHECKBOX_CLASS, DialogActions, Field, TEXTAREA_CLASS } from './ui';

export interface MonitorOption {
  id: number;
  name: string;
}

export function MonitorPicker({
  label,
  monitors,
  selected,
  emptyText,
  error,
  onChange,
}: {
  label: string;
  monitors: MonitorOption[];
  selected: number[];
  emptyText: string;
  error?: string | null;
  onChange: (ids: number[]) => void;
}) {
  const id = useId();

  return (
    <fieldset className="min-w-0" aria-describedby={error ? `${id}-note` : undefined}>
      <legend className="type-ui-strong mb-2 text-primary">{label}</legend>
      {monitors.length === 0 ? (
        <p className="type-ui text-muted">{emptyText}</p>
      ) : (
        <div className="max-h-44 overflow-y-auto rounded-control border border-control bg-subtle p-1">
          {monitors.map((monitor) => (
            <label
              key={monitor.id}
              className="type-ui flex cursor-pointer items-center gap-3 rounded px-2 py-1.5 text-secondary hover:bg-hover hover:text-primary"
            >
              <input
                type="checkbox"
                className={CHECKBOX_CLASS}
                checked={selected.includes(monitor.id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked
                      ? [...selected, monitor.id]
                      : selected.filter((it) => it !== monitor.id),
                  )
                }
              />
              <span className="min-w-0 break-words">{monitor.name}</span>
            </label>
          ))}
        </div>
      )}
      {error && (
        <p id={`${id}-note`} className="type-small mt-2 text-muted">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function MarkdownField({
  label,
  value,
  placeholder,
  required = false,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  const preview = value.trim();

  return (
    <>
      <Field label={label}>
        {(control) => (
          <textarea
            {...control}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={5}
            className={TEXTAREA_CLASS}
            placeholder={placeholder}
            required={required}
          />
        )}
      </Field>
      {preview && (
        <div>
          <p className="type-ui-strong mb-2 text-primary">{t('common.preview')}</p>
          <div className="rounded-control border bg-panel p-4">
            <Markdown text={preview} />
          </div>
        </div>
      )}
    </>
  );
}

export function FormActions({
  submitLabel,
  disabled,
  onCancel,
}: {
  submitLabel: ReactNode;
  disabled: boolean;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  return (
    <DialogActions>
      <Button variant="ghost" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" disabled={disabled}>
        {submitLabel}
      </Button>
    </DialogActions>
  );
}
