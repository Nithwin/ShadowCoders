'use client';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

type Props = {
  data: { name: string; count: number }[];
};

/**
 * Area chart of submissions over time.
 *
 * @param props - Component props.
 * @param props.data - Named submission counts.
 * @returns The chart, or an empty state when there is no data.
 */
export default function SubmissionsAreaChart({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="h-[300px] flex items-center justify-center text-foreground/50">
        <p>No submissions yet</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="colorSubmissions" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
            <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
        <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} />
        <YAxis stroke="var(--muted-foreground)" fontSize={12} />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
          }}
          labelStyle={{ color: 'var(--popover-foreground)' }}
        />
        <Area
          type="monotone"
          dataKey="count"
          stroke="var(--primary)"
          fillOpacity={1}
          fill="url(#colorSubmissions)"
          strokeWidth={2}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
