/** Keyboard-violation payload received from the monitoring socket. */
export interface KeyboardViolation {
  attemptId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  timestamp: Date;
  examId: string;
}

/** Authoritative attempt status and score fetched from the admin API. */
export interface AttemptDetails {
  id: string;
  status: string;
  score: number | null;
  maxScore: number | null;
  submittedAt: string | null;
  submissionType?: string | null;
  submissionReason?: string | null;
}
