import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

import { useI18n } from '../app/I18nContext';
import { SITE_LINKS } from '../app/siteLinks';
import { BrandMark, Icon } from './icons';
import { buttonClass, cn, IconButton, ThemeToggle } from './ui';

export function Brand({ title, context, to }: { title: string; context: ReactNode; to: string }) {
  return (
    <Link to={to} className="type-ui flex min-w-0 items-center gap-2" data-tap>
      <BrandMark />
      <span className="truncate font-medium text-primary">{title}</span>
      <span className="text-muted" aria-hidden="true">
        /
      </span>
      <span className="shrink-0 text-muted">{context}</span>
    </Link>
  );
}

export function SkipLink() {
  const { t } = useI18n();
  return (
    <a
      href="#main"
      className={buttonClass(
        'primary',
        'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-40',
      )}
    >
      {t('nav.skip_to_content')}
    </a>
  );
}

/** Sticky page header. Below `lg` the navigation moves into a full-screen menu. */
export function AppHeader({
  brand,
  nav,
  actions,
  menu,
}: {
  brand: ReactNode;
  nav?: ReactNode;
  actions: ReactNode;
  menu: ReactNode;
}) {
  const { t } = useI18n();
  const menuId = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const close = () => setOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', close);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      desktop.removeEventListener('change', close);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-30 border-b bg-page">
      <div className="flex h-[60px] items-center gap-4 px-4 lg:gap-10 lg:px-6">
        <div className="min-w-0 flex-1 lg:flex-none">{brand}</div>
        {nav}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <div className="hidden items-center gap-2 lg:flex">{actions}</div>
          <IconButton
            icon={open ? 'x' : 'menu'}
            label={open ? t('nav.close_menu') : t('nav.open_menu')}
            aria-expanded={open}
            aria-controls={menuId}
            className="lg:hidden"
            onClick={() => setOpen((value) => !value)}
          />
        </div>
      </div>
      {open && (
        <div
          id={menuId}
          className="fixed inset-x-0 bottom-0 top-[61px] overflow-y-auto bg-page px-4 py-6 lg:hidden"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a, button')) setOpen(false);
          }}
        >
          {menu}
        </div>
      )}
    </header>
  );
}

export function MenuLink({
  to,
  active,
  children,
}: {
  to: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <li className="border-b">
      <Link
        to={to}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'type-ui-strong flex h-[52px] items-center',
          active ? 'text-accent' : 'text-primary',
        )}
      >
        {children}
      </Link>
    </li>
  );
}

export function PublicLayout({
  siteTitle,
  siteDescription,
  children,
}: {
  siteTitle: string;
  siteDescription?: string | undefined;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navItems = [
    { to: '/', label: t('nav.overview') },
    { to: '/history/incidents', label: t('nav.incidents') },
    { to: '/history/maintenance', label: t('nav.maintenance') },
  ];
  const footerLinks = [
    { href: SITE_LINKS.website, label: t('nav.website') },
    { href: SITE_LINKS.privacy, label: t('nav.privacy') },
    { href: SITE_LINKS.contact, label: t('nav.contact') },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <SkipLink />
      <AppHeader
        brand={<Brand title={siteTitle} context={t('nav.status')} to="/" />}
        nav={
          <nav aria-label={t('nav.main')} className="hidden h-full gap-6 lg:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end
                className={({ isActive }) =>
                  cn(
                    'type-ui-strong relative flex h-full items-center transition-colors',
                    isActive
                      ? 'text-primary after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-brand'
                      : 'text-muted hover:text-primary',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        }
        actions={
          <>
            {SITE_LINKS.help && (
              <a href={SITE_LINKS.help} className={buttonClass('secondary')}>
                {t('nav.help_center')}
                <Icon name="arrow-up-right" />
              </a>
            )}
            {SITE_LINKS.app && (
              <a href={SITE_LINKS.app} className={buttonClass('primary')}>
                {t('nav.open_app')}
                <Icon name="arrow-up-right" />
              </a>
            )}
          </>
        }
        menu={
          <nav aria-label={t('nav.main')}>
            <ul>
              {navItems.map((item) => (
                <MenuLink key={item.to} to={item.to} active={pathname === item.to}>
                  {item.label}
                </MenuLink>
              ))}
              {SITE_LINKS.help && (
                <li className="border-b">
                  <a
                    href={SITE_LINKS.help}
                    className="type-ui-strong flex h-[52px] items-center text-primary"
                  >
                    {t('nav.help_center')}
                  </a>
                </li>
              )}
            </ul>
            {SITE_LINKS.app && (
              <a href={SITE_LINKS.app} className={buttonClass('primary', 'mt-6 w-full')}>
                {t('nav.open_app')}
                <Icon name="arrow-up-right" />
              </a>
            )}
          </nav>
        }
      />

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1168px] flex-1 px-4 pb-16 pt-6 outline-none focus-visible:shadow-none sm:px-6 lg:pb-24 lg:pt-12"
      >
        {children}
      </main>

      <footer className="border-t">
        <div className="type-ui flex flex-col gap-4 px-4 py-6 text-muted md:flex-row md:items-center md:gap-6 md:px-6 md:py-8">
          <div className="flex min-w-0 items-center gap-2 md:mr-auto">
            <BrandMark />
            <span className="font-medium text-primary">{siteTitle}</span>
            {siteDescription && (
              <span className="hidden truncate lg:inline">{siteDescription}</span>
            )}
          </div>
          <p className="order-last md:order-none">
            © {new Date().getFullYear()} {siteTitle}
          </p>
          {footerLinks.some((link) => link.href) && (
            <ul className="flex flex-wrap gap-6">
              {footerLinks.map(
                (link) =>
                  link.href && (
                    <li key={link.label}>
                      <a href={link.href} className="text-secondary hover:text-primary">
                        {link.label}
                      </a>
                    </li>
                  ),
              )}
            </ul>
          )}
        </div>
      </footer>
    </div>
  );
}
