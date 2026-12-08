'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowRight,
  CalendarClock,
  ChartColumn,
  Circle,
  CircleCheckBig,
  ClipboardCheck,
  Inbox,
  Radar,
  Settings2,
  Timer,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingState } from '@/components/ui/loading-state';
import { ExamStatusBadge } from '@/features/admin/components/exam/exam-status-badge';

type ExamDetail = {
  id: string;
  title: string;
  status: string;
  startAt: string;
  endAt: string;
  durationMins?: number;
  _count?: {
    questions?: number;
    sections?: number;
    attempts?: number;
  };
  assignments?: Array<{ id: string }>;
};

type Attempt = {
  id: string;
  status: string;
  score: number | string | null;
  maxScore: number | string | null;
  startedAt: string;
  submittedAt: string | null;
  attemptNo: number;
  student: {
    id: string;
    name: string;
    email: string;
    reg_no: string | null;
  };
};

type AttemptsResponse = {
  data: Attempt[];
};

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** Shared bordered surface matching the admin reference. */
const CARD =
  'rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]';

interface OverviewStatProps {
  label: string;
  value: number;
  active?: boolean;
}

/**
 * Compact metric card for the exam overview, matching the admin reference:
 * uppercase label and serif value.
 *
 * @param props - Component props.
 * @returns The metric card.
 */
function OverviewStat({ label, value, active }: OverviewStatProps) {
  return (
    <div className={cn(CARD, 'px-4 py-4')}>
      <span
        className={cn(
          'block text-[11px] font-semibold uppercase tracking-wider',
          active ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          'mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight',
          active ? 'text-primary' : 'text-foreground',
        )}
      >
        {value}
      </span>
    </div>
  );
}

/**
 * Formats a date-time string for the overview cards.
 *
 * @param value - ISO date string.
 * @returns The formatted date-time.
 */
function formatDateTime(value: string) {
  return dateTimeFormatter.format(new Date(value));
}

/**
 * Formats the exam duration for the schedule card.
 *
 * @param minutes - Duration in minutes.
 * @returns The formatted duration.
 */
function formatDuration(minutes?: number) {
  if (!minutes) return 'Not set';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

/**
 * Formats an attempt score for the recent submissions list.
 *
 * @param attempt - Attempt row.
 * @returns The formatted score.
 */
function formatAttemptScore(attempt: Attempt) {
  if (attempt.score === null || attempt.maxScore === null) return 'Ungraded';
  const score = typeof attempt.score === 'string' ? parseFloat(attempt.score) : attempt.score;
  const max =
    typeof attempt.maxScore === 'string' ? parseFloat(attempt.maxScore) : attempt.maxScore;
  if (Number.isNaN(score) || Number.isNaN(max) || max === 0) return 'Ungraded';
  return `${Math.round(score)} / ${Math.round(max)} · ${Math.round((score / max) * 100)}%`;
}

/**
 * Exam workspace overview. Summarises the exam setup and shows the latest
 * student submissions with shortcuts into the deeper tabs.
 *
 * @returns The exam overview page.
 */
export default function ExamOverviewPage() {
  const params = useParams();
  const examId = params?.examId as string;

  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!examId) return;

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    Promise.all([
      api.get<ExamDetail>(`/admin/exams/${examId}`),
      api.get<AttemptsResponse>(`/admin/attempts/exam/${examId}?page=1&pageSize=5`),
    ])
      .then(([examRes, attemptsRes]) => {
        if (cancelled) return;
        setExam(examRes.data);
        setAttempts(attemptsRes.data.data ?? []);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setError('Could not load this exam. Try refreshing the page.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [examId]);

  if (isLoading) {
    return <LoadingState label="Loading exam overview..." />;
  }

  if (error || !exam) {
    return (
      <div className={cn(CARD, 'p-8 text-center')}>
        <p className="text-sm font-medium text-destructive">{error ?? 'Exam not found.'}</p>
      </div>
    );
  }

  const questionCount = exam._count?.questions ?? 0;
  const sectionCount = exam._count?.sections ?? 0;
  const assignmentCount = exam.assignments?.length ?? 0;
  const submissionCount = exam._count?.attempts ?? 0;
  const isPublished = exam.status === 'PUBLISHED';

  const checklist = [
    {
      label: 'Questions added',
      done: questionCount > 0,
      hint: `${questionCount} question${questionCount === 1 ? '' : 's'}`,
      href: `/admin/exams/${examId}/edit?tab=questions`,
    },
    {
      label: 'Sections configured',
      done: sectionCount > 0,
      hint: `${sectionCount} section${sectionCount === 1 ? '' : 's'}`,
      href: `/admin/exams/${examId}/edit?tab=sections`,
    },
    {
      label: 'Students assigned',
      done: assignmentCount > 0,
      hint: assignmentCount > 0 ? `${assignmentCount} assigned` : 'No assignments',
      href: `/admin/exams/${examId}/edit?tab=assignments`,
    },
    {
      label: 'Exam published',
      done: isPublished,
      hint: isPublished ? 'Visible to students' : 'Still a draft',
      href: `/admin/exams/${examId}/edit`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OverviewStat label="Questions" value={questionCount} />
        <OverviewStat label="Sections" value={sectionCount} />
        <OverviewStat label="Submissions" value={submissionCount} active />
        <OverviewStat label="Assigned" value={assignmentCount} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className={cn(CARD, 'overflow-hidden lg:col-span-2')}>
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-[13px] font-semibold text-foreground">Recent submissions</h2>
              <p className="text-[11px] text-muted-foreground">
                Latest student attempts for this exam
              </p>
            </div>
            <Link
              href={`/admin/exams/${examId}/submissions`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {attempts.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyState
                className="border-0 bg-transparent"
                icon={<Inbox className="h-5 w-5" />}
                title="No submissions yet"
                description="Student attempts will appear here once the exam is published and started."
              />
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {attempts.map((attempt) => (
                <li key={attempt.id}>
                  <Link
                    href={`/admin/exams/${examId}/submissions/${attempt.id}`}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-background/40"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-bold text-primary">
                      {attempt.student.name?.charAt(0)?.toUpperCase() || '?'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-foreground">
                        {attempt.student.name || 'Unnamed student'}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {attempt.student.reg_no || attempt.student.email}
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="text-[12px] font-medium text-foreground">
                        {formatAttemptScore(attempt)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {attempt.submittedAt
                          ? formatDateTime(attempt.submittedAt)
                          : `Started ${formatDateTime(attempt.startedAt)}`}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 text-[11px] font-semibold',
                        attempt.status === 'SUBMITTED' ? 'text-success' : 'text-warning',
                      )}
                    >
                      {attempt.status === 'SUBMITTED' ? 'Submitted' : 'In progress'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className={cn(CARD, 'p-5')}>
            <div className="mb-4 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Schedule</h2>
            </div>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Status</dt>
                <dd className="mt-1">
                  <ExamStatusBadge status={exam.status} endAt={exam.endAt} />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Starts</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {formatDateTime(exam.startAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Ends</dt>
                <dd className="mt-0.5 font-medium text-foreground">{formatDateTime(exam.endAt)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Duration</dt>
                <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-foreground">
                  <Timer className="h-3.5 w-3.5 text-muted-foreground" />
                  {formatDuration(exam.durationMins)}
                </dd>
              </div>
            </dl>
          </section>

          <section className={cn(CARD, 'p-5')}>
            <div className="mb-4 flex items-center gap-2">
              <CircleCheckBig className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Setup checklist</h2>
            </div>
            <ul className="space-y-1">
              {checklist.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/50"
                  >
                    {item.done ? (
                      <CircleCheckBig className="h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-muted-foreground/60" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">
                        {item.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">{item.hint}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className={cn(CARD, 'p-5')}>
            <h2 className="mb-3 text-sm font-semibold text-foreground">Quick actions</h2>
            <div className="grid gap-1.5">
              <Link
                href={`/admin/exams/${examId}/submissions`}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:bg-background"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Grade submissions
                <ArrowRight className="ml-auto h-3.5 w-3.5" />
              </Link>
              <Link
                href={`/admin/exams/${examId}/analytics`}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:bg-background"
              >
                <ChartColumn className="h-3.5 w-3.5" />
                View analytics
                <ArrowRight className="ml-auto h-3.5 w-3.5" />
              </Link>
              <Link
                href={`/admin/exams/${examId}/monitor`}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:bg-background"
              >
                <Radar className="h-3.5 w-3.5" />
                Live monitor
                <ArrowRight className="ml-auto h-3.5 w-3.5" />
              </Link>
              <Link
                href={`/admin/exams/${examId}/edit`}
                className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:bg-background"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Manage exam
                <ArrowRight className="ml-auto h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
