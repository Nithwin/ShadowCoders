'use client';

import { Award, Calendar, CheckCircle2, Clock, Eye, Play } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type Exam } from './exam-types';
import { getExamStatus } from './exam-status';

interface ExamCardProps {
  /** Exam summary to render. */
  exam: Exam;
}

/**
 * Exam summary card with status, schedule, attempt count, latest score, and the
 * appropriate start/resume/retake/results action.
 *
 * @param props - Component props.
 * @returns The exam card.
 */
export function ExamCard({ exam }: ExamCardProps) {
  const status = getExamStatus(exam);
  const scorePercentage =
    exam.latestScore != null && exam.latestMaxScore != null
      ? Math.round((exam.latestScore / exam.latestMaxScore) * 100)
      : 0;

  const statusClass =
    status.label === 'Live' || status.label === 'In Progress'
      ? 'bg-primary text-primary-foreground'
      : status.label === 'Upcoming'
        ? 'bg-warning text-warning-foreground'
        : status.label === 'Completed - Can Retake'
          ? 'bg-[#3b4b55] text-white'
          : 'bg-muted text-muted-foreground';

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <article className="group overflow-hidden rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-shadow hover:shadow-[0_8px_24px_rgba(27,36,48,0.08)]">
      <div className="p-5 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate font-heading text-xl font-semibold text-foreground">
            {exam.title}
          </h3>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold',
              statusClass,
            )}
          >
            {status.icon}
            {status.label}
          </span>
          {exam.enableProctoring ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-2.5 py-1 text-[11px] font-semibold text-destructive-foreground">
              <Eye className="h-3 w-3" />
              AI Tracking
            </span>
          ) : null}
        </div>
        {exam.description ? (
          <p className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">{exam.description}</p>
        ) : null}
      </div>

      <div className="space-y-3 px-5 pb-4">
        <div className="space-y-2 rounded-xl bg-muted/40 px-3.5 py-3">
          <div className="flex items-center gap-2 text-[12px]">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Start</span>
            <span className="ml-auto font-medium text-foreground">{formatDate(exam.startAt)}</span>
          </div>
          <div className="flex items-center gap-2 text-[12px]">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Duration</span>
            <span className="ml-auto font-medium text-foreground">{exam.durationMins} min</span>
          </div>
          {exam.maxAttempts ? (
            <div className="flex items-center gap-2 text-[12px]">
              <Award className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Attempts</span>
              <span className="ml-auto font-medium text-foreground">
                {exam.attemptCount || 0} / {exam.maxAttempts}
              </span>
            </div>
          ) : null}
        </div>

        {exam.latestScore !== null &&
        exam.latestScore !== undefined &&
        exam.latestMaxScore !== null &&
        exam.latestMaxScore !== undefined ? (
          <div className="rounded-xl bg-muted/40 px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Latest score
              </span>
              <span className="text-[13px] font-semibold text-foreground">
                {exam.latestScore.toFixed(1)} / {exam.latestMaxScore.toFixed(1)}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-background">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  scorePercentage >= 80
                    ? 'bg-primary'
                    : scorePercentage >= 60
                      ? 'bg-warning'
                      : 'bg-destructive',
                )}
                style={{ width: `${Math.max(scorePercentage, 4)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] font-medium text-muted-foreground">
              {scorePercentage}% overall
            </p>
          </div>
        ) : null}
      </div>

      <div className="px-5 pb-5">
        {status.canStart ? (
          <Link href={`/student/exams/${exam.id}`} className="block">
            <Button className="h-9 w-full rounded-lg bg-primary text-[12px] font-medium text-primary-foreground hover:bg-primary/90">
              <Play className="mr-1.5 h-3.5 w-3.5" />
              {status.canResume ? 'Resume exam' : status.canRetake ? 'Retake exam' : 'Start exam'}
            </Button>
          </Link>
        ) : exam.hasAttempt && exam.attemptId && exam.attemptStatus === 'SUBMITTED' ? (
          <Link href={`/student/attempts/${exam.attemptId}/results`} className="block">
            <Button className="h-9 w-full rounded-lg bg-[#24343c] text-[12px] font-medium text-white hover:bg-[#1b272d]">
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              View results
            </Button>
          </Link>
        ) : (
          <Button
            disabled
            className="h-9 w-full cursor-not-allowed rounded-lg bg-muted text-[12px] font-medium text-muted-foreground"
          >
            {status.label === 'Upcoming' ? (
              <>
                <Clock className="mr-1.5 h-3.5 w-3.5" />
                Starts soon
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Exam ended
              </>
            )}
          </Button>
        )}
      </div>
    </article>
  );
}
