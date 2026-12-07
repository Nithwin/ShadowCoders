'use client';

import { Calendar, CheckCircle2, Play } from 'lucide-react';

interface ExamStatsCardsProps {
  upcoming: number;
  live: number;
  completed: number;
}

/**
 * Summary counts for the exams currently visible in the list.
 *
 * @param props - Component props.
 * @param props.upcoming - Number of upcoming exams.
 * @param props.live - Number of live exams.
 * @param props.completed - Number of completed exams.
 * @returns The three stat cards.
 */
export function ExamStatsCards({ upcoming, live, completed }: ExamStatsCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 rounded-xl p-5 border border-blue-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-blue-500/20 rounded-lg">
            <Calendar className="w-5 h-5 text-blue-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{upcoming}</p>
        <p className="text-sm text-primary/60 font-medium">Upcoming Exams</p>
      </div>
      <div className="bg-gradient-to-br from-green-500/10 to-emerald-600/5 rounded-xl p-5 border border-green-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-green-500/20 rounded-lg">
            <Play className="w-5 h-5 text-green-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{live}</p>
        <p className="text-sm text-primary/60 font-medium">Live Exams</p>
      </div>
      <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 rounded-xl p-5 border border-purple-500/20 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-[1.02]">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-purple-500/20 rounded-lg">
            <CheckCircle2 className="w-5 h-5 text-purple-600" />
          </div>
        </div>
        <p className="text-3xl font-bold text-primary mb-1">{completed}</p>
        <p className="text-sm text-primary/60 font-medium">Completed Exams</p>
      </div>
    </div>
  );
}
