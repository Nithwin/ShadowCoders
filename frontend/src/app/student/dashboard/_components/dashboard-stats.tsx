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
    <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <div className="surface-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-3xl font-bold text-foreground">{stats.totalExams}</h3>
            <p className="mt-1 text-sm font-medium text-muted-foreground">Exams Completed</p>
          </div>
          <FileText className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>

      <div className="surface-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-3xl font-bold text-foreground">{stats.avgScore}%</h3>
            <p className="mt-1 text-sm font-medium text-muted-foreground">Average Score</p>
          </div>
          <Target className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>

      <div className="surface-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-3xl font-bold text-foreground">{stats.highestScore}%</h3>
            <p className="mt-1 text-sm font-medium text-muted-foreground">Highest Score</p>
          </div>
          <Award className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>

      <div className="surface-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-3xl font-bold text-foreground">{stats.totalAttempts}</h3>
            <p className="mt-1 text-sm font-medium text-muted-foreground">Total Attempts</p>
          </div>
          <Activity className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
