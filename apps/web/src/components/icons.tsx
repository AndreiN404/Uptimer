import type { SVGProps } from 'react';

const ICON_PATHS = {
  'arrow-down': 'M12 5v14M5 12l7 7 7-7',
  'arrow-right': 'M5 12h14M12 19l7-7-7-7',
  'arrow-up': 'M19 12l-7-7-7 7M12 5v14',
  'arrow-up-right': 'M17 17V7H7M17 7L7 17',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-right': 'M9 18l6-6-6-6',
  'circle-check':
    'M9 12l2 2 4-4M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10z',
  'circle-help':
    'M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3M12 17h.01M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10z',
  'circle-x':
    'M15 9l-6 6M9 9l6 6M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10z',
  ellipsis:
    'M13 12a1 1 0 11-2 0 1 1 0 012 0zM20 12a1 1 0 11-2 0 1 1 0 012 0zM6 12a1 1 0 11-2 0 1 1 0 012 0z',
  'log-out': 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 7l5 5-5 5M21 12H9',
  menu: 'M4 6h16M4 12h16M4 18h16',
  monitor: 'M8 21h8M12 17v4M4 3h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z',
  moon: 'M12 3a6.364 6.364 0 009 9 9 9 0 11-9-9z',
  plus: 'M5 12h14M12 5v14',
  sun: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41M16 12a4 4 0 11-8 0 4 4 0 018 0z',
  'triangle-alert':
    'M12 9v4M12 17h.01M21.73 18l-8-14a2 2 0 00-3.48 0l-8 14A2 2 0 004 21h16a2 2 0 001.73-3z',
  wrench:
    'M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z',
  x: 'M18 6L6 18M6 6l12 12',
} as const;

export type IconName = keyof typeof ICON_PATHS;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 16, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

export function BrandMark() {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 22 22"
      className="shrink-0 text-brand"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="currentColor"
        d="M1.954 5.862C1.845 3.401 2.605.072 6.911.072c3.546 0 4.813 4.27 5.609 9.661.832-1.628 3.654-8.793 3.654-9.48h3.944c0 2.063-4.595 10.747-6.477 13.352.977 3.908 1.882 8.323-2.062 8.323-3.655 0-3.112-4.415-.76-8.214-.724-2.533-1.266-4.161-1.881-6.152-1.014-3.075-2.1-4.269-3.076-4.269-1.918 0-2.533 1.556-2.533 2.569H1.954Z"
      />
    </svg>
  );
}
