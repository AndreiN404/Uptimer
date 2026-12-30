import { ADMIN_PATH } from './adminPaths';

export const ADMIN_TABS = [
  'monitors',
  'incidents',
  'maintenance',
  'notifications',
  'settings',
] as const;

export type AdminTab = (typeof ADMIN_TABS)[number];

export function parseAdminTab(value: string | null): AdminTab {
  return ADMIN_TABS.find((tab) => tab === value) ?? 'monitors';
}

export function adminTabPath(tab: AdminTab): string {
  return tab === 'monitors' ? ADMIN_PATH : `${ADMIN_PATH}?tab=${tab}`;
}
