'use client';

import { Flame, Target, TrendingUp, Trophy } from 'lucide-react';
import { type ProfileStats } from './profile-types';

interface ProfileStatsCardsProps {
  stats: ProfileStats | null;
}

/**
 * Four LeetCode-style stat cards summarizing the student's exam history.
 *
 * @param props - Component props.
 * @param props.stats - Aggregated stats, or `null` while they load.
 * @returns The stat card grid.
 */
export function ProfileStatsCards({ stats }: ProfileStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-secondary rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <Target className="w-5 h-5 text-info" />
        </div>
        <p className="text-2xl font-bold text-foreground">{stats?.totalExams || 0}</p>
        <p className="text-sm text-muted-foreground mt-1">Exams Completed</p>
      </div>

      <div className="bg-secondary rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <TrendingUp className="w-5 h-5 text-success" />
        </div>
        <p className="text-2xl font-bold text-foreground">{stats?.averageScore || 0}%</p>
        <p className="text-sm text-muted-foreground mt-1">Average Score</p>
      </div>

      <div className="bg-secondary rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <Flame className="w-5 h-5 text-warning" />
        </div>
        <p className="text-2xl font-bold text-foreground">{stats?.currentStreak || 0}</p>
        <p className="text-sm text-muted-foreground mt-1">Current Streak</p>
      </div>

      <div className="bg-secondary rounded-xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <Trophy className="w-5 h-5 text-primary" />
        </div>
        <p className="text-2xl font-bold text-foreground">{stats?.longestStreak || 0}</p>
        <p className="text-sm text-muted-foreground mt-1">Longest Streak</p>
      </div>
    </div>
  );
}
