'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useTheme } from '@/providers/theme-context';

type Props = {
  data: { name: string; submissions: number }[];
};

const BAR_COLOR = '#2563eb';
const BAR_HOVER = '#1d4ed8';

/* custom tooltip */
function CustomTooltip({ active, payload, label, resolvedTheme }: any) {
  if (!active || !payload?.length) return null;
  const isDark = resolvedTheme === 'dark';
  return (
    <div
      className={`text-xs rounded-lg px-3.5 py-2.5 shadow-xl border ${isDark ? 'bg-[#0f172a] text-white border-slate-700/50' : 'bg-white text-slate-800 border-slate-200'}`}
    >
      <p className="font-semibold mb-1 text-[13px]">{label}</p>
      <p className="text-blue-300">
        {payload[0].value} submission{payload[0].value !== 1 ? 's' : ''}
      </p>
    </div>
  );
}

/**
 * Submission-count bar chart with theme-aware tooltip and grid colors.
 *
 * @param props - Component props.
 * @param props.data - Exam names and submission counts.
 * @returns The chart, or an empty state when there is no data.
 */
export default function SubmissionsBarChart({ data }: Props) {
  const { resolvedTheme } = useTheme();

  if (data.length === 0) {
    return (
      <div className="h-[280px] flex flex-col items-center justify-center text-gray-400 dark:text-slate-400">
        <BarChart3 className="w-10 h-10 text-gray-200 dark:text-slate-700 mb-3" />
        <p className="text-sm font-medium">No submissions yet</p>
      </div>
    );
  }

  const gridStroke = resolvedTheme === 'dark' ? '#334155' : '#e5e7eb';
  const axisColor = resolvedTheme === 'dark' ? '#94a3b8' : '#94a3b8';
  const cursorColor = resolvedTheme === 'dark' ? 'rgba(59,130,246,0.12)' : 'rgba(37,99,235,0.04)';

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} barCategoryGap="25%">
        <defs>
          <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BAR_COLOR} stopOpacity={0.95} />
            <stop offset="100%" stopColor={BAR_COLOR} stopOpacity={0.6} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
        <XAxis
          dataKey="name"
          stroke={axisColor}
          fontSize={11}
          fontWeight={500}
          tickLine={false}
          axisLine={false}
          angle={-30}
          textAnchor="end"
          height={60}
        />
        <YAxis
          stroke={axisColor}
          fontSize={11}
          fontWeight={500}
          tickLine={false}
          axisLine={false}
          allowDecimals={false}
        />
        <Tooltip
          content={<CustomTooltip resolvedTheme={resolvedTheme} />}
          cursor={{ fill: cursorColor, radius: 6 }}
        />
        <Bar dataKey="submissions" fill="url(#barFill)" radius={[6, 6, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}
