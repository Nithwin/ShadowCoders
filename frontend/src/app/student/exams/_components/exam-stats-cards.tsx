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
    <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className="surface-card p-5">
        <div className="mb-2 flex items-center justify-between">
          <Calendar className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="mb-1 text-3xl font-bold text-foreground">{upcoming}</p>
        <p className="text-sm font-medium text-muted-foreground">Upcoming Exams</p>
      </div>
      <div className="surface-card p-5">
        <div className="mb-2 flex items-center justify-between">
          <Play className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="mb-1 text-3xl font-bold text-foreground">{live}</p>
        <p className="text-sm font-medium text-muted-foreground">Live Exams</p>
      </div>
      <div className="surface-card p-5">
        <div className="mb-2 flex items-center justify-between">
          <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="mb-1 text-3xl font-bold text-foreground">{completed}</p>
        <p className="text-sm font-medium text-muted-foreground">Completed Exams</p>
      </div>
    </div>
  );
}
