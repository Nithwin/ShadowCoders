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
    <div className="bg-secondary rounded-2xl p-6 border-2 border-primary/10 shadow-xl">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-primary/10">
        <div className="p-2 bg-blue-500/20 rounded-lg">
          <TrendingUp className="w-6 h-6 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-primary">Score Trend</h2>
      </div>
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data}>
            <defs>
              <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" opacity={0.2} />
            <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
            <YAxis stroke="#9ca3af" fontSize={12} domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1f2937',
                border: '1px solid #374151',
                borderRadius: '12px',
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
              }}
              labelStyle={{ color: '#f3f4f6', fontWeight: 'bold' }}
            />
            <Area
              type="monotone"
              dataKey="score"
              stroke="#3b82f6"
              fillOpacity={1}
              fill="url(#colorScore)"
              strokeWidth={3}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex flex-col items-center justify-center text-primary/50">
          <TrendingUp className="w-16 h-16 mb-4 text-primary/30" />
          <p className="text-lg font-medium">No data available yet</p>
          <p className="text-sm mt-1">Complete exams to see your score trend</p>
        </div>
      )}
    </div>
  );
}
