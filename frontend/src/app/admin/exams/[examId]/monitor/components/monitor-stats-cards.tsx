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
      <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 rounded-xl p-6 border border-blue-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-blue-500/20 rounded-lg">
            <Users className="w-6 h-6 text-blue-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{stats.totalStudents}</p>
        <p className="text-sm text-primary/60 font-medium">Total Students</p>
      </div>

      <div className="bg-gradient-to-br from-green-500/10 to-emerald-600/5 rounded-xl p-6 border border-green-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-green-500/20 rounded-lg">
            <Activity className="w-6 h-6 text-green-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{stats.activeStudents}</p>
        <p className="text-sm text-primary/60 font-medium">Active Students</p>
      </div>

      <div className="bg-gradient-to-br from-yellow-500/10 to-orange-600/5 rounded-xl p-6 border border-yellow-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-yellow-500/20 rounded-lg">
            <AlertCircle className="w-6 h-6 text-yellow-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{stats.idleStudents}</p>
        <p className="text-sm text-primary/60 font-medium">Idle Students</p>
      </div>

      <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 rounded-xl p-6 border border-purple-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-purple-500/20 rounded-lg">
            <TrendingUp className="w-6 h-6 text-purple-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{stats.averageProgress}%</p>
        <p className="text-sm text-primary/60 font-medium">Average Progress</p>
      </div>
    </div>
  );
}
