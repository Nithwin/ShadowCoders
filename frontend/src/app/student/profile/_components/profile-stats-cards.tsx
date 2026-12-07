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
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2 bg-blue-50 rounded-lg">
            <Target className="w-5 h-5 text-blue-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{stats?.totalExams || 0}</p>
        <p className="text-sm text-gray-500 mt-1">Exams Completed</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2 bg-green-50 rounded-lg">
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{stats?.averageScore || 0}%</p>
        <p className="text-sm text-gray-500 mt-1">Average Score</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2 bg-orange-50 rounded-lg">
            <Flame className="w-5 h-5 text-orange-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{stats?.currentStreak || 0}</p>
        <p className="text-sm text-gray-500 mt-1">Current Streak</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
          <div className="p-2 bg-purple-50 rounded-lg">
            <Trophy className="w-5 h-5 text-purple-600" />
          </div>
        </div>
        <p className="text-2xl font-bold text-gray-900">{stats?.longestStreak || 0}</p>
        <p className="text-sm text-gray-500 mt-1">Longest Streak</p>
      </div>
    </div>
  );
}
