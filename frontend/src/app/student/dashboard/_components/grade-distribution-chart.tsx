'use client';

import { PieChart } from 'lucide-react';
import { Cell, Pie, PieChart as RechartsPieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { type GradeDistribution } from './dashboard-types';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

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
    <div className="bg-secondary rounded-2xl p-6 border-2 border-primary/10 shadow-xl">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-primary/10">
        <div className="p-2 bg-purple-500/20 rounded-lg">
          <PieChart className="w-6 h-6 text-purple-600" />
        </div>
        <h2 className="text-2xl font-bold text-primary">Grade Distribution</h2>
      </div>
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
                  backgroundColor: '#1f2937',
                  border: '1px solid #374151',
                  borderRadius: '12px',
                  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                }}
                labelStyle={{ color: '#f3f4f6', fontWeight: 'bold' }}
              />
            </RechartsPieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap justify-center gap-4 mt-6 text-sm">
            {data
              .filter((d) => d.value > 0)
              .map((entry, index) => (
                <div
                  key={entry.name}
                  className="flex items-center gap-2 px-3 py-1.5 bg-primary/5 rounded-lg border border-primary/10"
                >
                  <div
                    className="w-4 h-4 rounded shadow-sm"
                    style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  />
                  <span className="text-primary font-semibold">
                    {entry.fullName}: <span className="font-bold">{entry.value}</span>
                  </span>
                </div>
              ))}
          </div>
        </div>
      ) : (
        <div className="h-[300px] flex flex-col items-center justify-center text-primary/50">
          <PieChart className="w-16 h-16 mb-4 text-primary/30" />
          <p className="text-lg font-medium">No data available yet</p>
          <p className="text-sm mt-1">Complete exams to see grade distribution</p>
        </div>
      )}
    </div>
  );
}
