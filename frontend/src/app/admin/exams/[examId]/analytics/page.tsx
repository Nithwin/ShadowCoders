'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/providers/auth-context';
import {
  BarChart3,
  TrendingUp,
  Clock,
  Award,
  Target,
  Users,
  FileText,
  AlertCircle,
  Download,
  Loader2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';

type AnalyticsData = {
  statistics: {
    exam: {
      id: string;
      title: string;
      durationMins: number;
      startAt: string;
      endAt: string;
    };
    totalAttempts: number;
    submittedAttempts: number;
    totalQuestions: number;
    averageScore: number;
    averagePercentage: number;
    highestScore: number;
    lowestScore: number;
    averageTimeSpent: number;
    completionRate: number;
  };
  questionMetrics: Array<{
    questionId: string;
    questionOrder: number;
    questionPrompt: string;
    questionType: string;
    totalPoints: number;
    totalAttempts: number;
    averageScore: number;
    averagePercentage: number;
    passRate: number;
    averageTimeSpent: number;
    difficulty: number | null;
    discriminationIndex: number | null;
  }>;
  performanceTrends: Array<{
    attemptNumber: number;
    studentId: string;
    studentName: string;
    studentRegNo: string | null;
    score: number;
    maxScore: number;
    percentage: number;
    submittedAt: string;
  }>;
  timeAnalysis: Array<{
    questionId: string;
    questionOrder: number;
    questionType: string;
    averageTimeSpent: number;
    minTimeSpent: number;
    maxTimeSpent: number;
    medianTimeSpent: number;
    totalResponses: number;
  }>;
};

/**
 * Per-exam analytics page with score trends, question difficulty and timing
 * charts plus a per-question performance table.
 *
 * @returns The exam analytics page.
 */
export default function ExamAnalyticsPage() {
  useAuth();
  const params = useParams();
  const examId = params?.examId as string;

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (examId) {
      fetchAnalytics();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.get<AnalyticsData>(`/admin/exams/${examId}/analytics`);
      setAnalytics(res.data);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: { message?: string } } } };
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching analytics:', err);
      }
      setError(error.response?.data?.error?.message || 'Failed to fetch analytics data.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    return `${mins}m ${secs}s`;
  };

  const difficultyHeatMapData = useMemo(() => {
    if (!analytics?.questionMetrics) return [];
    return analytics.questionMetrics
      .filter((q) => q.difficulty !== null)
      .map((q) => ({
        question: `Q${q.questionOrder}`,
        difficulty: q.difficulty!,
        passRate: q.passRate,
        discrimination: q.discriminationIndex || 0,
      }))
      .sort((a, b) => a.question.localeCompare(b.question));
  }, [analytics]);

  const performanceTrendsData = useMemo(() => {
    if (!analytics?.performanceTrends) return [];
    return analytics.performanceTrends.map((trend, index) => ({
      attempt: `#${index + 1}`,
      percentage: trend.percentage,
      score: trend.score,
      date: new Date(trend.submittedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
    }));
  }, [analytics]);

  const timeSpentData = useMemo(() => {
    if (!analytics?.timeAnalysis) return [];
    return analytics.timeAnalysis
      .sort((a, b) => a.questionOrder - b.questionOrder)
      .map((q) => ({
        question: `Q${q.questionOrder}`,
        average: q.averageTimeSpent,
        median: q.medianTimeSpent,
        min: q.minTimeSpent,
        max: q.maxTimeSpent,
      }));
  }, [analytics]);

  const questionTypeDistribution = useMemo(() => {
    if (!analytics?.questionMetrics) return [];
    const typeCount: Record<string, number> = {};
    analytics.questionMetrics.forEach((q) => {
      typeCount[q.questionType] = (typeCount[q.questionType] || 0) + 1;
    });
    return Object.entries(typeCount).map(([type, count]) => ({ type, count }));
  }, [analytics]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl bg-card py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2.5 text-[13px] text-muted-foreground">Loading analytics...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-destructive/10 px-4 py-3 text-destructive">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          <p className="text-[12px] font-semibold">Could not load analytics</p>
        </div>
        <p className="mt-0.5 text-[12px] opacity-90">{error}</p>
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  const stats = analytics.statistics;

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#24343c] px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-[#1b272d]"
        >
          <Download className="h-3.5 w-3.5" />
          Export report
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] px-4 py-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Submissions
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-foreground">
            {stats.submittedAttempts}
          </span>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            {stats.totalAttempts} total attempts
          </span>
        </div>
        <div className="rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] px-4 py-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Average score
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-primary">
            {stats.averagePercentage.toFixed(1)}%
          </span>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            High {stats.highestScore.toFixed(0)} pts
          </span>
        </div>
        <div className="rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] px-4 py-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Completion
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-foreground">
            {stats.completionRate.toFixed(1)}%
          </span>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            {stats.totalQuestions} questions
          </span>
        </div>
        <div className="rounded-2xl bg-card shadow-[0_1px_2px_rgba(27,36,48,0.04)] px-4 py-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Avg time
          </span>
          <span className="mt-1 block font-heading text-[26px] font-bold leading-none text-foreground">
            {formatTime(stats.averageTimeSpent)}
          </span>
          <span className="mt-1 block text-[11px] text-muted-foreground">
            {stats.exam.durationMins} min duration
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            <h2 className="text-[13px] font-semibold text-foreground">Performance trends</h2>
          </div>
          {performanceTrendsData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={performanceTrendsData}>
                <defs>
                  <linearGradient id="colorPercentage" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
                <XAxis dataKey="attempt" stroke="var(--muted-foreground)" fontSize={12} />
                <YAxis stroke="var(--muted-foreground)" fontSize={12} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                  }}
                  labelStyle={{ color: 'var(--foreground)' }}
                  formatter={(value) => [`${Number(value ?? 0).toFixed(1)}%`, 'Score']}
                />
                <Area
                  type="monotone"
                  dataKey="percentage"
                  stroke="var(--primary)"
                  fillOpacity={1}
                  fill="url(#colorPercentage)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-foreground/50">
              <p>No performance data available</p>
            </div>
          )}
        </div>

        {/* Question Difficulty & Discrimination */}
        <div className="rounded-2xl bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h2 className="text-[13px] font-semibold text-foreground">
              Question difficulty &amp; discrimination
            </h2>
          </div>
          {difficultyHeatMapData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={difficultyHeatMapData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
                <XAxis dataKey="question" stroke="var(--muted-foreground)" fontSize={12} />
                <YAxis
                  yAxisId="left"
                  stroke="var(--muted-foreground)"
                  fontSize={12}
                  domain={[0, 1]}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="var(--muted-foreground)"
                  fontSize={12}
                  domain={[-1, 1]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--card)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                  }}
                  labelStyle={{ color: 'var(--foreground)' }}
                  formatter={(value, name) => {
                    const v = Number(value ?? 0);
                    if (name === 'difficulty') return [v.toFixed(3), 'Difficulty (p-value)'];
                    if (name === 'discrimination') return [v.toFixed(3), 'Discrimination Index'];
                    return [v, name];
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="difficulty"
                  fill="var(--primary)"
                  name="Difficulty"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="discrimination"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="Discrimination"
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-foreground/50">
              <p>No question data available</p>
            </div>
          )}
        </div>
      </div>

      {/* Time Spent Analysis */}
      <div className="rounded-2xl bg-card p-5 mb-5">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-foreground" />
          <h2 className="text-xl font-semibold text-foreground">Time Spent per Question</h2>
        </div>
        {timeSpentData.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={timeSpentData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
              <XAxis dataKey="question" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis stroke="var(--muted-foreground)" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                }}
                labelStyle={{ color: 'var(--foreground)' }}
                formatter={(value) => formatTime(Number(value ?? 0))}
              />
              <Legend />
              <Bar dataKey="average" fill="var(--primary)" name="Average" radius={[4, 4, 0, 0]} />
              <Bar dataKey="median" fill="var(--warning)" name="Median" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-foreground/50">
            <p>No time data available</p>
          </div>
        )}
      </div>

      {/* Question Performance Table */}
      <div className="rounded-2xl bg-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-foreground" />
          <h2 className="text-xl font-semibold text-foreground">Question Performance Details</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-primary/10">
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Question
                </th>
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Type
                </th>
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Difficulty
                </th>
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Discrimination
                </th>
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Pass Rate
                </th>
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Avg Score
                </th>
                <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider text-foreground/60">
                  Avg Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/10">
              {analytics.questionMetrics.map((q) => (
                <tr key={q.questionId} className="hover:bg-primary/5">
                  <td className="p-3">
                    <div className="font-medium">Q{q.questionOrder}</div>
                    <div className="text-xs text-foreground/50 truncate max-w-xs">
                      {q.questionPrompt}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-1 rounded-full text-xs bg-primary/10 text-foreground">
                      {q.questionType}
                    </span>
                  </td>
                  <td className="p-3">
                    {q.difficulty !== null ? (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-primary/10 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full ${
                              q.difficulty > 0.7
                                ? 'bg-primary'
                                : q.difficulty > 0.4
                                  ? 'bg-yellow-500'
                                  : 'bg-red-500'
                            }`}
                            style={{ width: `${q.difficulty * 100}%` }}
                          />
                        </div>
                        <span className="text-xs text-foreground/70 w-12 text-right">
                          {(q.difficulty * 100).toFixed(0)}%
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-foreground/50">N/A</span>
                    )}
                  </td>
                  <td className="p-3">
                    {q.discriminationIndex !== null ? (
                      <span
                        className={`text-xs font-medium ${
                          q.discriminationIndex > 0.3
                            ? 'text-primary'
                            : q.discriminationIndex > 0.1
                              ? 'text-warning'
                              : 'text-destructive'
                        }`}
                      >
                        {q.discriminationIndex.toFixed(3)}
                      </span>
                    ) : (
                      <span className="text-xs text-foreground/50">N/A</span>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-primary/10 rounded-full h-2 overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${q.passRate}%` }} />
                      </div>
                      <span className="text-xs text-foreground/70 w-12 text-right">
                        {q.passRate.toFixed(0)}%
                      </span>
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="text-sm text-foreground">
                      {q.averageScore.toFixed(2)} / {q.totalPoints}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="text-xs text-foreground/70">
                      {formatTime(q.averageTimeSpent)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
