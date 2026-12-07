'use client';

import { Award, Calendar, CheckCircle2, Clock, Eye, Play } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { type Exam } from './exam-types';
import { getExamStatus } from './exam-status';

interface ExamCardProps {
  exam: Exam;
}

/**
 * Exam summary card with status, schedule, attempt count, latest score, and the
 * appropriate start/resume/retake/results action.
 *
 * @param props - Component props.
 * @param props.exam - Exam summary to render.
 * @returns The exam card.
 */
export function ExamCard({ exam }: ExamCardProps) {
  const status = getExamStatus(exam);
  const scorePercentage =
    exam.latestScore != null && exam.latestMaxScore != null
      ? Math.round((exam.latestScore / exam.latestMaxScore) * 100)
      : 0;

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="group bg-secondary rounded-2xl shadow-lg hover:shadow-2xl border border-border hover:border-ring transition-all duration-300 overflow-hidden hover:scale-[1.02]">
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-5 border-b border-primary/10">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <h3 className="text-xl font-bold text-foreground truncate">{exam.title}</h3>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border shadow-sm ${
                  status.label === 'Live'
                    ? 'bg-gradient-to-r from-green-500/20 to-emerald-500/20 text-green-700 border-green-500/30'
                    : status.label === 'Upcoming'
                      ? 'bg-gradient-to-r from-blue-500/20 to-blue-600/20 text-blue-700 border-blue-500/30'
                      : status.label === 'Completed - Can Retake'
                        ? 'bg-gradient-to-r from-purple-500/20 to-purple-600/20 text-purple-700 border-purple-500/30'
                        : 'bg-gradient-to-r from-gray-500/20 to-slate-500/20 text-foreground border-gray-500/30'
                }`}
              >
                {status.icon}
                {status.label}
              </span>
              {exam.enableProctoring && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm bg-gradient-to-r from-red-500/20 to-rose-500/20 text-red-700 border-red-500/30">
                  <Eye className="w-3 h-3" />
                  AI Tracking
                </span>
              )}
            </div>
            {exam.description && (
              <p className="text-foreground/70 text-sm line-clamp-2">{exam.description}</p>
            )}
          </div>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="space-y-2 pt-2 border-t border-primary/10">
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-foreground/50" />
            <span className="text-foreground/70">Start:</span>
            <span className="text-foreground font-medium ml-auto">{formatDate(exam.startAt)}</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-foreground/50" />
            <span className="text-foreground/70">Duration:</span>
            <span className="text-foreground font-medium ml-auto">{exam.durationMins} minutes</span>
          </div>
          {exam.maxAttempts && (
            <div className="flex items-center gap-2 text-sm">
              <Award className="w-4 h-4 text-foreground/50" />
              <span className="text-foreground/70">Max Attempts:</span>
              <span className="text-foreground font-medium ml-auto">
                {exam.attemptCount || 0} / {exam.maxAttempts}
              </span>
            </div>
          )}
        </div>

        {exam.latestScore !== null &&
          exam.latestScore !== undefined &&
          exam.latestMaxScore !== null &&
          exam.latestMaxScore !== undefined && (
            <div className="pt-2 border-t border-primary/10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-foreground/70">Latest Score</span>
                <span className="text-lg font-bold text-foreground">
                  {exam.latestScore.toFixed(2)} / {exam.latestMaxScore.toFixed(2)}
                </span>
              </div>
              <div className="w-full bg-primary/10 rounded-full h-2.5 overflow-hidden shadow-inner">
                <div
                  className={`h-2.5 rounded-full bg-gradient-to-r ${
                    scorePercentage >= 80
                      ? 'from-green-500 to-emerald-600'
                      : scorePercentage >= 60
                        ? 'from-yellow-400 to-orange-500'
                        : scorePercentage >= 40
                          ? 'from-orange-400 to-red-500'
                          : 'from-red-500 to-red-700'
                  } transition-all duration-500`}
                  style={{ width: `${Math.max(scorePercentage, 5)}%` }}
                />
              </div>
              {scorePercentage <= 15 && (
                <p className="text-xs font-semibold mt-1 text-foreground/60 ml-2">
                  {scorePercentage}%
                </p>
              )}
            </div>
          )}
      </div>

      <div className="p-5 bg-primary/5 border-t border-primary/10">
        {status.canStart ? (
          <Link href={`/student/exams/${exam.id}`} className="block">
            <Button className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white border-0 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl py-3 font-semibold">
              <Play className="w-5 h-5 mr-2" />
              {status.canResume ? 'Resume Exam' : status.canRetake ? 'Retake Exam' : 'Start Exam'}
            </Button>
          </Link>
        ) : exam.hasAttempt && exam.attemptId && exam.attemptStatus === 'SUBMITTED' ? (
          <Link href={`/student/attempts/${exam.attemptId}/results`} className="block">
            <Button className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white border-0 shadow-md hover:shadow-lg transition-all duration-300 rounded-xl py-3 font-semibold">
              <CheckCircle2 className="w-5 h-5 mr-2" />
              View Results
            </Button>
          </Link>
        ) : (
          <Button
            disabled
            className="w-full bg-primary/10 text-foreground/50 border border-border cursor-not-allowed rounded-xl py-3 font-semibold"
          >
            {status.label === 'Upcoming' ? (
              <>
                <Clock className="w-5 h-5 mr-2" />
                Starts Soon
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5 mr-2" />
                Exam Ended
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
