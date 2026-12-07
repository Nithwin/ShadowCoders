/** Full exam detail returned by the student exam endpoint. */
export type ExamDetail = {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  durationMins: number;
  status: string;
  hasAttempt?: boolean;
  attemptId?: string | null;
  attemptStatus?: string | null;
  hasSpeakingQuestions?: boolean;
  questionTypes?: string[];
  maxAttempts?: number | null;
  attemptCount?: number;
  mode?: 'STANDARD' | 'DYNAMIC';
  enableProctoring?: boolean;
};
