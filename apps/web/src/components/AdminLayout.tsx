import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { ADMIN_ANALYTICS_PATH, ADMIN_PATH } from '../app/adminPaths';
import { adminTabPath, type AdminTab } from '../app/adminTabs';
import { useAuth } from '../app/AuthContext';
import { useI18n, type MessageKey } from '../app/I18nContext';
import { useAdminSettings } from '../app/useAdminSettings';
import { useApplyServerLocaleSetting } from '../app/useApplyServerLocaleSetting';
import { Icon } from './icons';
import { AppHeader, Brand, MenuLink, SkipLink } from './layout';
import { Button, buttonClass, cn } from './ui';

export type AdminPage = AdminTab | 'analytics';

const NAV_GROUPS: ReadonlyArray<{
  labelKey: MessageKey;
  items: ReadonlyArray<{ page: AdminPage; labelKey: MessageKey; to: string }>;
}> = [
  {
    labelKey: 'admin_nav.monitoring',
    items: [
      {
        page: 'monitors',
        labelKey: 'admin_dashboard.tab.monitors',
        to: adminTabPath('monitors'),
      },
      {
        page: 'analytics',
        labelKey: 'admin_analytics.analytics_title',
        to: ADMIN_ANALYTICS_PATH,
      },
    ],
  },
  {
    labelKey: 'admin_nav.communication',
    items: [
      {
        page: 'incidents',
        labelKey: 'admin_dashboard.tab.incidents',
        to: adminTabPath('incidents'),
      },
      {
        page: 'maintenance',
        labelKey: 'admin_dashboard.tab.maintenance',
        to: adminTabPath('maintenance'),
      },
      {
        page: 'notifications',
        labelKey: 'admin_dashboard.tab.notifications',
        to: adminTabPath('notifications'),
      },
    ],
  },
  {
    labelKey: 'admin_nav.system',
    items: [
      {
        page: 'settings',
        labelKey: 'admin_dashboard.tab.settings',
        to: adminTabPath('settings'),
      },
    ],
  },
];

export function AdminLayout({
  page,
  documentTitle,
  children,
}: {
  page: AdminPage;
  documentTitle: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { logout } = useAuth();
  const { settings, siteTitle } = useAdminSettings();
  useApplyServerLocaleSetting(settings?.site_locale);

  useEffect(() => {
    document.title = `${siteTitle} · ${documentTitle}`;
  }, [documentTitle, siteTitle]);

  const statusPageLink = (className?: string) => (
    <Link to="/" className={buttonClass('secondary', className)}>
      {t('admin_nav.view_status_page')}
      <Icon name="arrow-up-right" />
    </Link>
  );
  const logoutButton = (className?: string) => (
    <Button variant="ghost" onClick={logout} className={className}>
      {t('common.logout')}
      <Icon name="log-out" />
    </Button>
  );

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <SkipLink />
      <AppHeader
        brand={
          <Brand
            title={siteTitle}
            context={
              <>
                <span className="lg:hidden">{t('admin_nav.admin')}</span>
                <span className="hidden lg:inline">{t('admin_nav.status_admin')}</span>
              </>
            }
            to={ADMIN_PATH}
          />
        }
        actions={
          <>
            {statusPageLink()}
            {logoutButton()}
          </>
        }
        menu={
          <>
            <nav aria-label={t('nav.main')} className="space-y-6">
              {NAV_GROUPS.map((group) => (
                <div key={group.labelKey}>
                  <p className="type-small text-muted">{t(group.labelKey)}</p>
                  <ul>
                    {group.items.map((item) => (
                      <MenuLink key={item.page} to={item.to} active={item.page === page}>
                        {t(item.labelKey)}
                      </MenuLink>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="mt-6 grid gap-2">
              {statusPageLink()}
              {logoutButton()}
            </div>
          </>
        }
      />

      <div className="flex flex-1">
        <aside className="hidden w-72 shrink-0 border-r bg-panel lg:block">
          <nav
            aria-label={t('nav.main')}
            className="sticky top-[61px] max-h-[calc(100vh-61px)] space-y-8 overflow-y-auto px-6 pb-12 pt-8"
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.labelKey}>
                <p className="type-ui-strong mb-2 border-b pb-2.5 text-primary">
                  {t(group.labelKey)}
                </p>
                <ul className="space-y-1">
                  {group.items.map((item) => (
                    <li key={item.page}>
                      <Link
                        to={item.to}
                        aria-current={item.page === page ? 'page' : undefined}
                        className={cn(
                          'type-ui block rounded-control py-[7px] pl-3 pr-2 transition-colors',
                          item.page === page
                            ? 'font-medium text-accent'
                            : 'text-muted hover:bg-hover hover:text-primary',
                        )}
                      >
                        {t(item.labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto min-w-0 max-w-[1240px] flex-1 px-4 pb-16 pt-6 outline-none focus-visible:shadow-none sm:px-6 lg:px-12 lg:pb-24 lg:pt-12"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminPageHeader({
  title,
  lede,
  action,
}: {
  title: string;
  lede: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
      <div>
        <h1 className="type-h1 text-primary">{title}</h1>
        <p className="mt-1 text-[15px] leading-6 text-secondary lg:mt-2 lg:text-base">{lede}</p>
      </div>
      {action && (
        <Button onClick={action.onClick} className="w-full shrink-0 md:w-auto">
          {action.label}
          <Icon name="plus" />
        </Button>
      )}
    </div>
  );
}
