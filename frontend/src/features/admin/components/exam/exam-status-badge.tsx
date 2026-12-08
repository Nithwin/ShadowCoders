import { cn } from '@/lib/utils';

/** Lifecycle state shown for an exam, accounting for elapsed end dates. */
export type ExamDisplayStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';

const LABELS: Record<ExamDisplayStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CLOSED: 'Closed',
};

const TONE: Record<ExamDisplayStatus, string> = {
  DRAFT: 'text-warning',
  PUBLISHED: 'text-success',
  CLOSED: 'text-destructive',
};

/**
 * Resolves an exam's display status. An exam is treated as closed once its end
 * date has passed, even if it was never explicitly closed.
 *
 * @param status - Persisted exam status.
 * @param endAt - Exam end date.
 * @returns The status to display.
 */
export function resolveExamStatus(
  status: string | null | undefined,
  endAt?: string | null,
): ExamDisplayStatus {
  const ended = endAt ? new Date(endAt).getTime() < Date.now() : false;
  if (status === 'CLOSED' || ended) return 'CLOSED';
  if (status === 'PUBLISHED') return 'PUBLISHED';
  return 'DRAFT';
}

/** Props accepted by {@link ExamStatusBadge}. */
export interface ExamStatusBadgeProps {
  /** Persisted exam status. */
  status: string | null | undefined;
  /** Exam end date used to derive the closed state. */
  endAt?: string | null;
  /** Optional extra classes. */
  className?: string;
}

/**
 * Colored text label showing an exam's effective lifecycle state. Deliberately
 * borderless and dot-free so status reads as plain colored text.
 *
 * @param props - Component props.
 * @returns The status label.
 */
export function ExamStatusBadge({ status, endAt, className }: ExamStatusBadgeProps) {
  const resolved = resolveExamStatus(status, endAt);

  return (
    <span
      className={cn(
        'inline-flex items-center text-[12px] font-semibold tracking-tight',
        TONE[resolved],
        className,
      )}
    >
      {LABELS[resolved]}
    </span>
  );
}
