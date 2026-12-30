import { useMemo, useState } from 'react';

import type {
  AdminMonitor,
  CreateMonitorInput,
  HttpResponseMatchMode,
  MonitorType,
  PatchMonitorInput,
} from '../api/types';
import { useI18n } from '../app/I18nContext';
import { Icon } from './icons';
import { FormActions } from './formFields';
import {
  CheckboxField,
  cn,
  DialogBody,
  Field,
  INPUT_CLASS,
  Notice,
  SELECT_CLASS,
  TEXTAREA_CLASS,
} from './ui';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'] as const;

type HttpMethod = (typeof HTTP_METHODS)[number];

type CommonProps = {
  onCancel: () => void;
  isLoading: boolean;
  error?: string | undefined;
  groupOptions?: string[];
};

type CreateProps = CommonProps & {
  monitor?: undefined;
  onSubmit: (data: CreateMonitorInput) => void;
};

type EditProps = CommonProps & {
  monitor: AdminMonitor;
  onSubmit: (data: PatchMonitorInput) => void;
};

type TranslateFn = ReturnType<typeof useI18n>['t'];

function normalizeHttpResponseMatchMode(
  value: HttpResponseMatchMode | null | undefined,
): HttpResponseMatchMode {
  return value ?? 'contains';
}

function safeJsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

function toHttpMethod(value: string): HttpMethod {
  return HTTP_METHODS.find((method) => method === value) ?? 'GET';
}

function hasAdvancedHttpConfig(monitor: AdminMonitor | undefined): boolean {
  if (!monitor || monitor.type !== 'http') return false;

  const hasHeaders =
    !!monitor.http_headers_json && Object.keys(monitor.http_headers_json).length > 0;
  const hasExpected = !!monitor.expected_status_json && monitor.expected_status_json.length > 0;
  const hasBody = !!monitor.http_body && monitor.http_body.trim().length > 0;
  const hasKw = !!monitor.response_keyword && monitor.response_keyword.trim().length > 0;
  const hasForbiddenKw =
    !!monitor.response_forbidden_keyword && monitor.response_forbidden_keyword.trim().length > 0;

  return hasHeaders || hasExpected || hasBody || hasKw || hasForbiddenKw;
}

function parseHeadersJson(
  text: string,
  t: TranslateFn,
): { ok: true; value: Record<string, string> } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true as const, value: {} };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed) as unknown;
  } catch {
    return {
      ok: false as const,
      error: t('monitor_form.error_headers_invalid_json'),
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false as const, error: t('monitor_form.error_headers_must_object') };
  }

  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v !== 'string') {
      return { ok: false as const, error: t('monitor_form.error_header_value_string', { key: k }) };
    }
  }

  return { ok: true as const, value: parsed as Record<string, string> };
}

function parseExpectedStatusInput(
  text: string,
  t: TranslateFn,
): { ok: true; value: number[] | null } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true as const, value: null };

  const parseList = (parts: string[]) => {
    if (parts.length === 0) {
      return { ok: false as const, error: t('monitor_form.error_expected_status_empty') };
    }

    const out: number[] = [];
    for (const p of parts) {
      const n = Number.parseInt(p, 10);
      if (!Number.isFinite(n) || n < 100 || n > 599) {
        return {
          ok: false as const,
          error: t('monitor_form.error_expected_status_invalid', { value: p }),
        };
      }
      out.push(n);
    }

    return { ok: true as const, value: out };
  };

  // Also accept JSON array input like: [200, 204]
  if (trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      return {
        ok: false as const,
        error: t('monitor_form.error_expected_status_json_or_list'),
      };
    }

    if (!Array.isArray(parsed)) {
      return { ok: false as const, error: t('monitor_form.error_expected_status_must_array') };
    }

    const parts = parsed.map((x) => String(x));
    return parseList(parts);
  }

  const parts = trimmed
    .split(/[\s,]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return parseList(parts);
}

function parseOptionalSortOrderInput(
  text: string,
): { ok: true; value: number | undefined } | { ok: false } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, value: undefined };
  if (!/^-?\d+$/.test(trimmed)) return { ok: false };

  const n = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(n) || n < -100000 || n > 100000) return { ok: false };

  return { ok: true, value: n };
}

function parseRegexPatternInput(
  pattern: string,
  mode: HttpResponseMatchMode,
  t: TranslateFn,
): { ok: true } | { ok: false; error: string } {
  if (mode !== 'regex' || pattern.trim().length === 0) {
    return { ok: true };
  }

  try {
    void new RegExp(pattern);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: t('monitor_form.error_regex_invalid', {
        message: err instanceof Error ? err.message : String(err),
      }),
    };
  }
}

export function MonitorForm(props: CreateProps | EditProps) {
  const { t } = useI18n();
  const monitor = props.monitor;
  const groupOptions = useMemo(
    () =>
      [
        ...new Set(
          (props.groupOptions ?? []).map((name) => name.trim()).filter((name) => name.length > 0),
        ),
      ].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
    [props.groupOptions],
  );

  const [name, setName] = useState(monitor?.name ?? '');
  const [groupName, setGroupName] = useState(monitor?.group_name ?? '');
  const [groupSortOrderInput, setGroupSortOrderInput] = useState(
    monitor ? String(monitor.group_sort_order) : '',
  );
  const [groupSortOrderTouched, setGroupSortOrderTouched] = useState(false);
  const [sortOrder, setSortOrder] = useState(monitor?.sort_order ?? 0);
  const [showOnStatusPage, setShowOnStatusPage] = useState(monitor?.show_on_status_page ?? true);
  const [type, setType] = useState<MonitorType>(monitor?.type ?? 'http');
  const [target, setTarget] = useState(monitor?.target ?? '');
  const [intervalSec, setIntervalSec] = useState(monitor?.interval_sec ?? 60);
  const [timeoutMs, setTimeoutMs] = useState(monitor?.timeout_ms ?? 10000);

  const [httpMethod, setHttpMethod] = useState<HttpMethod>(
    toHttpMethod(monitor?.http_method ?? 'GET'),
  );

  const [showAdvancedHttp, setShowAdvancedHttp] = useState<boolean>(() =>
    hasAdvancedHttpConfig(monitor),
  );

  const [httpHeadersJson, setHttpHeadersJson] = useState(() => {
    if (!monitor || monitor.type !== 'http') return '';
    if (!monitor.http_headers_json || Object.keys(monitor.http_headers_json).length === 0)
      return '';
    return safeJsonStringify(monitor.http_headers_json);
  });

  const [expectedStatusInput, setExpectedStatusInput] = useState(() => {
    if (!monitor || monitor.type !== 'http') return '';
    if (!monitor.expected_status_json || monitor.expected_status_json.length === 0) return '';
    return monitor.expected_status_json.join(', ');
  });

  const [httpBody, setHttpBody] = useState(() =>
    monitor?.type === 'http' ? (monitor.http_body ?? '') : '',
  );
  const [responseKeyword, setResponseKeyword] = useState(() =>
    monitor?.type === 'http' ? (monitor.response_keyword ?? '') : '',
  );
  const [responseKeywordMode, setResponseKeywordMode] = useState<HttpResponseMatchMode>(() =>
    monitor?.type === 'http'
      ? normalizeHttpResponseMatchMode(monitor.response_keyword_mode)
      : 'contains',
  );
  const [responseForbiddenKeyword, setResponseForbiddenKeyword] = useState(() =>
    monitor?.type === 'http' ? (monitor.response_forbidden_keyword ?? '') : '',
  );
  const [responseForbiddenKeywordMode, setResponseForbiddenKeywordMode] =
    useState<HttpResponseMatchMode>(() =>
      monitor?.type === 'http'
        ? normalizeHttpResponseMatchMode(monitor.response_forbidden_keyword_mode)
        : 'contains',
    );

  const headersParse = useMemo(() => parseHeadersJson(httpHeadersJson, t), [httpHeadersJson, t]);
  const expectedStatusParse = useMemo(
    () => parseExpectedStatusInput(expectedStatusInput, t),
    [expectedStatusInput, t],
  );
  const responseKeywordRegexParse = useMemo(
    () => parseRegexPatternInput(responseKeyword, responseKeywordMode, t),
    [responseKeyword, responseKeywordMode, t],
  );
  const responseForbiddenKeywordRegexParse = useMemo(
    () => parseRegexPatternInput(responseForbiddenKeyword, responseForbiddenKeywordMode, t),
    [responseForbiddenKeyword, responseForbiddenKeywordMode, t],
  );
  const groupSortOrderParse = useMemo(
    () => parseOptionalSortOrderInput(groupSortOrderInput),
    [groupSortOrderInput],
  );

  const canSubmit =
    name.trim().length > 0 &&
    target.trim().length > 0 &&
    groupSortOrderParse.ok &&
    (type !== 'http' ||
      !showAdvancedHttp ||
      (headersParse.ok &&
        expectedStatusParse.ok &&
        responseKeywordRegexParse.ok &&
        responseForbiddenKeywordRegexParse.ok));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const normalizedGroupName = groupName.trim();
    const base = {
      name: name.trim(),
      target: target.trim(),
      sort_order: sortOrder,
      show_on_status_page: showOnStatusPage,
      interval_sec: intervalSec,
      timeout_ms: timeoutMs,
    };

    if (monitor) {
      const data: PatchMonitorInput = {
        ...base,
        group_name: normalizedGroupName.length > 0 ? normalizedGroupName : null,
      };
      if (
        groupSortOrderTouched &&
        groupSortOrderParse.ok &&
        groupSortOrderParse.value !== undefined
      ) {
        data.group_sort_order = groupSortOrderParse.value;
      }

      if (type === 'http') {
        data.http_method = httpMethod;

        if (showAdvancedHttp) {
          if (headersParse.ok) {
            data.http_headers_json =
              Object.keys(headersParse.value).length > 0 ? headersParse.value : null;
          }

          if (expectedStatusParse.ok) {
            data.expected_status_json = expectedStatusParse.value;
          }

          data.http_body = httpBody.trim().length > 0 ? httpBody : null;
          data.response_keyword = responseKeyword.trim().length > 0 ? responseKeyword.trim() : null;
          data.response_keyword_mode =
            responseKeyword.trim().length > 0 ? responseKeywordMode : null;
          data.response_forbidden_keyword =
            responseForbiddenKeyword.trim().length > 0 ? responseForbiddenKeyword.trim() : null;
          data.response_forbidden_keyword_mode =
            responseForbiddenKeyword.trim().length > 0 ? responseForbiddenKeywordMode : null;
        } else {
          // In edit mode, hiding advanced options means reset all persisted advanced HTTP settings.
          data.http_headers_json = null;
          data.expected_status_json = null;
          data.http_body = null;
          data.response_keyword = null;
          data.response_keyword_mode = null;
          data.response_forbidden_keyword = null;
          data.response_forbidden_keyword_mode = null;
        }
      }

      props.onSubmit(data);
      return;
    }

    const data: CreateMonitorInput = { ...base, type };
    if (normalizedGroupName.length > 0) data.group_name = normalizedGroupName;
    if (groupSortOrderParse.ok && groupSortOrderParse.value !== undefined) {
      data.group_sort_order = groupSortOrderParse.value;
    }

    if (type === 'http') {
      data.http_method = httpMethod;

      if (showAdvancedHttp) {
        if (headersParse.ok && Object.keys(headersParse.value).length > 0) {
          data.http_headers_json = headersParse.value;
        }

        if (expectedStatusParse.ok && expectedStatusParse.value !== null) {
          data.expected_status_json = expectedStatusParse.value;
        }

        if (httpBody.trim().length > 0) {
          data.http_body = httpBody;
        }

        if (responseKeyword.trim().length > 0) {
          data.response_keyword = responseKeyword.trim();
          data.response_keyword_mode = responseKeywordMode;
        }

        if (responseForbiddenKeyword.trim().length > 0) {
          data.response_forbidden_keyword = responseForbiddenKeyword.trim();
          data.response_forbidden_keyword_mode = responseForbiddenKeywordMode;
        }
      }
    }

    props.onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <DialogBody className="space-y-5">
        {props.error && <Notice tone="danger" title={props.error} />}
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t('monitor_form.name')}>
            {(control) => (
              <input
                {...control}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={INPUT_CLASS}
                autoFocus={!monitor}
                required
              />
            )}
          </Field>
          <Field label={t('monitor_form.group_optional')}>
            {(control) => (
              <>
                <input
                  {...control}
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className={INPUT_CLASS}
                  placeholder={t('monitor_form.group_placeholder')}
                  list="monitor-group-options"
                />
                <datalist id="monitor-group-options">
                  {groupOptions.map((group) => (
                    <option key={group} value={group} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t('monitor_form.type')}>
            {(control) => (
              <select
                {...control}
                value={type}
                onChange={(e) => setType(e.target.value as MonitorType)}
                className={SELECT_CLASS}
                disabled={!!monitor}
              >
                <option value="http">{t('monitor_form.type_http')}</option>
                <option value="tcp">{t('monitor_form.type_tcp')}</option>
              </select>
            )}
          </Field>
          {type === 'http' && (
            <Field label={t('monitor_form.method')}>
              {(control) => (
                <select
                  {...control}
                  value={httpMethod}
                  onChange={(e) => setHttpMethod(toHttpMethod(e.target.value))}
                  className={SELECT_CLASS}
                >
                  {HTTP_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
        </div>
        <Field
          label={
            type === 'http' ? t('monitor_form.target_url') : t('monitor_form.target_host_port')
          }
        >
          {(control) => (
            <input
              {...control}
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={
                type === 'http'
                  ? t('monitor_form.target_url_placeholder')
                  : t('monitor_form.target_host_port_placeholder')
              }
              className={INPUT_CLASS}
              required
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t('monitor_form.interval_sec')}>
            {(control) => (
              <input
                {...control}
                type="number"
                value={intervalSec}
                onChange={(e) => setIntervalSec(Number(e.target.value))}
                min={60}
                className={INPUT_CLASS}
              />
            )}
          </Field>
          <Field label={t('monitor_form.timeout_ms')}>
            {(control) => (
              <input
                {...control}
                type="number"
                value={timeoutMs}
                onChange={(e) => setTimeoutMs(Number(e.target.value))}
                min={1000}
                className={INPUT_CLASS}
              />
            )}
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
          <Field label={t('monitor_form.group_order')} help={t('monitor_form.group_order_help')}>
            {(control) => (
              <input
                {...control}
                type="number"
                value={groupSortOrderInput}
                onChange={(e) => {
                  setGroupSortOrderInput(e.target.value);
                  setGroupSortOrderTouched(true);
                }}
                min={-100000}
                max={100000}
                className={INPUT_CLASS}
              />
            )}
          </Field>
          <Field label={t('monitor_form.sort_order')} help={t('monitor_form.sort_order_help')}>
            {(control) => (
              <input
                {...control}
                type="number"
                value={sortOrder}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value, 10);
                  setSortOrder(Number.isFinite(n) ? n : 0);
                }}
                min={-100000}
                max={100000}
                className={INPUT_CLASS}
              />
            )}
          </Field>
        </div>
        <CheckboxField
          label={t('monitor_form.show_on_status_page')}
          help={t('monitor_form.show_on_status_page_help')}
          checked={showOnStatusPage}
          onChange={setShowOnStatusPage}
        />
        {type === 'http' && (
          <div className="rounded-control border">
            <button
              type="button"
              aria-expanded={showAdvancedHttp}
              onClick={() => setShowAdvancedHttp((value) => !value)}
              className="type-ui-strong flex w-full items-center gap-3 px-4 py-3 text-left text-primary"
            >
              <Icon
                name="chevron-right"
                className={cn('text-muted transition-transform', showAdvancedHttp && 'rotate-90')}
              />
              {t('monitor_form.advanced_http_options')}
            </button>
            {showAdvancedHttp && (
              <div className="space-y-5 border-t p-4">
                <Field
                  label={t('monitor_form.headers_optional')}
                  error={!headersParse.ok && headersParse.error}
                  help={t('monitor_form.headers_help')}
                >
                  {(control) => (
                    <textarea
                      {...control}
                      value={httpHeadersJson}
                      onChange={(e) => setHttpHeadersJson(e.target.value)}
                      className={cn(TEXTAREA_CLASS, 'font-mono')}
                      rows={4}
                      placeholder={t('monitor_form.headers_placeholder')}
                    />
                  )}
                </Field>
                <Field
                  label={t('monitor_form.expected_status_optional')}
                  error={!expectedStatusParse.ok && expectedStatusParse.error}
                  help={t('monitor_form.expected_status_help')}
                >
                  {(control) => (
                    <input
                      {...control}
                      type="text"
                      value={expectedStatusInput}
                      onChange={(e) => setExpectedStatusInput(e.target.value)}
                      className={INPUT_CLASS}
                      placeholder={t('monitor_form.expected_status_placeholder')}
                    />
                  )}
                </Field>
                <Field label={t('monitor_form.body_optional')}>
                  {(control) => (
                    <textarea
                      {...control}
                      value={httpBody}
                      onChange={(e) => setHttpBody(e.target.value)}
                      className={cn(TEXTAREA_CLASS, 'font-mono')}
                      rows={4}
                      placeholder={
                        httpMethod === 'GET' || httpMethod === 'HEAD'
                          ? t('monitor_form.body_placeholder_get_head')
                          : t('monitor_form.body_placeholder_default')
                      }
                    />
                  )}
                </Field>
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_180px] sm:gap-4">
                  <Field
                    label={t('monitor_form.response_must_contain_optional')}
                    error={!responseKeywordRegexParse.ok && responseKeywordRegexParse.error}
                    help={responseKeywordMode === 'regex' && t('monitor_form.response_regex_help')}
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="text"
                        value={responseKeyword}
                        onChange={(e) => setResponseKeyword(e.target.value)}
                        className={INPUT_CLASS}
                        placeholder={t('monitor_form.response_must_contain_placeholder')}
                      />
                    )}
                  </Field>
                  <Field label={t('monitor_form.match_mode')}>
                    {(control) => (
                      <select
                        {...control}
                        value={responseKeywordMode}
                        onChange={(e) =>
                          setResponseKeywordMode(e.target.value as HttpResponseMatchMode)
                        }
                        className={SELECT_CLASS}
                      >
                        <option value="contains">{t('monitor_form.match_mode_contains')}</option>
                        <option value="regex">{t('monitor_form.match_mode_regex')}</option>
                      </select>
                    )}
                  </Field>
                </div>
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_180px] sm:gap-4">
                  <Field
                    label={t('monitor_form.response_must_not_contain_optional')}
                    error={
                      !responseForbiddenKeywordRegexParse.ok &&
                      responseForbiddenKeywordRegexParse.error
                    }
                    help={
                      responseForbiddenKeywordMode === 'regex' &&
                      t('monitor_form.response_regex_help')
                    }
                  >
                    {(control) => (
                      <input
                        {...control}
                        type="text"
                        value={responseForbiddenKeyword}
                        onChange={(e) => setResponseForbiddenKeyword(e.target.value)}
                        className={INPUT_CLASS}
                        placeholder={t('monitor_form.response_must_not_contain_placeholder')}
                      />
                    )}
                  </Field>
                  <Field label={t('monitor_form.match_mode')}>
                    {(control) => (
                      <select
                        {...control}
                        value={responseForbiddenKeywordMode}
                        onChange={(e) =>
                          setResponseForbiddenKeywordMode(e.target.value as HttpResponseMatchMode)
                        }
                        className={SELECT_CLASS}
                      >
                        <option value="contains">{t('monitor_form.match_mode_contains')}</option>
                        <option value="regex">{t('monitor_form.match_mode_regex')}</option>
                      </select>
                    )}
                  </Field>
                </div>
                {monitor && <p className="type-small text-muted">{t('monitor_form.clear_help')}</p>}
              </div>
            )}
          </div>
        )}
      </DialogBody>
      <FormActions
        submitLabel={
          props.isLoading ? t('common.saving') : monitor ? t('common.save') : t('common.create')
        }
        disabled={props.isLoading || !canSubmit}
        onCancel={props.onCancel}
      />
    </form>
  );
}
