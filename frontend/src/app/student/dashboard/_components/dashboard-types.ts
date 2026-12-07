/** Attempt row used by the dashboard charts and recent-activity list. */
export type DashboardAttempt = {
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

/** Aggregated headline statistics for the dashboard cards. */
export type DashboardStats = {
  totalExams: number;
  avgScore: number;
  highestScore: number;
  totalAttempts: number;
};

/** One point in the score-trend area chart. */
export type ScoreTrendPoint = {
  name: string;
  score: number;
  date: string;
};

/** One bar in the performance-by-exam chart. */
export type ExamPerformance = {
  name: string;
  score: number;
  count: number;
};

/** One slice in the grade-distribution pie chart. */
export type GradeDistribution = {
  name: string;
  value: number;
  fullName: string;
};
