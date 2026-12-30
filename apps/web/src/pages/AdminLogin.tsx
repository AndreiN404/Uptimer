import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, type Location } from 'react-router-dom';

import { ADMIN_PATH } from '../app/adminPaths';
import { useAuth } from '../app/AuthContext';
import { useI18n } from '../app/I18nContext';
import { useApplyServerLocaleSetting } from '../app/useApplyServerLocaleSetting';
import { fetchStatus } from '../api/client';
import { BrandMark } from '../components/icons';
import { Button, buttonClass, Field, INPUT_CLASS } from '../components/ui';

export function AdminLogin() {
  const { t } = useI18n();
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: Location } | null)?.from;

  const statusQuery = useQuery({
    queryKey: ['status'],
    queryFn: fetchStatus,
    staleTime: 60_000,
  });
  useApplyServerLocaleSetting(statusQuery.data?.site_locale);

  useEffect(() => {
    document.title = t('admin_login.document_title');
  }, [t]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmed = token.trim();
    if (!trimmed) {
      setError(t('admin_login.error_enter_token'));
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      await login(trimmed);
      navigate(from ? `${from.pathname}${from.search}` : ADMIN_PATH, { replace: true });
    } catch {
      setError(t('admin_login.error_invalid_token'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-page px-4 py-12">
      <div className="type-ui mb-8 flex items-center gap-2">
        <BrandMark />
        <span className="font-medium text-primary">
          {statusQuery.data?.site_title || 'Uptimer'}
        </span>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="w-full max-w-[416px] rounded-surface border bg-panel p-6 sm:p-8"
      >
        <h1 className="type-h2 text-primary">{t('admin_login.title')}</h1>
        <p className="type-ui mb-6 mt-2 text-muted">{t('admin_login.subtitle')}</p>
        <Field label={t('admin_login.token')} error={error}>
          {(control) => (
            <input
              {...control}
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className={INPUT_CLASS}
              placeholder={t('admin_login.placeholder')}
              autoComplete="current-password"
              autoFocus
            />
          )}
        </Field>
        <Button type="submit" className="mt-6 w-full" disabled={isSubmitting}>
          {isSubmitting ? t('admin_login.submitting') : t('admin_login.submit')}
        </Button>
      </form>

      <Link to="/" className={buttonClass('ghost', 'mt-6')}>
        {t('admin_login.back_to_status')}
      </Link>
    </main>
  );
}
