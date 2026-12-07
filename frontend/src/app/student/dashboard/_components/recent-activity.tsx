'use client';

import { Calendar, CheckCircle2, Clock, Eye } from 'lucide-react';
import Link from 'next/link';
import { type DashboardAttempt } from './dashboard-types';

interface RecentActivityProps {
  attempts: DashboardAttempt[];
  formatScore: (score: number | string | null) => number;
  getScorePercentage: (score: number | string | null, maxScore: number | string | null) => number;
}

/**
 * Most recent submitted attempts, each linking to its detailed results.
 *
 * @param props - Component props.
 * @param props.attempts - Already sorted recent attempts.
 * @param props.formatScore - Normalizes a raw score to a number.
 * @param props.getScorePercentage - Converts a score pair to a percentage.
 * @returns The recent-activity card.
 */
export function RecentActivity({ attempts, formatScore, getScorePercentage }: RecentActivityProps) {
  return (
    <div className="bg-secondary rounded-2xl p-6 border-2 border-primary/10 shadow-xl">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b-2 border-primary/10">
        <div className="p-2 bg-orange-500/20 rounded-lg">
          <Clock className="w-6 h-6 text-orange-600" />
        </div>
        <h2 className="text-2xl font-bold text-primary">Recent Activity</h2>
      </div>
      {attempts.length > 0 ? (
        <div className="space-y-3">
          {attempts.map((attempt) => {
            const percentage = getScorePercentage(attempt.score, attempt.maxScore);
            const scoreColor =
              percentage >= 80
                ? 'from-green-500 to-emerald-600'
                : percentage >= 60
                  ? 'from-yellow-400 to-orange-500'
                  : percentage >= 40
                    ? 'from-orange-400 to-red-500'
                    : 'from-red-500 to-red-700';

            return (
              <Link
                key={attempt.id}
                href={`/student/attempts/${attempt.id}/results`}
                className="block group"
              >
                <div className="flex items-center justify-between p-4 bg-primary/5 rounded-xl hover:bg-primary/10 border border-primary/10 hover:border-primary/20 transition-all duration-300 hover:shadow-md">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-primary truncate mb-1">{attempt.exam.title}</p>
                    <div className="flex items-center gap-2 text-sm text-primary/60">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {new Date(attempt.submittedAt || attempt.startedAt).toLocaleDateString(
                          'en-US',
                          {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          },
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 ml-4">
                    <div className="text-right">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-xl font-bold text-primary">{percentage}%</p>
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            percentage >= 60 ? 'text-green-500' : 'text-orange-500'
                          }`}
                        />
                      </div>
                      <p className="text-xs text-primary/60 font-medium">
                        {formatScore(attempt.score).toFixed(1)} /{' '}
                        {formatScore(attempt.maxScore).toFixed(1)}
                      </p>
                    </div>
                    <div className="w-16 bg-primary/10 rounded-full h-2 overflow-hidden shadow-inner">
                      <div
                        className={`h-2 rounded-full bg-gradient-to-r ${scoreColor} transition-all duration-500`}
                        style={{ width: `${Math.max(percentage, 5)}%` }}
                      />
                    </div>
                    <Eye className="w-5 h-5 text-primary/40 group-hover:text-primary transition-colors" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="h-[300px] flex flex-col items-center justify-center text-primary/50">
          <Clock className="w-16 h-16 mb-4 text-primary/30" />
          <p className="text-lg font-medium">No recent activity</p>
          <p className="text-sm mt-1">Complete exams to see your activity here</p>
        </div>
      )}
    </div>
  );
}
