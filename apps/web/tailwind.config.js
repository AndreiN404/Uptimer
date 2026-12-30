const v = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // Token values live in src/styles.css and switch with the .dark class.
      backgroundColor: {
        page: v('bg-page'),
        panel: v('bg-panel'),
        subtle: v('bg-subtle'),
        hover: v('bg-hover'),
        pressed: v('bg-pressed'),
        brand: v('bg-brand'),
        'brand-hover': v('bg-brand-hover'),
        'brand-subtle': v('bg-brand-subtle'),
        info: v('bg-info'),
        warning: v('bg-warning'),
        success: v('bg-success'),
        danger: v('bg-danger'),
        'status-up': v('status-up'),
        'status-degraded': v('status-degraded'),
        'status-down': v('status-down'),
        'status-maintenance': v('status-maintenance'),
        'status-none': v('status-none'),
      },
      textColor: {
        primary: v('text-primary'),
        secondary: v('text-secondary'),
        muted: v('text-muted'),
        accent: v('text-accent'),
        'on-brand': v('text-on-brand'),
        brand: v('bg-brand'),
        info: v('text-info'),
        warning: v('text-warning'),
        success: v('text-success'),
        danger: v('text-danger'),
      },
      borderColor: {
        DEFAULT: v('border-subtle'),
        subtle: v('border-subtle'),
        control: v('border-default'),
        strong: v('border-strong'),
        brand: v('border-brand'),
        'brand-subtle': v('border-brand-subtle'),
        info: v('border-info'),
        warning: v('border-warning'),
        success: v('border-success'),
        danger: v('border-danger'),
        'danger-strong': v('text-danger'),
      },
      divideColor: {
        DEFAULT: v('border-subtle'),
      },
      fontFamily: {
        display: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        sans: [
          'Geist',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        raised: v('shadow-raised'),
        overlay: v('shadow-overlay'),
      },
      maxWidth: {
        content: '1120px',
      },
      borderRadius: {
        control: '6px',
        surface: '12px',
      },
      animation: {
        'fade-in': 'fadeIn 0.15s ease-out',
        'slide-up': 'slideUp 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};
