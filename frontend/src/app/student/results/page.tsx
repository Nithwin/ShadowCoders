'use client';

import { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, Clock, Eye, FileText, Loader2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { PageHeader } from '@/components/ui/page-header';
import { FilterToolbar } from '@/components/ui/filter-toolbar';
import {
  formatResultDate,
  formatScore,
  getScoreColor,
  getScorePercentage,
} from '@/features/student/utils/results';

type Attempt = {
  id: string;
  exam: {
    id: string;
    title: string;
  };
  status: string;
  score: number | string | null;
  maxScore: number | string | null;
  startedAt: string;
  submittedAt: string | null;
};

/**
 * Results index listing every attempt with an optional exam filter and
 * aggregate score statistics.
 *
 * @returns The student results page.
 */
export default function StudentResultsPage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');

  useEffect(() => {
    fetchResults();
  }, []);

  const fetchResults = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get('/student/attempts');
      setAttempts(res.data);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching results:', err);
      }
      setError(error.response?.data?.error?.message || 'Failed to fetch results.');
    } finally {
      setIsLoading(false);
    }
  };

  const uniqueExams = useMemo(() => {
    const examMap = new Map<string, { id: string; title: string }>();
    attempts.forEach((attempt) => {
      if (!examMap.has(attempt.exam.id)) {
        examMap.set(attempt.exam.id, {
          id: attempt.exam.id,
          title: attempt.exam.title,
        });
      }
    });
    return Array.from(examMap.values());
  }, [attempts]);

  const filteredAttempts = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    return attempts.filter((attempt) => {
      const matchesExam = selectedExamId === 'all' || attempt.exam.id === selectedExamId;
      const matchesSearch = !query || attempt.exam.title.toLowerCase().includes(query);
      return matchesExam && matchesSearch;
    });
  }, [attempts, selectedExamId, searchInput]);

  const stats = useMemo(() => {
    const submittedAttempts = filteredAttempts.filter(
      (a) => a.status === 'SUBMITTED' && a.score !== null && a.maxScore !== null,
    );
    const totalAttempts = filteredAttempts.length;
    const avgScore =
      submittedAttempts.length > 0
        ? submittedAttempts.reduce((sum, a) => sum + getScorePercentage(a.score, a.maxScore), 0) /
          submittedAttempts.length
        : 0;
    const highestScore =
      submittedAttempts.length > 0
        ? Math.max(...submittedAttempts.map((a) => getScorePercentage(a.score, a.maxScore)))
        : 0;
    const passedAttempts = submittedAttempts.filter(
      (a) => getScorePercentage(a.score, a.maxScore) >= 60,
    ).length;

    return {
      totalAttempts,
      avgScore,
      highestScore,
      passedAttempts,
      submittedAttempts: submittedAttempts.length,
    };
  }, [filteredAttempts]);

  return (
    <div className="space-y-5 text-foreground">
      <PageHeader
        className="border-b border-border pb-5"
        title="My results"
        description="Review scores, attempt history, and exam performance."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total attempts', value: stats.totalAttempts },
          {
            label: 'Average score',
            value: `${isNaN(stats.avgScore) ? 0 : stats.avgScore.toFixed(1)}%`,
            accent: true,
          },
          { label: 'Highest score', value: `${stats.highestScore}%` },
          {
            label: 'Passed',
            value: `${stats.passedAttempts}/${stats.submittedAttempts}`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl bg-card px-4 py-4 shadow-[0_1px_2px_rgba(27,36,48,0.04)]"
          >
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {card.label}
            </span>
            <span
              className={`mt-1 block font-heading text-[26px] font-bold leading-none tracking-tight ${
                card.accent ? 'text-primary' : 'text-foreground'
              }`}
            >
              {card.value}
            </span>
          </div>
        ))}
      </div>

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Search by exam title..."
        hasActiveFilters={selectedExamId !== 'all' || Boolean(searchInput)}
        onReset={() => {
          setSearchInput('');
          setSelectedExamId('all');
        }}
      >
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <span>Exam:</span>
          <select
            value={selectedExamId}
            onChange={(event) => setSelectedExamId(event.target.value)}
            className="h-9 max-w-64 rounded-lg border border-border bg-background/50 px-2.5 text-[12px] font-medium text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All exams</option>
            {uniqueExams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.title}
              </option>
            ))}
          </select>
        </div>
      </FilterToolbar>

      <div>
        {isLoading && (
          <div className="flex items-center justify-center rounded-2xl bg-card py-16 text-muted-foreground">
            <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-foreground" />
            <p className="text-lg font-medium">Loading results...</p>
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-destructive/10 px-4 py-3 text-destructive">
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5" />
              <p className="font-semibold">{error}</p>
            </div>
          </div>
        )}
        {!isLoading && !error && attempts.length === 0 && (
          <div className="rounded-2xl bg-card px-6 py-14 text-center">
            <FileText className="w-20 h-20 mx-auto mb-4 text-foreground/30" />
            <p className="text-xl font-semibold text-foreground mb-2">No results yet</p>
            <p className="text-sm text-foreground/60">Complete an exam to see your results here.</p>
          </div>
        )}

        {!isLoading && !error && attempts.length > 0 && filteredAttempts.length === 0 && (
          <div className="rounded-2xl bg-card px-6 py-14 text-center">
            <FileText className="w-20 h-20 mx-auto mb-4 text-foreground/30" />
            <p className="text-xl font-semibold text-foreground mb-2">
              No results for selected exam
            </p>
            <p className="text-sm text-foreground/60">
              Try selecting a different exam from the dropdown.
            </p>
          </div>
        )}

        {!isLoading && !error && attempts.length > 0 && filteredAttempts.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {filteredAttempts.map((attempt) => {
              const percentage = getScorePercentage(attempt.score, attempt.maxScore);
              const scoreColor = getScoreColor(percentage);

              return (
                <div
                  key={attempt.id}
                  className="group overflow-hidden rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] transition-shadow hover:shadow-[0_8px_24px_rgba(27,36,48,0.08)]"
                >
                  <div className="p-5 pb-3">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <h3 className="truncate font-heading text-xl font-semibold text-foreground">
                            {attempt.exam.title}
                          </h3>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                              attempt.status === 'SUBMITTED'
                                ? 'bg-muted text-muted-foreground'
                                : 'bg-warning text-warning-foreground'
                            }`}
                          >
                            {attempt.status === 'SUBMITTED' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {attempt.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-4 space-y-3">
                    {attempt.score !== null && attempt.maxScore !== null ? (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-semibold text-foreground/70">Score</span>
                          <span className="text-2xl font-bold text-foreground">
                            {formatScore(attempt.score)} / {formatScore(attempt.maxScore)}
                          </span>
                        </div>
                        <div className="w-full bg-primary/10 rounded-full h-3 overflow-hidden shadow-inner">
                          <div
                            className={`h-3 rounded-full bg-linear-to-r ${scoreColor} transition-all duration-500 flex items-center justify-end pr-2`}
                            style={{ width: `${Math.max(percentage, 5)}%` }}
                          >
                            {percentage > 15 && (
                              <span className="text-white text-xs font-bold">{percentage}%</span>
                            )}
                          </div>
                        </div>
                        {percentage <= 15 && (
                          <p className="text-xs font-semibold mt-1 text-foreground/60 ml-2">
                            {percentage}%
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-3">
                        <p className="text-sm font-medium text-foreground/60">Not graded yet</p>
                      </div>
                    )}

                    <div className="space-y-2 rounded-xl bg-muted/40 px-3.5 py-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-foreground/50" />
                        <span className="text-foreground/70">Started:</span>
                        <span className="text-foreground font-medium ml-auto">
                          {formatResultDate(attempt.startedAt)}
                        </span>
                      </div>
                      {attempt.submittedAt && (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                          <span className="text-foreground/70">Submitted:</span>
                          <span className="text-foreground font-medium ml-auto">
                            {formatResultDate(attempt.submittedAt)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <Link href={`/student/attempts/${attempt.id}/results`} className="block">
                      <button className="w-full rounded-lg bg-[#24343c] px-4 py-2.5 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d] flex items-center justify-center gap-1.5">
                        <Eye className="w-5 h-5" />
                        View Details
                      </button>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
