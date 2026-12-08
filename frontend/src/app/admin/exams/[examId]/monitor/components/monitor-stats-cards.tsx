import type { ExamStats } from '@/hooks/use-exam-monitoring';

interface MonitorStatsCardsProps {
  /** Current exam statistics streamed from the monitoring socket. */
  stats: ExamStats;
}

type MonitorStatKey = 'totalStudents' | 'activeStudents' | 'idleStudents' | 'averageProgress';

const CARDS: Array<{ key: MonitorStatKey; label: string; accent?: boolean }> = [
  { key: 'totalStudents', label: 'Total students' },
  { key: 'activeStudents', label: 'Active students', accent: true },
  { key: 'idleStudents', label: 'Idle students' },
  { key: 'averageProgress', label: 'Average progress' },
];

/**
 * Summarizes the live monitoring feed as total, active, idle and average
 * progress cards.
 *
 * @param props - Component props.
 * @param props.stats - Current exam statistics streamed from the monitoring socket.
 * @returns The four-card statistics grid.
 */
export default function MonitorStatsCards({ stats }: MonitorStatsCardsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map((card) => {
        const value = stats[card.key];
        return (
          <div
            key={card.key}
            className="rounded-2xl border border-border bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]"
          >
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {card.label}
            </span>
            <span
              className={`mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight ${
                card.accent ? 'text-primary' : 'text-foreground'
              }`}
            >
              {value}
              {card.key === 'averageProgress' ? '%' : ''}
            </span>
          </div>
        );
      })}
    </div>
  );
}
