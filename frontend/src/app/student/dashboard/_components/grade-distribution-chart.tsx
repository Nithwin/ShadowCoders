'use client';

import { PieChart } from 'lucide-react';
import { Cell, Pie, PieChart as RechartsPieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { type GradeDistribution } from './dashboard-types';
import { ChartCard } from '@/components/ui/chart-card';

const COLORS = [
  'var(--primary)',
  'var(--accent-brand)',
  'var(--info)',
  'var(--warning)',
  'var(--destructive)',
  'var(--chart-neutral)',
];

interface GradeDistributionChartProps {
  data: GradeDistribution[];
}

/**
 * Donut chart and legend showing how many submitted attempts fall into each
 * grade band.
 *
 * @param props - Component props.
 * @param props.data - Grade bands and their attempt counts.
 * @returns The grade-distribution card.
 */
export function GradeDistributionChart({ data }: GradeDistributionChartProps) {
  return (
    <ChartCard title="Grade Distribution" icon={<PieChart className="h-5 w-5" />}>
      {data.some((d) => d.value > 0) ? (
        <div className="flex flex-col items-center">
          <ResponsiveContainer width="100%" height={250}>
            <RechartsPieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => (value > 0 ? `${name} (${value})` : '')}
                outerRadius={90}
                fill="#8884d8"
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value) => [Number(value ?? 0), 'Count']}
                labelFormatter={(label, payload) => {
                  const entry = payload?.[0]?.payload;
                  return entry?.fullName || label;
                }}
                contentStyle={{
                  backgroundColor: 'var(--popover)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                }}
                labelStyle={{ color: 'var(--popover-foreground)', fontWeight: 'bold' }}
              />
            </RechartsPieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-4 mt-6 text-sm">
            {data
              .filter((d) => d.value > 0)
              .map((entry, index) => (
                <div
                  key={entry.name}
                  className="flex items-center gap-2 px-3 py-1.5 bg-primary/5 rounded-lg border border-border"
                >
                  <div
                    className="w-4 h-4 rounded shadow-sm"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-foreground font-semibold">
                    {entry.fullName}: <span className="font-bold">{entry.value}</span>
                  </span>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="h-[300px] flex flex-col items-center justify-center text-foreground/50">
          <PieChart className="w-16 h-16 mb-4 text-foreground/30" />
          <p className="text-lg font-medium">No data available yet</p>
          <p className="text-sm mt-1">Complete exams to see grade distribution</p>
        </div>
      )}
    </ChartCard>
  );
}
