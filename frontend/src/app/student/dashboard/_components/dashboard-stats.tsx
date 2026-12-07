'use client';

import { Activity, Award, FileText, Target } from 'lucide-react';
import { type DashboardStats } from './dashboard-types';

interface DashboardStatsCardsProps {
  stats: DashboardStats;
}

/**
 * Headline cards for completed exams, average score, best score, and total
 * attempts.
 *
 * @param props - Component props.
 * @param props.stats - Aggregated attempt statistics.
 * @returns The four stat cards.
 */
export function DashboardStatsCards({ stats }: DashboardStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 rounded-xl p-6 border border-blue-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-blue-500/20 rounded-lg">
            <FileText className="w-6 h-6 text-blue-600" />
          </div>
        </div>
        <h3 className="text-3xl font-bold text-primary mb-1">{stats.totalExams}</h3>
        <p className="text-sm text-primary/60 font-medium">Exams Completed</p>
      </div>

      <div className="bg-gradient-to-br from-green-500/10 to-emerald-600/5 rounded-xl p-6 border border-green-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-green-500/20 rounded-lg">
            <Target className="w-6 h-6 text-green-600" />
          </div>
        </div>
        <h3 className="text-3xl font-bold text-primary mb-1">{stats.avgScore}%</h3>
        <p className="text-sm text-primary/60 font-medium">Average Score</p>
      </div>

      <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 rounded-xl p-6 border border-purple-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-purple-500/20 rounded-lg">
            <Award className="w-6 h-6 text-purple-600" />
          </div>
        </div>
        <h3 className="text-3xl font-bold text-primary mb-1">{stats.highestScore}%</h3>
        <p className="text-sm text-primary/60 font-medium">Highest Score</p>
      </div>

      <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 rounded-xl p-6 border border-orange-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2.5 bg-orange-500/20 rounded-lg">
            <Activity className="w-6 h-6 text-orange-600" />
          </div>
        </div>
        <h3 className="text-3xl font-bold text-primary mb-1">{stats.totalAttempts}</h3>
        <p className="text-sm text-primary/60 font-medium">Total Attempts</p>
      </div>
    </div>
  );
}
