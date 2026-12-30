import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';

import { useI18n } from '../../app/I18nContext';
import { useAdminSettings } from '../../app/useAdminSettings';
import { ApiError, patchAdminSettings } from '../../api/client';
import type { AdminSettings, StatusResponse, UptimeRatingLevel } from '../../api/types';
import { AdminPageHeader } from '../../components/AdminLayout';
import { Field, INPUT_CLASS, Notice, SELECT_CLASS, TEXTAREA_CLASS } from '../../components/ui';
import { localeLabels, supportedLocales } from '../../i18n/messages';
import { formatError } from '../../utils/errors';

const OVERVIEW_RANGES: Array<AdminSettings['admin_default_overview_range']> = ['24h', '7d'];
const MONITOR_RANGES: Array<AdminSettings['admin_default_monitor_range']> = [
  '24h',
  '7d',
  '30d',
  '90d',
];
const RATING_LEVELS = [1, 2, 3, 4, 5] as const satisfies readonly UptimeRatingLevel[];

function isUnsupportedSiteLocaleError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  if (err.code !== 'INVALID_ARGUMENT') return false;
  const m = err.message.toLowerCase();
  return m.includes('site_locale') && m.includes('unrecognized');
}

function sanitizeSiteTitle(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) return 'Uptimer';
  return trimmed.slice(0, 100);
}

function sanitizeSiteDescription(value: string): string {
  return value.trim().slice(0, 500);
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.trunc(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function blurOnEnter(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key === 'Enter') e.currentTarget.blur();
}

function SettingsGroup({
  title,
  help,
  children,
}: {
  title: string;
  help: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-5 border-t py-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12 lg:py-8">
      <div>
        <h2 className="type-card text-primary">{title}</h2>
        <p className="type-small mt-1 text-muted">{help}</p>
      </div>
      <div className="min-w-0 space-y-5">{children}</div>
    </section>
  );
}

export function SettingsSection() {
  const { setLocaleSetting, t } = useI18n();
  const queryClient = useQueryClient();
  const { query: settingsQuery, settings } = useAdminSettings();
  const [serverLocalePatchSupported, setServerLocalePatchSupported] = useState(true);
  const [localePatchFallbackActive, setLocalePatchFallbackActive] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<AdminSettings | null>(null);
  const [focusedSetting, setFocusedSetting] = useState<keyof AdminSettings | null>(null);

  useEffect(() => {
    if (!settings) return;

    // Keep draft in sync with server, but don't clobber the field the user is currently editing.
    setSettingsDraft((prev) => {
      if (!prev) return settings;
      if (!focusedSetting) return settings;
      return { ...settings, [focusedSetting]: prev[focusedSetting] };
    });
  }, [settings, focusedSetting]);

  const applyLocaleLocally = (next: AdminSettings['site_locale']) => {
    setSettingsDraft((prev) => (prev ? { ...prev, site_locale: next } : prev));
    setLocaleSetting(next);
    queryClient.setQueryData<{ settings: AdminSettings }>(['admin-settings'], (old) =>
      old ? { settings: { ...old.settings, site_locale: next } } : old,
    );
    queryClient.setQueryData<StatusResponse>(['status'], (old) =>
      old ? { ...old, site_locale: next } : old,
    );
  };

  const patchSettingsMut = useMutation({
    mutationFn: (patch: Partial<AdminSettings>) => patchAdminSettings(patch),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: ['admin-settings'] });
      await queryClient.cancelQueries({ queryKey: ['status'] });

      const prevSettings = queryClient.getQueryData<{ settings: AdminSettings }>([
        'admin-settings',
      ]);
      const prevStatus = queryClient.getQueryData<StatusResponse>(['status']);

      if (prevSettings) {
        queryClient.setQueryData<{ settings: AdminSettings }>(['admin-settings'], {
          settings: { ...prevSettings.settings, ...patch },
        });
      }

      // Keep status page data in sync for fields used there (title + uptime rating).
      if (prevStatus) {
        const nextSiteTitle = typeof patch.site_title === 'string' ? patch.site_title : undefined;
        const nextRating = patch.uptime_rating_level as 1 | 2 | 3 | 4 | 5 | undefined;
        const nextLocale = patch.site_locale;

        queryClient.setQueryData<StatusResponse>(['status'], {
          ...prevStatus,
          ...(nextSiteTitle ? { site_title: nextSiteTitle } : {}),
          ...(typeof nextLocale === 'string' ? { site_locale: nextLocale } : {}),
          ...(nextRating
            ? {
                uptime_rating_level: nextRating,
                monitors: prevStatus.monitors.map((m) => ({
                  ...m,
                  uptime_rating_level: nextRating,
                })),
              }
            : {}),
        });

        if (typeof nextLocale === 'string') {
          setLocaleSetting(nextLocale);
        }
      }

      return { prevSettings, prevStatus };
    },
    onError: (err, patch, ctx) => {
      if (typeof patch.site_locale === 'string' && isUnsupportedSiteLocaleError(err)) {
        setServerLocalePatchSupported(false);
        setLocalePatchFallbackActive(true);
        applyLocaleLocally(patch.site_locale);
        return;
      }

      const prevSettings = (ctx as { prevSettings?: { settings: AdminSettings } } | undefined)
        ?.prevSettings;
      const prevStatus = (ctx as { prevStatus?: StatusResponse } | undefined)?.prevStatus;

      if (prevSettings) queryClient.setQueryData(['admin-settings'], prevSettings);
      if (prevStatus) queryClient.setQueryData(['status'], prevStatus);
    },
    onSuccess: (data, patch) => {
      if (patch.site_locale !== undefined) {
        setServerLocalePatchSupported(true);
        setLocalePatchFallbackActive(false);
      }
      queryClient.setQueryData(['admin-settings'], data);

      setSettingsDraft(data.settings);

      // Update status query cache so StatusPage header updates instantly.
      const title = data.settings.site_title;
      const level = data.settings.uptime_rating_level;
      const localeSetting = data.settings.site_locale;
      queryClient.setQueryData<StatusResponse>(['status'], (old) =>
        old
          ? {
              ...old,
              site_title: title,
              site_locale: localeSetting,
              uptime_rating_level: level,
              monitors: old.monitors.map((m) => ({ ...m, uptime_rating_level: level })),
            }
          : old,
      );
      setLocaleSetting(localeSetting);
    },
  });

  const save = (patch: Partial<AdminSettings>) => {
    setSettingsDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    const changed = Object.entries(patch).some(
      ([key, value]) => settings?.[key as keyof AdminSettings] !== value,
    );
    if (changed) patchSettingsMut.mutate(patch);
  };

  const disabled = !settingsDraft;

  const textControl = <K extends 'site_title' | 'site_timezone' | 'site_description'>(
    key: K,
    maxLength: number,
    sanitize: (value: string) => string,
  ) => ({
    value: settingsDraft?.[key] ?? '',
    maxLength,
    disabled,
    onChange: (e: { target: { value: string } }) => {
      const value = e.target.value;
      setSettingsDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
    },
    onFocus: () => setFocusedSetting(key),
    onBlur: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setFocusedSetting(null);
      save({ [key]: sanitize(e.currentTarget.value) });
    },
  });

  const numberControl = (
    key:
      | 'retention_check_results_days'
      | 'state_failures_to_down_from_up'
      | 'state_successes_to_up_from_down',
    fallback: number,
    max: number,
  ) => ({
    type: 'number',
    min: 1,
    max,
    value: settingsDraft?.[key] ?? fallback,
    disabled,
    onChange: (e: { target: { value: string } }) => {
      const raw = Number(e.target.value);
      const next = Number.isFinite(raw) ? Math.trunc(raw) : 1;
      setSettingsDraft((prev) => (prev ? { ...prev, [key]: next } : prev));
    },
    onFocus: () => setFocusedSetting(key),
    onBlur: (e: FocusEvent<HTMLInputElement>) => {
      setFocusedSetting(null);
      save({ [key]: clampInt(Number(e.currentTarget.value), 1, max) });
    },
    onKeyDown: blurOnEnter,
  });

  return (
    <div>
      <AdminPageHeader
        title={t('admin_dashboard.tab.settings')}
        lede={t('admin_dashboard.lede.settings')}
      />

      <div className="mt-6 space-y-6 lg:mt-8">
        {settingsQuery.isError && (
          <Notice tone="danger" title={t('admin_dashboard.failed_load_settings')} />
        )}
        {patchSettingsMut.isError && !localePatchFallbackActive && (
          <Notice tone="danger" title={t('admin_dashboard.failed_update_settings')}>
            {formatError(patchSettingsMut.error)}
          </Notice>
        )}

        <div>
          <SettingsGroup
            title={t('admin_settings.branding.title')}
            help={t('admin_settings.branding.help')}
          >
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <Field label={t('admin_settings.branding.site_title')}>
                {(control) => (
                  <input
                    {...control}
                    {...textControl('site_title', 100, sanitizeSiteTitle)}
                    onKeyDown={blurOnEnter}
                    className={INPUT_CLASS}
                  />
                )}
              </Field>
              <Field
                label={t('admin_settings.branding.timezone')}
                help={t('admin_settings.branding.timezone_help')}
              >
                {(control) => (
                  <input
                    {...control}
                    {...textControl('site_timezone', 64, (value) => value.trim() || 'UTC')}
                    onKeyDown={blurOnEnter}
                    placeholder="UTC"
                    className={INPUT_CLASS}
                  />
                )}
              </Field>
            </div>
            <Field label={t('admin_settings.branding.site_description')}>
              {(control) => (
                <textarea
                  {...control}
                  {...textControl('site_description', 500, sanitizeSiteDescription)}
                  rows={3}
                  className={TEXTAREA_CLASS}
                />
              )}
            </Field>
          </SettingsGroup>

          <SettingsGroup
            title={t('admin_settings.locale.title')}
            help={t('admin_settings.locale.help')}
          >
            <Field
              label={t('admin_settings.locale.label')}
              help={localePatchFallbackActive && t('admin_settings.locale.local_only')}
            >
              {(control) => (
                <select
                  {...control}
                  value={settingsDraft?.site_locale ?? 'auto'}
                  onChange={(e) => {
                    const next = e.target.value as AdminSettings['site_locale'];
                    applyLocaleLocally(next);
                    if (serverLocalePatchSupported) patchSettingsMut.mutate({ site_locale: next });
                  }}
                  disabled={disabled}
                  className={SELECT_CLASS}
                >
                  <option value="auto">{t('admin_settings.locale.option.auto')}</option>
                  {supportedLocales.map((locale) => (
                    <option key={locale} value={locale}>
                      {localeLabels[locale]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </SettingsGroup>

          <SettingsGroup
            title={t('admin_settings.uptime_rating.title')}
            help={t('admin_settings.uptime_rating.help')}
          >
            <Field label={t('admin_settings.uptime_rating.label')}>
              {(control) => (
                <select
                  {...control}
                  value={settingsDraft?.uptime_rating_level ?? 3}
                  onChange={(e) =>
                    save({ uptime_rating_level: Number(e.target.value) as UptimeRatingLevel })
                  }
                  disabled={disabled}
                  className={SELECT_CLASS}
                >
                  {RATING_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {t(`admin_settings.uptime_rating.level_${level}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </SettingsGroup>

          <SettingsGroup
            title={t('admin_settings.retention.title')}
            help={t('admin_settings.retention.help')}
          >
            <Field label={t('admin_settings.retention.days')}>
              {(control) => (
                <input
                  {...control}
                  {...numberControl('retention_check_results_days', 7, 365)}
                  className={INPUT_CLASS}
                />
              )}
            </Field>
          </SettingsGroup>

          <SettingsGroup
            title={t('admin_settings.state_machine.title')}
            help={t('admin_settings.state_machine.help')}
          >
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <Field label={t('admin_settings.state_machine.failures_to_down')}>
                {(control) => (
                  <input
                    {...control}
                    {...numberControl('state_failures_to_down_from_up', 2, 10)}
                    className={INPUT_CLASS}
                  />
                )}
              </Field>
              <Field label={t('admin_settings.state_machine.successes_to_up')}>
                {(control) => (
                  <input
                    {...control}
                    {...numberControl('state_successes_to_up_from_down', 2, 10)}
                    className={INPUT_CLASS}
                  />
                )}
              </Field>
            </div>
          </SettingsGroup>

          <SettingsGroup
            title={t('admin_settings.defaults.title')}
            help={t('admin_settings.defaults.help')}
          >
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
              <Field label={t('admin_settings.defaults.overview_range')}>
                {(control) => (
                  <select
                    {...control}
                    value={settingsDraft?.admin_default_overview_range ?? '24h'}
                    onChange={(e) =>
                      save({
                        admin_default_overview_range: e.target
                          .value as AdminSettings['admin_default_overview_range'],
                      })
                    }
                    disabled={disabled}
                    className={SELECT_CLASS}
                  >
                    {OVERVIEW_RANGES.map((range) => (
                      <option key={range} value={range}>
                        {range}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label={t('admin_settings.defaults.monitor_range')}>
                {(control) => (
                  <select
                    {...control}
                    value={settingsDraft?.admin_default_monitor_range ?? '24h'}
                    onChange={(e) =>
                      save({
                        admin_default_monitor_range: e.target
                          .value as AdminSettings['admin_default_monitor_range'],
                      })
                    }
                    disabled={disabled}
                    className={SELECT_CLASS}
                  >
                    {MONITOR_RANGES.map((range) => (
                      <option key={range} value={range}>
                        {range}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
          </SettingsGroup>
        </div>
      </div>
    </div>
  );
}
