import {
  forwardRef,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import type { CheckStatus, MonitorStatus } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { useTheme } from '../app/ThemeContext';
import { statusLabel } from '../i18n/labels';
import { Icon, type IconName } from './icons';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export const INPUT_CLASS = 'ui-input';
export const SELECT_CLASS = 'ui-select';
export const TEXTAREA_CLASS = 'ui-textarea';
export const CHECKBOX_CLASS = 'ui-checkbox';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const tagTones: Record<Tone, string> = {
  neutral: 'border-control text-muted',
  info: 'border-info bg-info text-info',
  success: 'border-success bg-success text-success',
  warning: 'border-warning bg-warning text-warning',
  danger: 'border-danger bg-danger text-danger',
};

export function Tag({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'type-caption inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border px-2',
        tagTones[tone],
      )}
    >
      {children}
    </span>
  );
}

const statusStyles: Record<MonitorStatus, { dot: string; text: string }> = {
  up: { dot: 'bg-status-up', text: 'text-muted' },
  down: { dot: 'bg-status-down', text: 'text-danger' },
  maintenance: { dot: 'bg-status-maintenance', text: 'text-info' },
  paused: { dot: 'bg-status-degraded', text: 'text-warning' },
  unknown: { dot: 'bg-status-none', text: 'text-muted' },
};

export function StatusLabel({ status }: { status: MonitorStatus | CheckStatus }) {
  const { t } = useI18n();
  const style = statusStyles[status];
  return (
    <span className={cn('type-small inline-flex items-center gap-2 whitespace-nowrap', style.text)}>
      <span className={cn('h-2 w-2 shrink-0 rounded-full', style.dot)} aria-hidden="true" />
      {statusLabel(status, t)}
    </span>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-control border', className)}>{children}</div>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <Panel className="px-6 py-10 text-center">
      <p className="type-ui text-muted">{children}</p>
    </Panel>
  );
}

const noticeTones: Record<Tone, { box: string; icon: string; name: IconName }> = {
  neutral: { box: 'bg-panel', icon: 'text-muted', name: 'circle-help' },
  info: { box: 'border-info bg-info', icon: 'text-info', name: 'circle-help' },
  success: { box: 'border-success bg-success', icon: 'text-success', name: 'circle-check' },
  warning: { box: 'border-warning bg-warning', icon: 'text-warning', name: 'triangle-alert' },
  danger: { box: 'border-danger bg-danger', icon: 'text-danger', name: 'triangle-alert' },
};

export function Notice({
  tone = 'neutral',
  title,
  children,
}: {
  tone?: Tone;
  title: ReactNode;
  children?: ReactNode;
}) {
  const style = noticeTones[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-control border p-4', style.box)}
    >
      <Icon name={style.name} size={20} className={cn('shrink-0', style.icon)} />
      <div className="min-w-0 break-words">
        <p className="type-ui-strong text-primary">{title}</p>
        {children && <div className="type-ui-relaxed mt-1 text-secondary">{children}</div>}
      </div>
    </div>
  );
}

export function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Panel className="p-4 sm:p-5">
      <div className="type-small text-muted">{label}</div>
      <div className="type-h2 mt-2 text-primary">{value}</div>
    </Panel>
  );
}

const buttonVariants = {
  primary: 'border-transparent bg-brand text-on-brand hover:bg-brand-hover',
  secondary: 'border-control bg-page text-primary hover:bg-hover',
  ghost: 'border-transparent text-primary hover:bg-hover',
  danger: 'border-danger bg-danger text-danger hover:border-danger-strong',
};

type ButtonVariant = keyof typeof buttonVariants;

export function buttonClass(variant: ButtonVariant = 'primary', className?: string): string {
  return cn(
    'type-ui-strong inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-control border px-3.5 py-[7px]',
    'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
    buttonVariants[variant],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({
  variant = 'primary',
  type = 'button',
  className = '',
  ...rest
}: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...rest} />;
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  label: string;
  variant?: 'outlined' | 'ghost';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = 'outlined', className = '', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border',
        'text-secondary transition-colors duration-150 hover:bg-hover hover:text-primary',
        'disabled:cursor-not-allowed disabled:opacity-40',
        variant === 'outlined' ? 'border-subtle bg-subtle' : 'border-transparent',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
});

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  const cycleTheme = () => {
    if (theme === 'system') setTheme('light');
    else if (theme === 'light') setTheme('dark');
    else setTheme('system');
  };

  const icon: IconName = theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'monitor';
  return (
    <IconButton
      icon={icon}
      label={t('theme.title', { value: t(`theme.${theme}`) })}
      onClick={cycleTheme}
    />
  );
}

interface FieldControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

export function Field({
  label,
  help,
  error,
  className,
  children,
}: {
  label: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || help;

  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="type-ui-strong mb-2 block text-primary">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': note ? noteId : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {note && (
        <p
          id={noteId}
          className={cn('type-small mt-2', error ? 'text-danger' : 'text-muted')}
          role={error ? 'alert' : undefined}
        >
          {note}
        </p>
      )}
    </div>
  );
}

export function CheckboxField({
  label,
  help,
  checked,
  onChange,
}: {
  label: ReactNode;
  help?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={help ? `${id}-help` : undefined}
        className={cn(CHECKBOX_CLASS, 'mt-0.5')}
      />
      <div>
        <label htmlFor={id} className="type-ui-strong text-primary">
          {label}
        </label>
        {help && (
          <p id={`${id}-help`} className="type-small mt-1 text-muted">
            {help}
          </p>
        )}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex shrink-0 gap-1 rounded-control border bg-panel p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'type-ui rounded px-3 py-1 transition-colors',
            option.value === value
              ? 'bg-pressed font-medium text-primary'
              : 'text-muted hover:text-primary',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const dialogWidths = { sm: 'sm:max-w-[560px]', md: 'sm:max-w-[640px]', lg: 'sm:max-w-[752px]' };

export function Dialog({
  title,
  eyebrow,
  meta,
  size = 'md',
  dismissOnBackdrop = false,
  onClose,
  children,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  meta?: ReactNode;
  size?: keyof typeof dialogWidths;
  dismissOnBackdrop?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      dialog.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="ui-dialog"
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open) onClose();
      }}
      onClick={(e) => {
        if (dismissOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cn('ui-dialog-panel animate-slide-up', dialogWidths[size])}>
        <div className="flex items-start justify-between gap-4 px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            {eyebrow && <p className="type-small mb-1 text-muted">{eyebrow}</p>}
            <h2 id={titleId} className="type-h2 break-words text-primary">
              {title}
            </h2>
            {meta && <div className="type-small mt-2 text-muted">{meta}</div>}
          </div>
          <IconButton icon="x" label={t('common.close')} onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

export function DialogBody({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2 sm:px-6', className)}>
      {children}
    </div>
  );
}

export function DialogActions({ children }: { children: ReactNode }) {
  return (
    <div className="safe-area-bottom shrink-0 border-t bg-panel">
      <div className="grid grid-flow-col gap-2 px-4 py-4 [grid-auto-columns:minmax(0,1fr)] sm:flex sm:justify-end sm:px-6">
        {children}
      </div>
    </div>
  );
}

export interface MenuItem {
  label: string;
  onSelect: () => void;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

export function MenuButton({ label, items }: { label: string; items: MenuItem[] }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null);
  const open = position !== null;

  const close = (restoreFocus: boolean) => {
    setPosition(null);
    if (restoreFocus) buttonRef.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const button = buttonRef.current;
    if (!menu || !button) return;
    if (menu.getBoundingClientRect().bottom > window.innerHeight - 8) {
      menu.style.top = `${button.getBoundingClientRect().top - menu.offsetHeight - 4}px`;
    }
    menu.querySelector<HTMLButtonElement>('[role=menuitem]:not(:disabled)')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const dismiss = () => setPosition(null);
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) dismiss();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [open]);

  const toggle = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (open || !rect) {
      setPosition(null);
      return;
    }
    setPosition({
      top: rect.bottom + 4,
      right: document.documentElement.clientWidth - rect.right,
    });
  };

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
      return;
    }
    if (e.key === 'Tab') {
      close(true);
      return;
    }

    const entries = [
      ...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitem]:not(:disabled)'),
    ];
    const current = entries.indexOf(document.activeElement as HTMLButtonElement);
    const next = {
      ArrowDown: (current + 1) % entries.length,
      ArrowUp: (current - 1 + entries.length) % entries.length,
      Home: 0,
      End: entries.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    entries[next]?.focus();
  };

  return (
    <>
      <IconButton
        ref={buttonRef}
        icon="ellipsis"
        variant="ghost"
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      />
      {position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            onKeyDown={onMenuKeyDown}
            style={position}
            className="fixed z-40 min-w-40 animate-fade-in rounded-control border bg-page p-1 shadow-overlay"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                disabled={item.disabled}
                onClick={() => {
                  close(true);
                  item.onSelect();
                }}
                className={cn(
                  'type-ui flex w-full items-center rounded px-3 py-2 text-left hover:bg-hover disabled:opacity-50',
                  item.tone === 'danger' ? 'text-danger' : 'text-primary',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
