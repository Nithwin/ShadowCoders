'use client';

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

type Props = {
  data: { name: string; value: number }[];
};

/**
 * Vertical bar chart for performance values.
 *
 * @param props - Component props.
 * @param props.data - Named values to plot.
 * @returns The chart, or an empty state when all values are zero.
 */
export default function PerformanceBarChart({ data }: Props) {
  if (!data.some((d) => d.value > 0)) {
    return (
      <div className="h-[300px] flex items-center justify-center text-foreground/50">
        <p>No performance data yet</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
        <XAxis type="number" stroke="var(--muted-foreground)" fontSize={12} />
        <YAxis
          dataKey="name"
          type="category"
          stroke="var(--muted-foreground)"
          fontSize={12}
          width={120}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
          }}
          labelStyle={{ color: 'var(--popover-foreground)' }}
        />
        <Bar dataKey="value" fill="var(--primary)" radius={[0, 8, 8, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
