'use client';

import { Empty } from 'antd';
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DeferredChart } from './DeferredChart';
import { AdminChartTooltip, chartTick } from './chart-style';

export interface PercentageRow {
  label: string;
  value: number;
  color?: string;
  note?: string;
}

export function PercentageChart({ rows, label, color = '#52525b' }: {
  rows: PercentageRow[];
  label: string;
  color?: string;
}) {
  if (!rows.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />;

  const data = rows.map((row, index) => ({ ...row, index }));
  const height = rows.length * 32;
  const labelWidth = Math.min(108, Math.max(48, ...rows.map(row => row.label.length * 9 + 8)));

  return (
    <DeferredChart height={height}>
      <div className="admin-chart" role="group" aria-label={label}>
        <ResponsiveContainer width="100%" height={height} minWidth={0}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 42, bottom: 0, left: 0 }} accessibilityLayer>
            <XAxis type="number" domain={[0, 100]} hide />
            <YAxis
              type="category" dataKey="index" width={labelWidth} tick={chartTick} tickLine={false} axisLine={false}
              tickFormatter={(index: number) => {
                const name = data[index]?.label ?? '';
                return name.length > 9 ? `${name.slice(0, 8)}…` : name;
              }}
            />
            <Tooltip content={<AdminChartTooltip suffix="%" digits={2} />} cursor={false} isAnimationActive={false} />
            <Bar dataKey="value" name="占比" fill={color} background={{ fill: '#efeff2', radius: 4 }} radius={4} barSize={8} isAnimationActive={false}>
              {data.map((row) => <Cell key={row.index} fill={row.color ?? color} />)}
              <LabelList dataKey="value" position="right" offset={6} fill={chartTick.fill} fontSize={11} formatter={(value) => `${value}%`} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </DeferredChart>
  );
}
