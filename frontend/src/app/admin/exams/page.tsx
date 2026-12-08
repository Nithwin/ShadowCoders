'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  BookOpenCheck,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Filter,
  Layers3,
  ListChecks,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { ExamStatus } from '@/types';
import { useConfirmationDialog } from '@/providers/confirmation-context';
import { useToastNotification } from '@/providers/toast-context';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { ExamStatusBadge } from '@/features/admin/components/exam/exam-status-badge';
import { useDebouncedCallback } from 'use-debounce';
import { cn } from '@/lib/utils';

type Exam = {
  id: string;
  title: string;
  description: string | null;
  status: ExamStatus;
  startAt: string;
  endAt: string;
  updatedAt: string;
  _count?: {
    questions?: number;
    sections?: number;
    attempts?: number;
  };
};

type ExamStats = {
  total: number;
  draft: number;
  published: number;
  closed: number;
  attempts: number;
  submitted: number;
};

type ApiMeta = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

type ApiResponse = {
  data: Exam[];
  meta: ApiMeta;
};

type SortValue = 'newest' | 'oldest' | 'title' | 'start' | 'submissions';

const STATUS_FILTERS = [
  { id: 'ALL', label: 'All statuses' },
  { id: 'DRAFT', label: 'Draft' },
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'CLOSED', label: 'Closed' },
] as const;

const SORT_OPTIONS: Array<{ value: SortValue; label: string }> = [
  { value: 'newest', label: 'Newest added' },
  { value: 'oldest', label: 'Oldest added' },
  { value: 'title', label: 'Title (A → Z)' },
  { value: 'start', label: 'Starting soon' },
  { value: 'submissions', label: 'Most submissions' },
];

type StatusFilter = (typeof STATUS_FILTERS)[number]['id'];

const numberFormatter = new Intl.NumberFormat('en-US');

/**
 * Formats an exam's schedule as a compact date range.
 *
 * @param startAt - Start date.
 * @param endAt - End date.
 * @returns The formatted range.
 */
function formatSchedule(startAt: string, endAt: string) {
  const start = new Date(startAt);
  const end = new Date(endAt);
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const dayYear = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${day.format(start)} – ${dayYear.format(end)}`;
}

/**
 * Formats a compact count.
 *
 * @param value - Count to format.
 * @returns The formatted count.
 */
function formatCount(value: number | undefined) {
  return numberFormatter.format(value ?? 0);
}

interface MetricTileProps {
  label: string;
  value: number | undefined;
  active: boolean;
  onClick: () => void;
}

/**
 * Compact metric card that doubles as a status filter. Mirrors the reference
 * admin cards: uppercase label, serif value, and a teal active state rather
 * than a filled block.
 *
 * @param props - Component props.
 * @returns The metric card.
 */
function MetricTile({ label, value, active, onClick }: MetricTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-2xl border bg-card px-4 py-4 text-left shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:border-primary/35',
        active ? 'border-primary/35' : 'border-border',
      )}
    >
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
        {value === undefined ? '—' : numberFormatter.format(value)}
      </span>
    </button>
  );
}

/**
 * Exam management hub. Lists exams with status filters, search, sorting,
 * submission counts and shortcuts into each exam workspace.
 *
 * @returns The exam management page.
 */
export default function ExamManagementPage() {
  const router = useRouter();
  const { confirm, prompt } = useConfirmationDialog();
  const toast = useToastNotification();

  const [exams, setExams] = useState<Exam[]>([]);
  const [stats, setStats] = useState<ExamStats | null>(null);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [activeStatus, setActiveStatus] = useState<StatusFilter>('ALL');
  const [sort, setSort] = useState<SortValue>('newest');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const debouncedSetSearch = useDebouncedCallback((value: string) => {
    setSearch(value.trim());
    setCurrentPage(1);
  }, 400);

  const fetchExams = async () => {
    setIsLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.append('page', String(currentPage));
    params.append('pageSize', '10');
    params.append('sort', sort);
    if (activeStatus !== 'ALL') params.append('status', activeStatus);
    if (search) params.append('q', search);

    try {
      const res = await api.get<ApiResponse>(`/admin/exams?${params.toString()}`);
      setExams(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      console.error(err);
      setError('Could not load exams. Check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get<ExamStats>('/admin/exams/stats');
      setStats(res.data);
    } catch (err) {
      // Stats are supplementary; the list still works without them.
      console.error(err);
    }
  };

  useEffect(() => {
    fetchExams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, activeStatus, search, sort]);

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchExams();
        fetchStats();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= (meta?.totalPages || 1)) setCurrentPage(newPage);
  };

  const handleDelete = async (exam: Exam) => {
    try {
      const attemptCount = exam._count?.attempts || 0;

      let confirmed = false;
      if (attemptCount > 0) {
        const userInput = await prompt({
          title: 'Delete Exam',
          message: `⚠️ This exam has ${attemptCount} student attempt(s). Deleting it will permanently remove all attempts and results. This cannot be undone.`,
          inputLabel: 'Type "DELETE" to confirm',
          inputPlaceholder: 'DELETE',
          requiredValue: 'DELETE',
          confirmText: 'Delete',
          cancelText: 'Cancel',
          variant: 'danger',
        });
        if (userInput !== 'DELETE') return;
        confirmed = true;
      } else {
        confirmed = await confirm({
          title: 'Delete Exam',
          message:
            'Are you sure you want to delete this exam? This also removes its questions, sections, and assignments.',
          confirmText: 'Delete',
          cancelText: 'Cancel',
          variant: 'danger',
        });
      }

      if (!confirmed) return;

      await api.delete(`/admin/exams/${exam.id}${attemptCount > 0 ? '?force=true' : ''}`);
      toast.success('Exam deleted successfully!');
      fetchExams();
      fetchStats();
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error(err);
      toast.error(
        error?.response?.data?.error?.message ||
          error?.response?.data?.message ||
          'Failed to delete exam.',
      );
    }
  };

  const handleRefresh = () => {
    fetchExams();
    fetchStats();
  };

  const handleReset = () => {
    setActiveStatus('ALL');
    setSort('newest');
    setSearch('');
    setSearchInput('');
    setCurrentPage(1);
  };

  const hasFilters = Boolean(search) || activeStatus !== 'ALL' || sort !== 'newest';
  const showingFrom = meta && meta.totalCount > 0 ? (meta.page - 1) * meta.pageSize + 1 : 0;
  const showingTo = meta ? Math.min(meta.page * meta.pageSize, meta.totalCount) : 0;

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="Exams"
        description="Create and schedule exams, then jump straight into submissions, analytics, or live monitoring."
        actions={
          <>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12px] font-medium text-foreground shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:bg-background disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
              Refresh
            </button>
            <Link
              href="/admin/exams/new"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-[13px] font-medium text-primary-foreground shadow-[0_1px_2px_rgba(15,92,90,0.25)] transition-colors hover:bg-primary/90"
            >
              <Plus className="h-3.5 w-3.5" />
              Create exam
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile
          label="Total exams"
          value={stats?.total}
          active={activeStatus === 'ALL'}
          onClick={() => {
            setActiveStatus('ALL');
            setCurrentPage(1);
          }}
        />
        <MetricTile
          label="Published"
          value={stats?.published}
          active={activeStatus === 'PUBLISHED'}
          onClick={() => {
            setActiveStatus('PUBLISHED');
            setCurrentPage(1);
          }}
        />
        <MetricTile
          label="Draft"
          value={stats?.draft}
          active={activeStatus === 'DRAFT'}
          onClick={() => {
            setActiveStatus('DRAFT');
            setCurrentPage(1);
          }}
        />
        <MetricTile
          label="Closed"
          value={stats?.closed}
          active={activeStatus === 'CLOSED'}
          onClick={() => {
            setActiveStatus('CLOSED');
            setCurrentPage(1);
          }}
        />
      </div>

      <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] lg:flex-row lg:items-center">
        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchInput}
            placeholder="Search by exam title..."
            onChange={(e) => {
              setSearchInput(e.target.value);
              debouncedSetSearch(e.target.value);
            }}
            className="h-9 w-full rounded-lg border border-border bg-background/50 pl-9 pr-8 text-[13px] text-foreground placeholder:text-muted-foreground/60 transition-colors focus:border-primary focus:bg-card focus:outline-none"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSearch('');
                setCurrentPage(1);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Status:</span>
            <div className="relative">
              <select
                value={activeStatus}
                onChange={(e) => {
                  setActiveStatus(e.target.value as StatusFilter);
                  setCurrentPage(1);
                }}
                aria-label="Filter by status"
                className="h-9 appearance-none rounded-lg border border-border bg-background/50 pl-2.5 pr-7 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
              >
                {STATUS_FILTERS.map((filter) => {
                  const count =
                    filter.id === 'ALL'
                      ? stats?.total
                      : filter.id === 'PUBLISHED'
                        ? stats?.published
                        : filter.id === 'DRAFT'
                          ? stats?.draft
                          : stats?.closed;
                  return (
                    <option key={filter.id} value={filter.id}>
                      {filter.label}
                      {count !== undefined ? ` (${count})` : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>Sort:</span>
            <div className="relative">
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as SortValue);
                  setCurrentPage(1);
                }}
                aria-label="Sort exams"
                className="h-9 appearance-none rounded-lg border border-border bg-background/50 pl-2.5 pr-7 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={!hasFilters}
            className="h-9 rounded-lg border border-border px-3 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)]">
        {isLoading ? (
          <div className="divide-y divide-border/70">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 px-5 py-4">
                <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                </div>
                <div className="hidden h-8 w-20 animate-pulse rounded-lg bg-muted sm:block" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm font-medium text-destructive">{error}</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="text-sm font-semibold text-primary hover:underline"
            >
              Try again
            </button>
          </div>
        ) : exams.length === 0 ? (
          <EmptyState
            className="rounded-none border-0 bg-transparent"
            icon={<BookOpenCheck className="h-5 w-5" />}
            title={hasFilters ? 'No exams match your criteria' : 'No exams yet'}
            description={
              hasFilters
                ? 'Try a different status or clear the search to see everything.'
                : 'Create your first exam to start scheduling and collecting submissions.'
            }
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-lg border border-border px-3 py-1.5 text-[12px] font-medium text-foreground hover:bg-background"
                >
                  Clear filters &amp; search
                </button>
              ) : (
                <Link
                  href="/admin/exams/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-[13px] font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create exam
                </Link>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-background/60 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 sm:px-6">Exam</th>
                  <th className="hidden px-4 py-3 md:table-cell">Schedule</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Content</th>
                  <th className="px-4 py-3">Submissions</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {exams.map((exam) => {
                  const submissions = exam._count?.attempts ?? 0;

                  return (
                    <tr
                      key={exam.id}
                      onClick={() => router.push(`/admin/exams/${exam.id}`)}
                      className="group cursor-pointer transition-colors hover:bg-background/40"
                    >
                      <td className="px-4 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <BookOpenCheck className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <Link
                              href={`/admin/exams/${exam.id}`}
                              onClick={(event) => event.stopPropagation()}
                              className="block truncate font-semibold leading-snug text-foreground transition-colors group-hover:text-primary"
                            >
                              {exam.title}
                            </Link>
                            <span className="block max-w-[320px] truncate text-[11px] text-muted-foreground">
                              {exam.description ||
                                `${formatCount(exam._count?.questions)} questions`}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="hidden px-4 py-4 md:table-cell">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {formatSchedule(exam.startAt, exam.endAt)}
                        </span>
                      </td>

                      <td className="hidden px-4 py-4 xl:table-cell">
                        <div className="space-y-1 text-[12px] text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <ListChecks className="h-3.5 w-3.5" />
                            {formatCount(exam._count?.questions)} questions
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Layers3 className="h-3.5 w-3.5" />
                            {formatCount(exam._count?.sections)} sections
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <Link
                          href={`/admin/exams/${exam.id}/submissions`}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground hover:text-primary"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 text-muted-foreground" />
                          {formatCount(submissions)}
                        </Link>
                      </td>

                      <td className="px-4 py-4">
                        <ExamStatusBadge status={exam.status} endAt={exam.endAt} />
                      </td>

                      <td className="px-4 py-4">
                        <div
                          className="flex items-center justify-end gap-1.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <Link
                            href={`/admin/exams/${exam.id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-[11px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                          >
                            Open
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(exam)}
                            title="Delete exam"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="sr-only">Delete exam</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && !error && meta && meta.totalCount > 0 && (
          <div className="flex flex-col gap-3 border-t border-border bg-background/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] text-muted-foreground">
              Showing <span className="font-medium text-foreground">{showingFrom}</span>–
              <span className="font-medium text-foreground">{showingTo}</span> of{' '}
              <span className="font-medium text-foreground">{meta.totalCount}</span> exams
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <span className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                {meta.page} / {meta.totalPages}
              </span>
              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= meta.totalPages}
                className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-[12px] font-medium text-foreground transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
