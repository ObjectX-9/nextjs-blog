'use client';

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, PolarAngleAxis, PolarGrid,
  PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { DeferredChart } from '../components/DeferredChart';
import { AdminChartTooltip, chartCursor, chartGrid, chartTick, formatChartAxis } from '../components/chart-style';

const toneColor = '#52525b';
const intensityTicks = [0, 32, 64, 96, 128, 160, 192, 224, 255];
const channels = [
  { key: 'red', label: '红色通道', color: '#be455d' },
  { key: 'green', label: '绿色通道', color: '#28806a' },
  { key: 'blue', label: '蓝色通道', color: '#476fba' },
] as const;

export function HistogramChart({ histogram }: { histogram: number[] }) {
  const data = histogram.map((count, intensity) => ({ intensity, label: `亮度值 ${intensity}`, count }));

  return (
    <DeferredChart height={248}>
      <div className="admin-chart" role="group" aria-label="图像亮度分布">
        <ResponsiveContainer width="100%" height={248} minWidth={0}>
          <BarChart data={data} barGap={0} barCategoryGap={0} margin={{ top: 10, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={chartGrid} strokeDasharray="3 5" />
            <XAxis dataKey="intensity" ticks={intensityTicks} interval="preserveStartEnd" tick={chartTick} tickLine={false} axisLine={false} />
            <YAxis width={44} tickFormatter={formatChartAxis} tick={chartTick} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={<AdminChartTooltip />} cursor={{ fill: '#efeff2' }} isAnimationActive={false} />
            <Bar name="像素数量" dataKey="count" fill={toneColor} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </DeferredChart>
  );
}

type RGBHistograms = Record<(typeof channels)[number]['key'], number[]>;

export function RGBHistogramChart({ rgbHistograms }: { rgbHistograms: RGBHistograms }) {
  const data = rgbHistograms.red.map((red, intensity) => ({
    intensity, label: `色彩值 ${intensity}`, red, green: rgbHistograms.green[intensity], blue: rgbHistograms.blue[intensity],
  }));

  return (
    <DeferredChart height={268}>
      <div className="admin-chart" role="group" aria-label="RGB 三通道色彩分布">
        <ResponsiveContainer width="100%" height={248} minWidth={0}>
          <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={chartGrid} strokeDasharray="3 5" />
            <XAxis dataKey="intensity" ticks={intensityTicks} interval="preserveStartEnd" tick={chartTick} tickLine={false} axisLine={false} />
            <YAxis width={44} tickFormatter={formatChartAxis} tick={chartTick} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip content={<AdminChartTooltip />} cursor={chartCursor} isAnimationActive={false} />
            {channels.map(({ key, label, color }) => (
              <Area key={key} dataKey={key} name={label} stroke={color} strokeWidth={1.5} fill={color} fillOpacity={0.12} isAnimationActive={false} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
        <div className="admin-chart-legend">
          {channels.map(({ key, label, color }) => (
            <span key={key}><i className="admin-chart-swatch" style={{ backgroundColor: color }} />{label}</span>
          ))}
        </div>
      </div>
    </DeferredChart>
  );
}

export function ToneMatchRadarChart({ matches, toneType }: { matches: Record<string, number>; toneType: string }) {
  const data = Object.entries(matches).map(([label, value]) => ({
    label,
    tickLabel: label === toneType ? `★ ${label}` : label,
    value,
  }));

  return (
    <DeferredChart height={280}>
      <div className="admin-chart" role="group" aria-label="十大影调匹配度">
        <ResponsiveContainer width="100%" height={280} minWidth={0}>
          <RadarChart data={data} outerRadius="64%" accessibilityLayer>
            <PolarGrid stroke={chartGrid} />
            <PolarAngleAxis dataKey="tickLabel" tick={chartTick} tickLine={false} />
            <PolarRadiusAxis domain={[0, 100]} ticks={[20, 40, 60, 80, 100]} tick={chartTick} axisLine={false} />
            <Tooltip content={<AdminChartTooltip suffix="%" digits={1} />} isAnimationActive={false} />
            <Radar name="匹配度" dataKey="value" stroke={toneColor} strokeWidth={2} fill={toneColor} fillOpacity={0.14}
              dot={{ r: 3, fill: toneColor, strokeWidth: 0 }} isAnimationActive={false} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </DeferredChart>
  );
}

const zoneColors = ['#18181b', '#27272a', '#3f3f46', '#52525b', '#62626d', '#71717a', '#8a8a93', '#a1a1aa', '#b5b5be', '#d4d4d8'];

export function TenZoneChart({ histogram }: { histogram: number[] }) {
  const counts = zoneColors.map((_, index) =>
    histogram.slice(Math.floor(index * 25.5), Math.floor((index + 1) * 25.5)).reduce((sum, count) => sum + count, 0),
  );
  const total = counts.reduce((sum, count) => sum + count, 0);
  const data = counts.map((count, index) => ({
    zone: index + 1,
    label: `区域${index + 1}`,
    value: total ? count / total * 100 : 0,
    note: index < 3 ? '低调区' : index < 7 ? '中调区' : '高调区',
  }));

  return (
    <DeferredChart height={248}>
      <div className="admin-chart" role="group" aria-label="摄影十区域像素分布">
        <ResponsiveContainer width="100%" height={248} minWidth={0}>
          <BarChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={chartGrid} strokeDasharray="3 5" />
            <XAxis dataKey="zone" tickFormatter={(zone: number) => `区${zone}`} tick={chartTick} tickLine={false} axisLine={false} />
            <YAxis width={44} tickFormatter={(value: number) => `${value}%`} tick={chartTick} tickLine={false} axisLine={false} />
            <Tooltip content={<AdminChartTooltip suffix="%" digits={1} />} cursor={{ fill: '#efeff2' }} isAnimationActive={false} />
            <Bar name="像素分布" dataKey="value" fill={toneColor} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {data.map(({ zone }, index) => <Cell key={zone} fill={zoneColors[index]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </DeferredChart>
  );
}
