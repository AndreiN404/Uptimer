import { Suspense, lazy } from 'react';
import { useI18n } from '../app/I18nContext';

// Load react-markdown on demand so the status page can render faster.
const ReactMarkdown = lazy(() => import('react-markdown'));

export function Markdown({ text }: { text: string }) {
  const { t } = useI18n();

  return (
    <div className="markdown-preview type-ui-relaxed text-secondary">
      <Suspense fallback={<div className="text-muted">{t('common.loading')}</div>}>
        <ReactMarkdown>{text}</ReactMarkdown>
      </Suspense>
    </div>
  );
}
