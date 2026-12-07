'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useParams } from 'next/navigation';
import { ArrowLeft, AlertCircle, Clock, Loader2, Lock } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { QType } from '@/types';
import { useToastNotification } from '@/providers/toast-context';
import { ProctoringViolationSummary } from '@/features/student/components/proctoring-violation-summary';
import { PerformanceChart } from '@/features/student/components/performance-chart';
import {
  formatResultDate,
  getPerformanceMessage,
  getScorePercentage,
  type AttemptResults,
} from '@/features/student/utils/results';
import { ResultsHero } from './_components/results-hero';
import { LeaderboardPanel, LeaderboardToggle } from './_components/leaderboard-panel';
import { QuestionReview } from './_components/question-review';
import { PageTitle } from '@/components/ui/page-title';

/**
 * Results view for a single attempt. Scores are recalculated from the response
 * rows because the stored attempt score can be stale after an admin override,
 * and essay attempts stay locked until every essay has been graded.
 *
 * @returns The attempt results page.
 */
export default function ExamResultsPage() {
  const params = useParams();
  const toast = useToastNotification();
  const attemptId = params?.attemptId as string;

  const [results, setResults] = useState<AttemptResults | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<any>(null);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const fetchResults = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get(`/student/attempts/${attemptId}/results`);
      if (res.data?.exam?.questions) {
        res.data.exam.questions.sort((a: any, b: any) => a.order - b.order);
      }

      // The stored score can lag behind admin grade overrides, so rebuild it
      // from the response rows before rendering.
      if (res.data?.responses && Array.isArray(res.data.responses)) {
        const calculatedScore = res.data.responses.reduce((sum: number, response: any) => {
          const earnedPoints =
            typeof response.earnedPoints === 'string'
              ? parseFloat(response.earnedPoints)
              : response.earnedPoints || 0;
          return sum + earnedPoints;
        }, 0);

        res.data.score = calculatedScore;
      }

      // Keep results locked while any essay response has a strict null score,
      // which means manual grading has not completed yet.
      if (res.data?.exam?.questions) {
        const essayQuestions = res.data.exam.questions.filter((q: any) => q.type === QType.ESSAY);
        if (essayQuestions.length > 0) {
          const hasUngradedEssay = essayQuestions.some((q: any) => {
            const response = res.data.responses.find((r: any) => r.questionId === q.id);
            return response && response.earnedPoints === null;
          });

          if (hasUngradedEssay) {
            res.data.isLocked = true;
            res.data.message =
              'Your assessment has been submitted. Your score will be released shortly after manual grading.';
          }
        }
      }

      setResults(res.data);

      const percentage = getScorePercentage(res.data.score, res.data.maxScore);
      if (percentage >= 80) {
        setTimeout(() => setShowConfetti(true), 500);
      }
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { error?: { message?: string }; message?: string } };
      };
      console.error(err);
      setError(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Failed to load results.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!attemptId) return;
    fetchResults();
    setLeaderboard(null);
    setShowLeaderboard(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId]);

  const fetchLeaderboard = async () => {
    if (!results?.exam?.id) return;

    setIsLoadingLeaderboard(true);
    try {
      const res = await api.get(`/student/exams/${results.exam.id}/leaderboard`);
      setLeaderboard(res.data);
    } catch (err: unknown) {
      console.error('Error fetching leaderboard:', err);
      toast.error('Failed to load leaderboard.');
    } finally {
      setIsLoadingLeaderboard(false);
    }
  };

  useEffect(() => {
    if (showLeaderboard && results?.exam?.id && !leaderboard && !isLoadingLeaderboard) {
      fetchLeaderboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLeaderboard, results?.exam?.id]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-12 h-12 animate-spin text-muted-foreground mb-4" />
        <span className="text-lg font-medium text-muted-foreground">Loading results...</span>
      </div>
    );
  }

  if (error && !results) {
    return (
      <div className="max-w-6xl mx-auto py-8 px-4">
        <Link
          href="/student/exams"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Exams
        </Link>
        <div className="p-8 bg-red-50 border border-red-200 rounded-xl flex items-center gap-6 text-red-800">
          <AlertCircle className="w-8 h-8" />
          <div>
            <h3 className="font-bold text-xl mb-1">Error Loading Results</h3>
            <p className="text-red-700">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!results) return null;

  const percentage = getScorePercentage(results.score, results.maxScore);
  const performanceMessage = getPerformanceMessage(percentage);

  return (
    <div className="min-h-screen bg-muted pb-16">
      <div className="bg-secondary border-b border-border shadow-sm">
        <div className="max-w-6xl mx-auto py-8 px-6">
          <Link
            href="/student/exams"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground mb-4 transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            Back to Exams
          </Link>

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <PageTitle className="mb-2">{results.exam.title}</PageTitle>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="w-4 h-4" />
                <span>
                  Submitted {results.submittedAt ? formatResultDate(results.submittedAt) : 'N/A'}
                </span>
              </div>
            </div>

            <button
              onClick={fetchResults}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-foreground bg-secondary border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <svg
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 mt-8">
        {results.isLocked ? (
          <div className="flex flex-col items-center justify-center py-24 bg-secondary rounded-xl border border-border shadow-sm text-center">
            <div className="bg-muted p-8 rounded-full mb-8">
              <Lock className="w-16 h-16 text-muted-foreground" />
            </div>
            <h2 className="text-3xl font-bold text-foreground mb-4">Results Locked</h2>
            <p className="text-lg text-muted-foreground max-w-lg mx-auto mb-10">
              {results.message ||
                'The results for this exam have not been released yet. Please check back later.'}
            </p>
            <Link href="/student/exams">
              <Button className="px-8 py-3 text-base">Return to Dashboard</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            <ResultsHero
              results={results}
              percentage={percentage}
              performanceMessage={performanceMessage}
              showConfetti={showConfetti}
            />

            {results.responses && results.responses.length > 0 && (
              <PerformanceChart responses={results.responses} maxScore={results.maxScore} />
            )}

            {results.rank !== null && results.rank !== undefined && (
              <LeaderboardToggle
                showLeaderboard={showLeaderboard}
                onToggle={() => setShowLeaderboard(!showLeaderboard)}
              />
            )}

            <div className="mt-6">
              <ProctoringViolationSummary attemptId={attemptId} />
            </div>

            {showLeaderboard && leaderboard && (
              <LeaderboardPanel leaderboard={leaderboard} isLoading={isLoadingLeaderboard} />
            )}

            <QuestionReview
              questions={results.exam.questions || []}
              responses={results.responses}
            />
          </div>
        )}
      </div>
    </div>
  );
}
