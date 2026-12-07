'use client';

import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { type ExamPerformance } from './dashboard-types';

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
    <div className="surface-card rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border">
        <BarChart3 className="h-6 w-6 text-muted-foreground" />
        <h2 className="text-2xl font-bold text-foreground">Performance by Exam</h2>
      </div>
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
                boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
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
    </div>
  );
}
