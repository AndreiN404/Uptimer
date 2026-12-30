import { useMemo, useState } from 'react';
import type {
  CreateNotificationChannelInput,
  NotificationChannel,
  WebhookChannelConfig,
} from '../api/types';
import { useI18n } from '../app/I18nContext';
import { FormActions } from './formFields';
import {
  CHECKBOX_CLASS,
  CheckboxField,
  cn,
  DialogBody,
  Field,
  INPUT_CLASS,
  Notice,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from './ui';

interface NotificationChannelFormProps {
  channel?: NotificationChannel | undefined;
  onSubmit: (data: CreateNotificationChannelInput) => void;
  onCancel: () => void;
  isLoading: boolean;
  error?: string | undefined;
}

type NotificationEventType = NonNullable<WebhookChannelConfig['enabled_events']>[number];

function safeJsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

function toMethod(value: string): NonNullable<WebhookChannelConfig['method']> {
  switch (value) {
    case 'GET':
    case 'POST':
    case 'PUT':
    case 'PATCH':
    case 'DELETE':
    case 'HEAD':
      return value;
    default:
      return 'POST';
  }
}

function toPayloadType(value: string): NonNullable<WebhookChannelConfig['payload_type']> {
  switch (value) {
    case 'json':
    case 'param':
    case 'x-www-form-urlencoded':
      return value;
    default:
      return 'json';
  }
}

export function NotificationChannelForm({
  channel,
  onSubmit,
  onCancel,
  isLoading,
  error,
}: NotificationChannelFormProps) {
  const { t } = useI18n();
  const [name, setName] = useState(channel?.name ?? '');
  const [url, setUrl] = useState(channel?.config_json.url ?? '');
  const [method, setMethod] = useState<NonNullable<WebhookChannelConfig['method']>>(
    channel?.config_json.method ?? 'POST',
  );

  const [timeoutMs, setTimeoutMs] = useState<number>(channel?.config_json.timeout_ms ?? 5000);
  const [payloadType, setPayloadType] = useState<NonNullable<WebhookChannelConfig['payload_type']>>(
    channel?.config_json.payload_type ?? 'json',
  );

  const [headersJson, setHeadersJson] = useState(
    safeJsonStringify(channel?.config_json.headers ?? {}),
  );

  const [messageTemplate, setMessageTemplate] = useState(
    channel?.config_json.message_template ?? '',
  );
  const [payloadTemplateJson, setPayloadTemplateJson] = useState(
    channel?.config_json.payload_template !== undefined
      ? safeJsonStringify(channel.config_json.payload_template)
      : '',
  );

  const [enabledEvents, setEnabledEvents] = useState<NotificationEventType[]>(
    channel?.config_json.enabled_events ?? [],
  );

  const [signingEnabled, setSigningEnabled] = useState<boolean>(
    channel?.config_json.signing?.enabled ?? false,
  );
  const [signingSecretRef, setSigningSecretRef] = useState<string>(
    channel?.config_json.signing?.secret_ref ?? '',
  );

  const headersParse = useMemo(() => {
    const trimmed = headersJson.trim();
    if (!trimmed) return { ok: true as const, value: {} as Record<string, string> };

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      return { ok: false as const, error: t('notification_form.error_headers_invalid_json') };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false as const,
        error: t('notification_form.error_headers_must_object'),
      };
    }

    for (const [k, vv] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof vv !== 'string') {
        return {
          ok: false as const,
          error: t('notification_form.error_header_value_string', { key: k }),
        };
      }
    }

    return { ok: true as const, value: parsed as Record<string, string> };
  }, [headersJson, t]);

  const payloadTemplateParse = useMemo(() => {
    const trimmed = payloadTemplateJson.trim();
    if (!trimmed) return { ok: true as const, value: undefined as unknown };

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      return {
        ok: false as const,
        error: t('notification_form.error_payload_template_invalid_json'),
      };
    }

    return { ok: true as const, value: parsed };
  }, [payloadTemplateJson, t]);

  const canSubmit = headersParse.ok && payloadTemplateParse.ok;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const config: WebhookChannelConfig = {
      url,
      method,
      timeout_ms: timeoutMs,
      payload_type: payloadType,
    };

    if (headersParse.ok && Object.keys(headersParse.value).length > 0) {
      config.headers = headersParse.value;
    }

    if (messageTemplate.trim()) {
      config.message_template = messageTemplate;
    }

    if (payloadTemplateParse.ok && payloadTemplateParse.value !== undefined) {
      config.payload_template = payloadTemplateParse.value;
    }

    if (enabledEvents.length > 0) {
      config.enabled_events = enabledEvents;
    }

    if (signingEnabled) {
      config.signing = { enabled: true, secret_ref: signingSecretRef };
    }

    onSubmit({ name, type: 'webhook', config_json: config });
  };

  const toggleEnabledEvent = (ev: NotificationEventType) => {
    setEnabledEvents((prev) => (prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]));
  };

  const allEvents: NotificationEventType[] = [
    'monitor.down',
    'monitor.up',
    'incident.created',
    'incident.updated',
    'incident.resolved',
    'maintenance.started',
    'maintenance.ended',
  ];

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        {error && <Notice tone="danger" title={error} />}
        <Field label={t('notification_form.name')}>
          {(control) => (
            <input
              {...control}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={INPUT_CLASS}
              autoFocus={!channel}
              required
            />
          )}
        </Field>
        <Field label={t('notification_form.webhook_url')}>
          {(control) => (
            <input
              {...control}
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={t('notification_form.webhook_url_placeholder')}
              className={INPUT_CLASS}
              required
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t('notification_form.method')}>
            {(control) => (
              <select
                {...control}
                value={method}
                onChange={(e) => setMethod(toMethod(e.target.value))}
                className={SELECT_CLASS}
              >
                {['POST', 'PUT', 'PATCH', 'DELETE', 'GET', 'HEAD'].map((it) => (
                  <option key={it} value={it}>
                    {it}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t('notification_form.timeout_ms')}>
            {(control) => (
              <input
                {...control}
                type="number"
                min={1}
                max={60000}
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(Number(e.target.value))}
                className={INPUT_CLASS}
              />
            )}
          </Field>
        </div>
        <Field
          label={t('notification_form.payload_type')}
          help={t('notification_form.payload_type_help')}
        >
          {(control) => (
            <select
              {...control}
              value={payloadType}
              onChange={(e) => setPayloadType(toPayloadType(e.target.value))}
              className={SELECT_CLASS}
            >
              <option value="json">{t('notification_form.payload_type_json')}</option>
              <option value="param">{t('notification_form.payload_type_query')}</option>
              <option value="x-www-form-urlencoded">
                {t('notification_form.payload_type_urlencoded')}
              </option>
            </select>
          )}
        </Field>
        <Field
          label={t('notification_form.headers_json')}
          error={!headersParse.ok && headersParse.error}
          help={t('notification_form.headers_help')}
        >
          {(control) => (
            <textarea
              {...control}
              value={headersJson}
              onChange={(e) => setHeadersJson(e.target.value)}
              className={cn(TEXTAREA_CLASS, 'font-mono')}
              rows={4}
              placeholder={t('notification_form.headers_placeholder')}
            />
          )}
        </Field>
        <Field
          label={t('notification_form.message_template_optional')}
          help={t('notification_form.message_template_help')}
        >
          {(control) => (
            <textarea
              {...control}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className={cn(TEXTAREA_CLASS, 'font-mono')}
              rows={3}
              placeholder={t('notification_form.message_template_placeholder')}
            />
          )}
        </Field>
        <Field
          label={t('notification_form.payload_template_optional')}
          error={!payloadTemplateParse.ok && payloadTemplateParse.error}
          help={t('notification_form.payload_template_help')}
        >
          {(control) => (
            <textarea
              {...control}
              value={payloadTemplateJson}
              onChange={(e) => setPayloadTemplateJson(e.target.value)}
              className={cn(TEXTAREA_CLASS, 'font-mono')}
              rows={6}
              placeholder={
                payloadType === 'json'
                  ? t('notification_form.payload_template_placeholder_json')
                  : t('notification_form.payload_template_placeholder_flat')
              }
            />
          )}
        </Field>
        <fieldset>
          <legend className="type-ui-strong mb-2 text-primary">
            {t('notification_form.enabled_events_optional')}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {allEvents.map((ev) => (
              <label
                key={ev}
                className="type-ui flex cursor-pointer items-center gap-3 text-secondary"
              >
                <input
                  type="checkbox"
                  className={CHECKBOX_CLASS}
                  checked={enabledEvents.includes(ev)}
                  onChange={() => toggleEnabledEvent(ev)}
                />
                <span>{ev}</span>
              </label>
            ))}
          </div>
          <p className="type-small mt-2 text-muted">{t('notification_form.enabled_events_help')}</p>
        </fieldset>
        <div className="space-y-5 border-t pt-5">
          <CheckboxField
            label={t('notification_form.signing_enable')}
            checked={signingEnabled}
            onChange={setSigningEnabled}
          />
          {signingEnabled && (
            <Field label={t('notification_form.signing_secret_ref')}>
              {(control) => (
                <input
                  {...control}
                  type="text"
                  value={signingSecretRef}
                  onChange={(e) => setSigningSecretRef(e.target.value)}
                  className={INPUT_CLASS}
                  placeholder={t('notification_form.signing_secret_ref_placeholder')}
                  required
                />
              )}
            </Field>
          )}
        </div>
      </DialogBody>
      <FormActions
        submitLabel={
          isLoading ? t('common.saving') : channel ? t('common.save') : t('common.create')
        }
        disabled={isLoading || !canSubmit}
        onCancel={onCancel}
      />
    </form>
  );
}
