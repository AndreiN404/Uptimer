import { useQuery } from '@tanstack/react-query';

import { fetchAdminSettings } from '../api/client';

export function useAdminSettings() {
  const query = useQuery({ queryKey: ['admin-settings'], queryFn: fetchAdminSettings });
  const settings = query.data?.settings;

  return {
    query,
    settings,
    siteTitle: settings?.site_title?.trim() || 'Uptimer',
    timeZone: settings?.site_timezone || 'UTC',
  };
}
