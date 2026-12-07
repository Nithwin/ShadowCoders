'use client';

import { TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { type ScoreTrendPoint } from './dashboard-types';
import { ChartCard } from '@/components/ui/chart-card';

interface ScoreTrendChartProps {
  data: ScoreTrendPoint[];
}

/**
 * Area chart of score percentages ordered by submission time, with an empty
 * state until the student has completed an exam.
 *
 * @param props - Component props.
 * @param props.data - Chronologically ordered score points.
 * @returns The score-trend card.
 */
export function ScoreTrendChart({ data }: ScoreTrendChartProps) {
  return (
    <ChartCard title="Score Trend" icon={<TrendingUp className="h-5 w-5" />}>
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data}>
            <defs>
              <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.4} />
                <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.2} />
            <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={12} />
            <YAxis stroke="var(--muted-foreground)" fontSize={12} domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
              }}
              labelStyle={{ color: 'var(--popover-foreground)', fontWeight: 'bold' }}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke="var(--primary)"
              fillOpacity={1}
              fill="url(#colorScore)"
              strokeWidth={3}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex flex-col items-center justify-center text-foreground/50">
          <TrendingUp className="w-16 h-16 mb-4 text-foreground/30" />
          <p className="text-lg font-medium">No data available yet</p>
          <p className="text-sm mt-1">Complete exams to see your score trend</p>
        </div>
      )}
    </ChartCard>
  );
}
