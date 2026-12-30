import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { MonitorAnalyticsDayPoint } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { formatDate } from '../utils/datetime';
import {
  CHART_ACTIVE_DOT,
  CHART_CURSOR,
  CHART_GRID,
  CHART_LINE,
  CHART_MARGIN,
  CHART_X_AXIS,
  CHART_Y_AXIS,
  ChartEmpty,
  ChartReadout,
} from './ChartFrame';

interface DailyUptimeChartProps {
  points: MonitorAnalyticsDayPoint[];
  timeZone: string;
  height?: number;
}

export function DailyUptimeChart({ points, timeZone, height = 220 }: DailyUptimeChartProps) {
  const { locale, t } = useI18n();

  const data = points.map((p) => ({
    day: p.day_start_at,
    uptime_pct: Number(p.uptime_pct.toFixed(3)),
    unknown_pct: p.total_sec === 0 ? 0 : Number(((p.unknown_sec / p.total_sec) * 100).toFixed(3)),
  }));

  if (data.length === 0) {
    return <ChartEmpty height={height}>{t('common.no_data')}</ChartEmpty>;
  }

  const lowest = Math.min(...data.map((point) => point.uptime_pct));
  const floor = lowest >= 95 ? 95 : Math.max(0, Math.floor(lowest / 10) * 10);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={CHART_MARGIN}>
        <CartesianGrid {...CHART_GRID} />
        <XAxis
          {...CHART_X_AXIS}
          dataKey="day"
          tickFormatter={(v: number) =>
            formatDate(v, timeZone, locale, { month: 'short', day: 'numeric' })
          }
        />
        <YAxis
          {...CHART_Y_AXIS}
          domain={[floor, 100]}
          allowDecimals
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          cursor={CHART_CURSOR}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
            if (!active || !point) return null;
            return (
              <ChartReadout
                rows={[
                  { name: t('admin_analytics.uptime'), value: `${point.uptime_pct}%` },
                  { name: t('uptime.unknown'), value: `${point.unknown_pct}%` },
                ]}
                label={formatDate(point.day, timeZone, locale)}
              />
            );
          }}
        />
        <Line
          type="linear"
          dataKey="uptime_pct"
          stroke={CHART_LINE}
          strokeWidth={2}
          dot={false}
          activeDot={CHART_ACTIVE_DOT}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
