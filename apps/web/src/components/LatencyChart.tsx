import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LatencyPoint } from '../api/types';
import { useI18n } from '../app/I18nContext';
import { formatDateTime, formatTime } from '../utils/datetime';
import { suggestLatencyAxisCeiling } from '../utils/latencyScale';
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

interface LatencyChartProps {
  points: LatencyPoint[];
  timeZone: string;
  height?: number;
}

export function LatencyChart({ points, timeZone, height = 220 }: LatencyChartProps) {
  const { locale, t } = useI18n();

  const rawData = points
    .filter((p) => p.status === 'up' && p.latency_ms !== null)
    .map((p) => ({
      time: p.checked_at,
      latency: p.latency_ms as number,
    }));
  const axisCeiling = suggestLatencyAxisCeiling(rawData.map((point) => point.latency));
  const data = rawData.map((point) => ({
    ...point,
    latency_plot: axisCeiling !== null && point.latency > axisCeiling ? null : point.latency,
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
          dataKey="time"
          tickFormatter={(v: number) => formatTime(v, { timeZone, hour12: false, locale })}
        />
        <YAxis {...CHART_Y_AXIS} {...yAxisDomainProps} tickFormatter={(v) => `${v}ms`} />
        <Tooltip
          cursor={CHART_CURSOR}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
            if (!active || !point) return null;
            return (
              <ChartReadout
                rows={[{ value: `${point.latency}ms` }]}
                label={formatDateTime(point.time, timeZone, locale)}
              />
            );
          }}
        />
        <Line
          type="linear"
          dataKey="latency_plot"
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
