const axisColor = '#626b7a';

export const chartGrid = '#e9e9ed';
export const chartTick = { fill: axisColor, fontSize: 11 };
export const chartCursor = { stroke: '#a1a1aa', strokeDasharray: '3 4' };
export const formatChartAxis = Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 }).format;

type TooltipEntry = {
  dataKey?: string | number;
  name?: string | number;
  value?: unknown;
  color?: string;
  fill?: string;
  payload?: { label?: string; note?: string };
};

export function AdminChartTooltip({ active, payload, label, suffix = '', digits = 0 }: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
  suffix?: string;
  digits?: number;
}) {
  const entries = payload?.filter(({ value }) => typeof value === 'number' && Number.isFinite(value));
  if (!active || !entries?.length) return null;

  const { label: title, note } = entries[0].payload ?? {};

  return (
    <div className="admin-chart-tooltip">
      <div className="admin-chart-tooltip-title">{title ?? label}</div>
      {entries.map(({ dataKey, name, value, color, fill }) => (
        <div className="admin-chart-tooltip-row" key={dataKey ?? name}>
          <span aria-hidden="true" className="admin-chart-swatch" style={{ backgroundColor: color ?? fill }} />
          <span>{name}</span>
          <strong>{Number(value).toLocaleString('zh-CN', { maximumFractionDigits: digits })}{suffix}</strong>
        </div>
      ))}
      {note && <div className="admin-chart-tooltip-note">{note}</div>}
    </div>
  );
}
