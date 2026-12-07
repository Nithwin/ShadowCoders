'use client';

import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { type ExamPerformance } from './dashboard-types';
import { ChartCard } from '@/components/ui/chart-card';

interface PerformanceByExamChartProps {
  data: ExamPerformance[];
}

/**
 * Horizontal-axis bar chart of the student's best-performing exams.
 *
 * @param props - Component props.
 * @param props.data - Aggregated scores for up to five exams.
 * @returns The performance-by-exam card.
 */
export function PerformanceByExamChart({ data }: PerformanceByExamChartProps) {
  return (
    <ChartCard title="Performance by Exam" icon={<BarChart3 className="h-5 w-5" />}>
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.2} />
            <XAxis
              dataKey="name"
              stroke="var(--muted-foreground)"
              fontSize={12}
              angle={-45}
              textAnchor="end"
              height={80}
            />
            <YAxis stroke="var(--muted-foreground)" fontSize={12} domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: '12px',
              }}
              labelStyle={{ color: 'var(--popover-foreground)', fontWeight: 'bold' }}
            />
            <Bar dataKey="score" fill="var(--primary)" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-[300px] flex flex-col items-center justify-center text-foreground/50">
          <BarChart3 className="w-16 h-16 mb-4 text-foreground/30" />
          <p className="text-lg font-medium">No data available yet</p>
          <p className="text-sm mt-1">Complete exams to see performance breakdown</p>
        </div>
      )}
    </ChartCard>
  );
}
