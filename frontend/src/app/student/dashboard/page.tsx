'use client';

import { useState, useEffect, useMemo } from 'react';
import { api } from '@/lib/api';
import { Loader2, XCircle } from 'lucide-react';
import { DashboardStatsCards } from './_components/dashboard-stats';
import { ScoreTrendChart } from './_components/score-trend-chart';
import { GradeDistributionChart } from './_components/grade-distribution-chart';
import { PerformanceByExamChart } from './_components/performance-by-exam-chart';
import { RecentActivity } from './_components/recent-activity';
import {
  type DashboardAttempt,
  type ExamPerformance,
  type GradeDistribution,
  type ScoreTrendPoint,
} from './_components/dashboard-types';

/**
 * Student performance dashboard. Derives headline stats, score trend, grade
 * distribution, per-exam averages, and recent activity from the attempt list.
 *
 * @returns The dashboard page.
 */
export default function StudentDashboard() {
  const [attempts, setAttempts] = useState<DashboardAttempt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const attemptsRes = await api.get<DashboardAttempt[]>('/student/attempts');
        setAttempts(attemptsRes.data);
      } catch (err: unknown) {
        const error = err as { response?: { data?: { error?: { message?: string } } } };
        if (process.env.NODE_ENV === 'development') {
          console.error('Error fetching dashboard data:', err);
        }
        setError(error.response?.data?.error?.message || 'Failed to fetch performance data.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  const formatScore = (score: number | string | null): number => {
    if (score === null || score === undefined) return 0;
    const num = typeof score === 'string' ? parseFloat(score) : Number(score);
    return isNaN(num) ? 0 : num;
  };

  const getScorePercentage = (
    score: number | string | null,
    maxScore: number | string | null,
  ): number => {
    const scoreNum = formatScore(score);
    const maxScoreNum = formatScore(maxScore);
    if (!scoreNum || !maxScoreNum) return 0;
    return Math.round((scoreNum / maxScoreNum) * 100);
  };

  const stats = useMemo(() => {
    const submittedAttempts = attempts.filter(
      (a) => a.status === 'SUBMITTED' && a.score !== null && a.maxScore !== null,
    );
    const totalExams = submittedAttempts.length;
    const avgScore =
      submittedAttempts.length > 0
        ? submittedAttempts.reduce((sum, a) => sum + getScorePercentage(a.score, a.maxScore), 0) /
          submittedAttempts.length
        : 0;
    const highestScore =
      submittedAttempts.length > 0
        ? Math.max(...submittedAttempts.map((a) => getScorePercentage(a.score, a.maxScore)))
        : 0;
    const totalAttempts = attempts.length;

    return {
      totalExams,
      avgScore: Math.round(avgScore),
      highestScore,
      totalAttempts,
    };
  }, [attempts]);

  const scoreTrendData = useMemo<ScoreTrendPoint[]>(() => {
    const submittedAttempts = attempts
      .filter((a) => a.status === 'SUBMITTED' && a.score !== null && a.maxScore !== null)
      .sort(
        (a, b) =>
          new Date(a.submittedAt || a.startedAt).getTime() -
          new Date(b.submittedAt || b.startedAt).getTime(),
      );

    return submittedAttempts.map((attempt, index) => ({
      name: `Exam ${index + 1}`,
      score: getScorePercentage(attempt.score, attempt.maxScore),
      date: new Date(attempt.submittedAt || attempt.startedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
    }));
  }, [attempts]);

  const performanceByExam = useMemo<ExamPerformance[]>(() => {
    const examMap = new Map<string, { name: string; score: number; count: number }>();

    attempts
      .filter((a) => a.status === 'SUBMITTED' && a.score !== null && a.maxScore !== null)
      .forEach((attempt) => {
        const examId = attempt.exam.id;
        const examTitle =
          attempt.exam.title.length > 20
            ? attempt.exam.title.substring(0, 20) + '...'
            : attempt.exam.title;
        const score = getScorePercentage(attempt.score, attempt.maxScore);

        if (examMap.has(examId)) {
          const existing = examMap.get(examId)!;
          existing.score = (existing.score * existing.count + score) / (existing.count + 1);
          existing.count += 1;
        } else {
          examMap.set(examId, { name: examTitle, score, count: 1 });
        }
      });

    return Array.from(examMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [attempts]);

  const gradeDistribution = useMemo<GradeDistribution[]>(() => {
    const submittedAttempts = attempts.filter(
      (a) => a.status === 'SUBMITTED' && a.score !== null && a.maxScore !== null,
    );
    const distribution = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      F: 0,
    };

    const gradeRanges = {
      A: '90-100',
      B: '80-89',
      C: '70-79',
      D: '60-69',
      F: '<60',
    };

    submittedAttempts.forEach((attempt) => {
      const percentage = getScorePercentage(attempt.score, attempt.maxScore);
      if (percentage >= 90) distribution['A']++;
      else if (percentage >= 80) distribution['B']++;
      else if (percentage >= 70) distribution['C']++;
      else if (percentage >= 60) distribution['D']++;
      else distribution['F']++;
    });

    return Object.entries(distribution).map(([name, value]) => ({
      name,
      value,
      fullName: `${name} (${gradeRanges[name as keyof typeof gradeRanges]})`,
    }));
  }, [attempts]);

  const recentActivity = useMemo(() => {
    return attempts
      .filter((a) => a.status === 'SUBMITTED')
      .sort(
        (a, b) =>
          new Date(b.submittedAt || b.startedAt).getTime() -
          new Date(a.submittedAt || a.startedAt).getTime(),
      )
      .slice(0, 5);
  }, [attempts]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-lg font-medium text-primary/70">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 text-primary">
        <div className="p-6 bg-red-50 border-2 border-red-200 rounded-xl text-red-800 shadow-lg">
          <div className="flex items-center gap-2">
            <XCircle className="w-5 h-5" />
            <p className="font-semibold">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="text-primary min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="mb-8">
        <div className="mb-6">
          <h1 className="text-5xl font-bold font-alan-sans mb-3 bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            My Dashboard
          </h1>
          <p className="text-lg text-primary/70 font-medium">Track your performance and progress</p>
        </div>

        <DashboardStatsCards stats={stats} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <ScoreTrendChart data={scoreTrendData} />
        <GradeDistributionChart data={gradeDistribution} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PerformanceByExamChart data={performanceByExam} />
        <RecentActivity
          attempts={recentActivity}
          formatScore={formatScore}
          getScorePercentage={getScorePercentage}
        />
      </div>
    </div>
  );
}
