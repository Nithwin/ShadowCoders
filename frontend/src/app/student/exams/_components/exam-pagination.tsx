'use client';

import { ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type ApiMeta } from './exam-types';

interface ExamPaginationProps {
  meta: ApiMeta;
  currentPage: number;
  onPageChange: (page: number) => void;
}

/**
 * Pagination footer for the exam list, including the total exam count.
 *
 * @param props - Component props.
 * @param props.meta - Pagination metadata for the current query.
 * @param props.currentPage - Active page number.
 * @param props.onPageChange - Requests another page.
 * @returns The pagination footer, or `null` when there is only one page.
 */
export function ExamPagination({ meta, currentPage, onPageChange }: ExamPaginationProps) {
  if (meta.totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8 pt-6 border-t border-primary/10">
      <div className="flex items-center gap-2 text-sm text-foreground/70">
        <TrendingUp className="w-4 h-4 text-foreground/50" />
        <span className="font-medium">
          Showing page <span className="font-bold text-foreground">{meta.page}</span> of{' '}
          <span className="font-bold text-foreground">{meta.totalPages}</span>
        </span>
        <span className="text-foreground/50">•</span>
        <span className="text-foreground/60">{meta.totalCount} total exams</span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="flex items-center gap-2 px-4 py-2 bg-secondary border border-border hover:border-primary/40 hover:bg-primary/5 text-foreground rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </Button>
        <div className="px-4 py-2 bg-primary/10 rounded-xl border border-border">
          <span className="text-sm font-bold text-foreground">
            {currentPage} / {meta.totalPages}
          </span>
        </div>
        <Button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === (meta?.totalPages || 1)}
          className="flex items-center gap-2 px-4 py-2 bg-secondary border border-border hover:border-primary/40 hover:bg-primary/5 text-foreground rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
