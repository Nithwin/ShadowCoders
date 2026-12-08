'use client';

import { ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { type ApiMeta } from './exam-types';

interface ExamPaginationProps {
  /** Pagination metadata for the current query. */
  meta: ApiMeta;
  /** Active page number. */
  currentPage: number;
  /** Requests another page. */
  onPageChange: (page: number) => void;
}

/**
 * Pagination footer for the exam list.
 *
 * @param props - Component props.
 * @returns The pagination footer, or `null` when there is only one page.
 */
export function ExamPagination({ meta, currentPage, onPageChange }: ExamPaginationProps) {
  if (meta.totalPages <= 1) return null;

  return (
    <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <TrendingUp className="h-3.5 w-3.5" />
        <span>
          Page <span className="font-medium text-foreground">{meta.page}</span> of{' '}
          <span className="font-medium text-foreground">{meta.totalPages}</span>
        </span>
        <span className="text-muted-foreground/50">·</span>
        <span>{meta.totalCount} total exams</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <span className="rounded-lg bg-muted px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
          {currentPage} / {meta.totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === meta.totalPages}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
