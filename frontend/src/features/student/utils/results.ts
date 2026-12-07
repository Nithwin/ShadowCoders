import { type QType } from '@/types';

/** Graded response for a single question inside an attempt result. */
export type QuestionResult = {
  questionId: string;
  answer: {
    chosenOptionIds?: string[];
    code?: string;
    language?: string;
    textAnswer?: string;
    text?: string;
    [key: string]: unknown;
  };
  verdict: string | null;
  earnedPoints: number | null;
  feedback: string | null;
  question: {
    id: string;
    type: QType;
    prompt: string | null;
    points: number;
    order: number;
    options?: any;
  };
};

/** Payload returned by the student attempt-results endpoint. */
export type AttemptResults = {
  id: string;
  status: string;
  score: number | null;
  maxScore: number | null;
  startedAt: string;
  submittedAt: string | null;
  submissionType?: string | null;
  submissionReason?: string | null;
  exam: {
    id: string;
    title: string;
    questions?: {
      id: string;
      type: QType;
      prompt: string | null;
      points: number | string;
      order: number;
      options?: any;
    }[];
  };
  responses: QuestionResult[];
  isLocked?: boolean;
  hasManualGrading?: boolean;
  message?: string;
  rank?: number | null;
  totalParticipants?: number;
};

/**
 * Formats an ISO timestamp for result headers and timelines.
 *
 * @param dateString - ISO date string from the API.
 * @returns A localised `Mon D, YYYY, HH:MM` label.
 */
export function formatResultDate(dateString: string): string {
  return new Date(dateString).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Normalizes a score that may arrive as a number, numeric string, or null.
 *
 * @param score - Raw score from the API.
 * @returns The score with two decimal places, defaulting to `0.00`.
 */
export function formatScore(score: number | string | null): string {
  if (score === null || score === undefined) return '0.00';
  const num = typeof score === 'string' ? parseFloat(score) : score;
  return isNaN(num) ? '0.00' : num.toFixed(2);
}

/**
 * Calculates the rounded percentage a score represents of the maximum.
 *
 * @param score - Earned score, possibly stringified.
 * @param maxScore - Maximum available score, possibly stringified.
 * @returns An integer percentage, or `0` when either value is missing.
 */
export function getScorePercentage(
  score: number | string | null,
  maxScore: number | string | null,
): number {
  const scoreNum = typeof score === 'string' ? parseFloat(score) : score || 0;
  const maxScoreNum = typeof maxScore === 'string' ? parseFloat(maxScore) : maxScore || 0;
  if (!scoreNum || !maxScoreNum) return 0;
  return Math.round((scoreNum / maxScoreNum) * 100);
}

/**
 * Chooses the headline shown above the score ring.
 *
 * @param percentage - Score percentage from 0 to 100.
 * @returns A short performance label.
 */
export function getPerformanceMessage(percentage: number): string {
  if (percentage >= 90) return 'Outstanding Performance!';
  if (percentage >= 80) return 'Excellent Work!';
  if (percentage >= 70) return 'Great Job!';
  if (percentage >= 60) return 'Good Effort!';
  if (percentage >= 50) return 'Keep Practicing!';
  return 'Room for Improvement';
}

/**
 * Maps a score percentage to the gradient used by progress bars and pills.
 *
 * @param percentage - Score percentage from 0 to 100.
 * @returns Tailwind gradient classes.
 */
export function getScoreColor(percentage: number): string {
  if (percentage >= 80) return 'from-green-500 to-emerald-600';
  if (percentage >= 60) return 'from-yellow-400 to-orange-500';
  if (percentage >= 40) return 'from-orange-400 to-red-500';
  return 'from-red-500 to-red-700';
}

/**
 * Converts the small Markdown subset used by coding prompts (inline code and
 * newlines) into the HTML injected into the result card.
 *
 * @param text - Prompt text from the API.
 * @returns HTML safe to pass to `dangerouslySetInnerHTML`.
 */
export function renderInlineMarkdown(text: string): string {
  if (!text) return '';
  return text
    .replace(
      /`([^`]+)`/g,
      '<code class="bg-gray-100 px-1 py-0.5 rounded font-mono text-sm text-pink-600">$1</code>',
    )
    .replace(/\n/g, '<br/>');
}
