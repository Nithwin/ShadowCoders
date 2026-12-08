'use client';

import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { useParams } from 'next/navigation';
import {
  Search,
  Loader2,
  Eye,
  Download,
  FileText,
  CheckCircle2,
  XCircle,
  Play,
  User,
  Clock,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useToastNotification } from '@/providers/toast-context';

import { useDebouncedCallback } from 'use-debounce';
import { cn } from '@/lib/utils';

type Attempt = {
  id: string;
  status: string;
  score: number | null;
  maxScore: number | null;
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

type ApiMeta = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

type ApiResponse = {
  data: Attempt[];
  meta: ApiMeta;
};

/** Shared bordered surface matching the admin reference. */
const CARD =
  'rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]';

/**
 * Per-exam submissions dashboard with search, statistics, pagination and
 * per-attempt resume/reset/re-evaluate actions.
 *
 * @returns The exam submissions page.
 */
export default function ExamSubmissionsPage() {
  const params = useParams();
  const examId = params?.examId as string;
  const toast = useToastNotification();

  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const isInitialLoad = useRef(true);

  const debouncedSetSearch = useDebouncedCallback((query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  }, 500);

  const fetchAttempts = async () => {
    if (isInitialLoad.current) {
      setIsLoading(true);
    } else {
      setIsSearching(true);
    }
    setError(null);
    const params = new URLSearchParams();
    params.append('page', String(currentPage));
    params.append('pageSize', '20');
    if (searchQuery.trim()) {
      params.append('q', searchQuery.trim());
    }

    try {
      const res = await api.get<ApiResponse>(`/admin/attempts/exam/${examId}?${params.toString()}`);
      setAttempts(res.data.data);
      setMeta(res.data.meta);
      isInitialLoad.current = false;
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching submissions:', err);
      }
      setError(error.response?.data?.error?.message || 'Failed to fetch submissions.');
      isInitialLoad.current = false;
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (examId) {
      fetchAttempts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, currentPage, searchQuery]);

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= (meta?.totalPages || 1)) {
      setCurrentPage(newPage);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getScorePercentage = (
    score: number | string | null,
    maxScore: number | string | null,
  ): number => {
    if (score === null || maxScore === null) return 0;
    const scoreNum = typeof score === 'string' ? parseFloat(score) : score;
    const maxScoreNum = typeof maxScore === 'string' ? parseFloat(maxScore) : maxScore;
    if (isNaN(scoreNum) || isNaN(maxScoreNum)) return 0;
    return Math.round((scoreNum / maxScoreNum) * 100);
  };

  const getScoreColor = (percentage: number): string => {
    if (percentage >= 80) return 'from-primary to-accent-brand';
    if (percentage >= 60) return 'from-yellow-400 to-orange-500';
    if (percentage >= 40) return 'from-orange-400 to-red-500';
    return 'from-red-500 to-red-700';
  };

  const stats = {
    total: attempts.length,
    submitted: attempts.filter((a) => a.status === 'SUBMITTED').length,
    inProgress: attempts.filter((a) => a.status === 'IN_PROGRESS').length,
    averageScore:
      attempts.length > 0
        ? attempts
            .filter((a) => a.score !== null && a.maxScore !== null)
            .reduce((sum, a) => {
              const score = typeof a.score === 'string' ? parseFloat(a.score) : a.score || 0;
              const maxScore =
                typeof a.maxScore === 'string' ? parseFloat(a.maxScore) : a.maxScore || 0;
              return sum + (maxScore > 0 ? (score / maxScore) * 100 : 0);
            }, 0) / attempts.filter((a) => a.score !== null && a.maxScore !== null).length
        : 0,
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'SUBMITTED':
        return (
          <span className="inline-flex items-center rounded-md bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
            Submitted
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className="inline-flex items-center gap-1 rounded-md bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning">
            <Clock className="h-3 w-3" />
            In Progress
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-md bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 text-foreground">
      <div className="space-y-6">
        {/* Stats Cards */}
        {!isLoading && attempts.length > 0 && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className={cn(CARD, 'px-4 py-4')}>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total submissions
              </span>
              <span className="mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight text-foreground">
                {stats.total}
              </span>
            </div>
            <div className={cn(CARD, 'px-4 py-4')}>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Submitted
              </span>
              <span className="mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight text-success">
                {stats.submitted}
              </span>
            </div>
            <div className={cn(CARD, 'px-4 py-4')}>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                In progress
              </span>
              <span className="mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight text-warning">
                {stats.inProgress}
              </span>
            </div>
            <div className={cn(CARD, 'px-4 py-4')}>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Average score
              </span>
              <span className="mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight text-foreground">
                {isNaN(stats.averageScore) ? '0' : stats.averageScore.toFixed(1)}%
              </span>
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(27,36,48,0.04)] md:flex-row md:items-center">
          <div className="relative w-full md:w-80">
            <input
              type="text"
              placeholder="Search by student name or email..."
              value={searchInput}
              onChange={(e) => {
                const value = e.target.value;

                setSearchInput(value);
                debouncedSetSearch(value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              autoComplete="off"
              className="h-9 w-full rounded-lg border border-border bg-background/50 pl-9 pr-3 text-[13px] text-foreground placeholder:text-muted-foreground/60 transition-colors focus:border-primary focus:bg-card focus:outline-none"
            />
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={fetchAttempts}
              disabled={isLoading}
              className="h-9 rounded-lg border border-border bg-card px-3 text-foreground shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-colors hover:bg-background"
              title="Refresh Submissions"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
            </Button>
            <Link href={`/admin/export?examId=${examId}`}>
              <Button className="h-9 rounded-lg bg-primary px-3.5 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export data
              </Button>
            </Link>
            <Link href={`/admin/exams/${examId}/re-evaluation`}>
              <Button className="h-9 rounded-lg border border-border bg-card px-3.5 text-[12px] font-medium text-foreground transition-colors hover:bg-background">
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Bulk re-eval
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Submissions Grid */}
      <div>
        {isLoading && (
          <div className="p-16 text-center text-foreground/70">
            <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-foreground" />
            <p className="text-lg font-medium">Loading submissions...</p>
          </div>
        )}
        {isSearching && !isLoading && (
          <div className="mb-4 flex items-center justify-center gap-2 text-foreground/70">
            <Loader2 className="w-4 h-4 animate-spin" />
            <p className="text-sm font-medium">Searching...</p>
          </div>
        )}
        {error && (
          <div className="rounded-2xl bg-destructive/10 p-5 text-destructive">
            <div className="flex items-center gap-2">
              <XCircle className="h-5 w-5" />
              <p className="font-semibold">{error}</p>
            </div>
          </div>
        )}
        {!isLoading && !error && attempts.length === 0 && (
          <div className={cn(CARD, 'p-12 text-center')}>
            <FileText className="mx-auto mb-4 h-16 w-16 text-muted-foreground/30" />
            <p className="mb-2 text-xl font-semibold text-foreground">No submissions found</p>
            <p className="text-sm text-muted-foreground">
              {searchQuery
                ? 'No submissions match your search criteria.'
                : 'No students have attempted this exam yet.'}
            </p>
          </div>
        )}

        {!isLoading && !error && attempts.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {attempts.map((attempt) => {
              const scorePercentage = getScorePercentage(attempt.score, attempt.maxScore);
              const scoreColor = getScoreColor(scorePercentage);

              return (
                <div
                  key={attempt.id}
                  className={cn(
                    CARD,
                    'group overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_4px_14px_rgba(16,24,40,0.12)]',
                  )}
                >
                  {/* Card Header */}
                  <div className="bg-muted/40 p-5">
                    <div className="mb-3 flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bold text-foreground">
                              {attempt.student.name}
                            </p>
                            <p className="truncate text-sm text-muted-foreground">
                              {attempt.student.email}
                            </p>
                          </div>
                        </div>
                        <div className="ml-6 flex items-center gap-2">
                          {attempt.student.reg_no && (
                            <p className="text-xs font-medium text-muted-foreground">
                              Reg: {attempt.student.reg_no}
                            </p>
                          )}
                          {attempt.attemptNo && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-info/10 px-2 py-0.5 text-xs font-bold text-info">
                              Attempt #{attempt.attemptNo}
                            </span>
                          )}
                        </div>
                      </div>
                      {getStatusBadge(attempt.status)}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="space-y-4 p-5">
                    {/* Score Section */}
                    <div>
                      {attempt.score !== null && attempt.maxScore !== null ? (
                        <>
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-sm font-semibold text-foreground/70">Score</span>
                            <span className="text-lg font-bold text-foreground">
                              {Math.round(
                                typeof attempt.score === 'string'
                                  ? parseFloat(attempt.score)
                                  : attempt.score || 0,
                              )}{' '}
                              /{' '}
                              {Math.round(
                                typeof attempt.maxScore === 'string'
                                  ? parseFloat(attempt.maxScore)
                                  : attempt.maxScore || 1,
                              )}
                            </span>
                          </div>
                          <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={`flex h-3 items-center justify-end rounded-full bg-gradient-to-r pr-2 ${scoreColor} transition-all duration-500`}
                              style={{ width: `${Math.max(scorePercentage, 5)}%` }}
                            >
                              {scorePercentage > 15 && (
                                <span className="text-xs font-bold text-white">
                                  {scorePercentage}%
                                </span>
                              )}
                            </div>
                          </div>
                          {scorePercentage <= 15 && (
                            <p className="ml-2 mt-1 text-xs font-semibold text-muted-foreground">
                              {scorePercentage}%
                            </p>
                          )}
                        </>
                      ) : (
                        <div className="py-3 text-center">
                          <p className="text-sm font-medium text-muted-foreground">
                            Not graded yet
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Timeline */}
                    <div className="space-y-2 rounded-xl bg-muted/40 p-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Started:</span>
                        <span className="ml-auto font-medium text-foreground">
                          {formatDate(attempt.startedAt)}
                        </span>
                      </div>
                      {attempt.submittedAt && (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-success" />
                          <span className="text-muted-foreground">Submitted:</span>
                          <span className="ml-auto font-medium text-foreground">
                            {formatDate(attempt.submittedAt)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex flex-col gap-2 bg-muted/30 p-5">
                    <div className="flex gap-2">
                      <Link
                        href={`/admin/exams/${examId}/submissions/${attempt.id}`}
                        className="flex-1"
                      >
                        <Button className="w-full rounded-xl bg-primary py-2.5 text-primary-foreground transition-colors hover:bg-primary/90">
                          <Eye className="mr-2 h-4 w-4" />
                          View
                        </Button>
                      </Link>
                      <Link href={`/admin/attempts/${attempt.id}/grade`} className="flex-1">
                        <Button className="w-full rounded-xl bg-primary/10 py-2.5 text-primary transition-colors hover:bg-primary/20">
                          Grade
                        </Button>
                      </Link>
                    </div>

                    {/* Admin Actions: Resume / Reattempt */}
                    <div className="flex gap-2 pt-1">
                      <Button
                        onClick={async () => {
                          if (
                            !confirm(
                              'Resume this exam? The timer will continue from where it left off.',
                            )
                          )
                            return;
                          try {
                            await api.post('/admin/attempts/resume', {
                              examId,
                              studentIds: [attempt.student.id],
                            });
                            toast.success('Exam resumed successfully');
                            fetchAttempts();
                          } catch (e: any) {
                            toast.error(e.response?.data?.message || 'Failed to resume');
                          }
                        }}
                        variant="ghost"
                        className="flex-1 rounded-xl bg-warning/10 text-warning hover:bg-warning/20"
                      >
                        <Play className="mr-2 h-4 w-4" />
                        Resume
                      </Button>

                      <Button
                        onClick={async () => {
                          if (
                            !confirm(
                              'Reset this attempt? The student will be able to start fresh (ALL DATA WILL BE DELETED).',
                            )
                          )
                            return;
                          try {
                            await api.post('/admin/attempts/reset', {
                              examId,
                              studentIds: [attempt.student.id],
                            });
                            toast.success('Attempt reset successfully');
                            fetchAttempts();
                          } catch (e: any) {
                            toast.error(e.response?.data?.message || 'Failed to reset');
                          }
                        }}
                        variant="ghost"
                        className="flex-1 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20"
                      >
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Reattempt
                      </Button>

                      <Button
                        onClick={async () => {
                          if (
                            !confirm(
                              'Re-evaluate this attempt? This will re-grade all coding/MCQ/SQL questions.',
                            )
                          )
                            return;
                          try {
                            await api.post(`/admin/attempts/${attempt.id}/re-evaluate`);
                            toast.success('Re-evaluation started');
                            fetchAttempts();
                          } catch (e: any) {
                            toast.error(e.response?.data?.message || 'Failed to re-evaluate');
                          }
                        }}
                        variant="ghost"
                        className="flex-1 rounded-xl bg-info/10 text-info hover:bg-info/20"
                      >
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Re-eval
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="mt-6 flex flex-col items-center justify-between gap-4 pt-2 sm:flex-row">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">
              Showing page <span className="font-bold text-foreground">{meta.page}</span> of{' '}
              <span className="font-bold text-foreground">{meta.totalPages}</span>
            </span>
            <span className="text-muted-foreground/50">•</span>
            <span className="text-muted-foreground">{meta.totalCount} total submissions</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="flex items-center gap-2 rounded-xl bg-muted px-4 py-2 text-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="rounded-xl bg-muted px-4 py-2">
              <span className="text-sm font-bold text-foreground">
                {currentPage} / {meta.totalPages}
              </span>
            </div>
            <Button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === (meta?.totalPages || 1)}
              className="flex items-center gap-2 rounded-xl bg-muted px-4 py-2 text-foreground transition-colors hover:bg-muted/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
