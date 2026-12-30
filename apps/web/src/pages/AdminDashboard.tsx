import type { ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';

import { parseAdminTab, type AdminTab } from '../app/adminTabs';
import { useI18n } from '../app/I18nContext';
import { AdminLayout } from '../components/AdminLayout';
import { IncidentsSection } from './admin/IncidentsSection';
import { MaintenanceSection } from './admin/MaintenanceSection';
import { MonitorsSection } from './admin/MonitorsSection';
import { NotificationsSection } from './admin/NotificationsSection';
import { SettingsSection } from './admin/SettingsSection';

const SECTIONS: Record<AdminTab, ComponentType> = {
  monitors: MonitorsSection,
  incidents: IncidentsSection,
  maintenance: MaintenanceSection,
  notifications: NotificationsSection,
  settings: SettingsSection,
};

export function AdminDashboard() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const tab = parseAdminTab(searchParams.get('tab'));
  const Section = SECTIONS[tab];

  return (
    <AdminLayout page={tab} documentTitle={t(`admin_dashboard.tab.${tab}`)}>
      <Section />
    </AdminLayout>
  );
}
