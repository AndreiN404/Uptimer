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
import { suggestLatencyAxisCeiling } from '../utils/latencyScale';
import { formatLatency } from '../utils/uptime';
import {
  CHART_ACTIVE_DOT,
  CHART_CURSOR,
  CHART_GRID,
  CHART_LINE,
  CHART_LINE_SECONDARY,
  CHART_MARGIN,
  CHART_X_AXIS,
  CHART_Y_AXIS,
  ChartEmpty,
  ChartReadout,
} from './ChartFrame';

interface DailyLatencyChartProps {
  points: MonitorAnalyticsDayPoint[];
  timeZone: string;
  height?: number;
}

export function DailyLatencyChart({ points, timeZone, height = 220 }: DailyLatencyChartProps) {
  const { locale, t } = useI18n();

  const rawData = points
    .filter(
      (p): p is MonitorAnalyticsDayPoint & { p95_latency_ms: number } =>
        typeof p.p95_latency_ms === 'number',
    )
    .map((p) => ({
      day: p.day_start_at,
      p95_latency_ms: p.p95_latency_ms,
      p50_latency_ms: p.p50_latency_ms,
    }));
  const axisCeiling = suggestLatencyAxisCeiling(
    rawData
      .flatMap((point) => [point.p95_latency_ms, point.p50_latency_ms])
      .filter((value): value is number => typeof value === 'number'),
  );
  const data = rawData.map((point) => ({
    ...point,
    p95_latency_plot:
      axisCeiling !== null && point.p95_latency_ms > axisCeiling ? null : point.p95_latency_ms,
    p50_latency_plot:
      axisCeiling !== null &&
      typeof point.p50_latency_ms === 'number' &&
      point.p50_latency_ms > axisCeiling
        ? null
        : point.p50_latency_ms,
  }));
  const yAxisDomainProps =
    axisCeiling === null
      ? {}
      : { domain: [0, axisCeiling] as [number, number], allowDataOverflow: true };

  if (rawData.length === 0) {
    return <ChartEmpty height={height}>{t('common.no_latency_data')}</ChartEmpty>;
  }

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
        <YAxis {...CHART_Y_AXIS} {...yAxisDomainProps} tickFormatter={(v) => `${v}ms`} />
        <Tooltip
          cursor={CHART_CURSOR}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
            if (!active || !point) return null;
            return (
              <ChartReadout
                rows={[
                  { name: 'P95', value: formatLatency(point.p95_latency_ms) },
                  { name: 'P50', value: formatLatency(point.p50_latency_ms) },
                ]}
                label={formatDate(point.day, timeZone, locale)}
              />
            );
          }}
        />
        <Line
          type="linear"
          dataKey="p50_latency_plot"
          stroke={CHART_LINE_SECONDARY}
          strokeWidth={1.5}
          dot={false}
          activeDot={false}
          connectNulls
          isAnimationActive={false}
        />
        <Line
          type="linear"
          dataKey="p95_latency_plot"
          stroke={CHART_LINE}
          strokeWidth={2}
          dot={false}
          activeDot={CHART_ACTIVE_DOT}
          connectNulls
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
