export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const withRest = (major: string, rest: number, unit: string) =>
    rest > 0 ? `${major} ${rest}${unit}` : major;

  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return withRest(`${m}m`, s % 60, 's');
  const h = Math.floor(m / 60);
  if (h < 48) return withRest(`${h}h`, m % 60, 'm');
  return withRest(`${Math.floor(h / 24)}d`, h % 24, 'h');
}
