'use client';

import { useId } from 'react';
import { Empty } from 'antd';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AdminChartTooltip, chartCursor, chartGrid, chartTick, formatChartAxis } from '../components/chart-style';

export interface DailyStat {
  date: string;
  pageViews: number;
  uniqueVisitors: number;
  sessions: number;
}

const series = [
  { key: 'pageViews', label: '页面浏览量', color: '#27272a' },
  { key: 'uniqueVisitors', label: '独立访客', color: '#5276b2' },
  { key: 'sessions', label: '会话数', color: '#25826d' },
] as const;

export function TrafficTrendChart({ data }: { data: DailyStat[] }) {
  const gradient = useId();
  if (!data?.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />;

  return (
    <div className="admin-chart" role="group" aria-label="访问趋势图">
      <ResponsiveContainer width="100%" height={248} minWidth={0}>
        <AreaChart data={data} margin={{ top: 12, right: 14, bottom: 0, left: 0 }} accessibilityLayer>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[0].color} stopOpacity={0.12} />
              <stop offset="100%" stopColor={series[0].color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={chartGrid} strokeDasharray="3 5" />
          <XAxis dataKey="date" tick={chartTick} axisLine={false} tickLine={false} tickMargin={10} minTickGap={22}
            interval="preserveStartEnd" tickFormatter={(date: string) => date.replace(/^\d{4}-/, '')} />
          <YAxis tick={chartTick} axisLine={false} tickLine={false} tickCount={5} width={44} allowDecimals={false}
            domain={[0, (max: number) => Math.max(max, 1)]} tickFormatter={formatChartAxis} />
          <Tooltip content={<AdminChartTooltip />} cursor={chartCursor} isAnimationActive={false} />
          {series.map(({ key, label, color }) => (
            <Area key={key} dataKey={key} name={label} type="monotone" stroke={color} strokeWidth={2}
              fill={key === 'pageViews' ? `url(#${gradient})` : 'none'} dot={data.length === 1 ? { r: 3, fill: color } : false}
              activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      <div className="admin-chart-legend">
        {series.map(({ key, label, color }) => (
          <span key={key}><i className="admin-chart-swatch" style={{ backgroundColor: color }} />{label}</span>
        ))}
      </div>
    </div>
  );
}
