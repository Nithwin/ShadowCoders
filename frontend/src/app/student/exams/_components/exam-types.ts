/** Exam summary returned by the student exams list endpoint. */
export type Exam = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  durationMins: number;
  status: string;
  maxAttempts?: number | null;
  hasAttempt?: boolean;
  attemptId?: string | null;
  attemptStatus?: string | null;
  attemptCount?: number;
  latestScore?: number | null;
  latestMaxScore?: number | null;
  enableProctoring?: boolean;
};

/** Pagination metadata returned alongside the exam list. */
export type ApiMeta = {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

/** Paginated exam response envelope. */
export type ApiResponse = {
  data: Exam[];
  meta: ApiMeta;
};

/** Tabs used to filter the exam list by availability. */
export const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'LIVE', label: 'Live' },
  { key: 'COMPLETED', label: 'Completed' },
] as const;

/** Filter key accepted by the exam list endpoint. */
export type Filter = (typeof FILTERS)[number]['key'];
