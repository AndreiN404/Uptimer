import type { CheckStatus, IncidentImpact, IncidentStatus, MonitorStatus } from '../api/types';
import type { Tone } from '../components/ui';
import type { MessageKey } from './messages';

type TFunction = (key: MessageKey, values?: Record<string, string | number>) => string;

export function statusLabel(status: MonitorStatus | CheckStatus, t: TFunction): string {
  return t(`status.${status}` as MessageKey);
}

export function incidentStatusLabel(status: IncidentStatus, t: TFunction): string {
  return t(`incident_status.${status}` as MessageKey);
}

export function incidentImpactLabel(impact: IncidentImpact, t: TFunction): string {
  return t(`incident_impact.${impact}` as MessageKey);
}

export function incidentImpactTone(impact: IncidentImpact): Tone {
  if (impact === 'critical' || impact === 'major') return 'danger';
  return impact === 'minor' ? 'warning' : 'neutral';
}

export function incidentStatusTone(status: IncidentStatus): Tone {
  if (status === 'resolved') return 'success';
  return status === 'monitoring' ? 'info' : 'warning';
}

export function monitorNamesLabel(
  ids: number[],
  names: ReadonlyMap<number, string>,
  locale: string,
): string {
  const labels = ids.map((id) => names.get(id) ?? `#${id}`);
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format(labels);
}
