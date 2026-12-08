'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useDebouncedCallback } from 'use-debounce';
import { FileText, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { FilterToolbar } from '@/components/ui/filter-toolbar';
import { ExamCard } from './_components/exam-card';
import { ExamPagination } from './_components/exam-pagination';
import { ExamStatsCards } from './_components/exam-stats-cards';
import { getExamStatus } from './_components/exam-status';
import {
  FILTERS,
  type ApiMeta,
  type ApiResponse,
  type Exam,
  type Filter,
} from './_components/exam-types';

/**
 * Student exam catalogue. Filters and searches run server-side, while the stat
 * cards summarize the exams on the current page.
 *
 * @returns The exam list page.
 */
export default function StudentExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<Filter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const debouncedSetSearch = useDebouncedCallback((query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  }, 500);

  useEffect(() => {
    fetchExams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, activeFilter, searchQuery]);

  const fetchExams = async () => {
    setIsLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.append('page', String(currentPage));
    params.append('pageSize', '10');
    params.append('filter', activeFilter);
    if (searchQuery) {
      params.append('q', searchQuery);
    }

    try {
      const res = await api.get<ApiResponse>(`/student/exams?${params.toString()}`);
      setExams(res.data.data);
      setMeta(res.data.meta);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching exams:', err);
      }
      setError(error.response?.data?.error?.message || 'Failed to fetch exams. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= (meta?.totalPages || 1)) {
      setCurrentPage(newPage);
    }
  };

  const stats = {
    upcoming: exams.filter((e) => getExamStatus(e).label === 'Upcoming').length,
    live: exams.filter((e) => getExamStatus(e).label === 'Live').length,
    completed: exams.filter(
      (e) =>
        getExamStatus(e).label === 'Completed' ||
        getExamStatus(e).label === 'Completed - Can Retake',
    ).length,
  };

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="My exams"
        description="Browse every assigned exam, then start, resume, or view your results."
        actions={
          <button
            type="button"
            onClick={fetchExams}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] disabled:opacity-50"
          >
            <RefreshCw className={isLoading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
            Refresh
          </button>
        }
      />

      <ExamStatsCards upcoming={stats.upcoming} live={stats.live} completed={stats.completed} />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(value) => {
          setSearchInput(value);
          debouncedSetSearch(value);
        }}
        searchPlaceholder="Search exams by title..."
        hasActiveFilters={activeFilter !== 'ALL' || Boolean(searchInput)}
        onReset={() => {
          setSearchInput('');
          setSearchQuery('');
          setActiveFilter('ALL');
          setCurrentPage(1);
        }}
      >
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <span>Status:</span>
          <select
            value={activeFilter}
            onChange={(event) => {
              setActiveFilter(event.target.value as Filter);
              setCurrentPage(1);
            }}
            className="h-9 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            {FILTERS.map((filter) => (
              <option key={filter.key} value={filter.key}>
                {filter.label}
              </option>
            ))}
          </select>
        </div>
      </FilterToolbar>

      <div>
        {isLoading ? (
          <div className="flex items-center justify-center rounded-2xl bg-card py-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="ml-2.5 text-[13px] text-muted-foreground">Loading exams...</span>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl bg-destructive/10 px-4 py-3 text-destructive">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4" />
              <p className="text-[12px] font-semibold">{error}</p>
            </div>
          </div>
        ) : null}

        {!isLoading && !error && exams.length === 0 ? (
          <div className="rounded-2xl bg-card px-6 py-14 text-center">
            <FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-[14px] font-semibold text-foreground">No exams found</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              There are no exams matching this view yet.
            </p>
          </div>
        ) : null}

        {!isLoading && !error && exams.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {exams.map((exam) => (
              <ExamCard key={exam.id} exam={exam} />
            ))}
          </div>
        ) : null}
      </div>

      {!isLoading && !error && meta ? (
        <ExamPagination meta={meta} currentPage={currentPage} onPageChange={handlePageChange} />
      ) : null}
    </div>
  );
}
