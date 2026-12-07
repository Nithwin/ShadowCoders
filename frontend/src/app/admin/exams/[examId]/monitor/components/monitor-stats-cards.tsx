import { Users, Activity, AlertCircle, TrendingUp } from 'lucide-react';
import type { ExamStats } from '@/hooks/use-exam-monitoring';

interface MonitorStatsCardsProps {
  stats: ExamStats;
}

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
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <div className="surface-card rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <Users className="w-6 h-6 text-muted-foreground" />
        </div>
        <p className="text-3xl font-bold text-foreground mb-1">{stats.totalStudents}</p>
        <p className="text-sm text-foreground/60 font-medium">Total Students</p>
      </div>

      <div className="surface-card rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <Activity className="w-6 h-6 text-muted-foreground" />
        </div>
        <p className="text-3xl font-bold text-foreground mb-1">{stats.activeStudents}</p>
        <p className="text-sm text-foreground/60 font-medium">Active Students</p>
      </div>

      <div className="surface-card rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <AlertCircle className="w-6 h-6 text-muted-foreground" />
        </div>
        <p className="text-3xl font-bold text-foreground mb-1">{stats.idleStudents}</p>
        <p className="text-sm text-foreground/60 font-medium">Idle Students</p>
      </div>

      <div className="surface-card rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <TrendingUp className="w-6 h-6 text-muted-foreground" />
        </div>
        <p className="text-3xl font-bold text-foreground mb-1">{stats.averageProgress}%</p>
        <p className="text-sm text-foreground/60 font-medium">Average Progress</p>
      </div>
    </div>
  );
}
