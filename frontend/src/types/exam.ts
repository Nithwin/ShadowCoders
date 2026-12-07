import { type QType } from '@/types';

/** A question as loaded for an exam attempt. */
export type Question = {
  id: string;
  type: QType;
  prompt: string | null;
  points: number;
  order: number;
  sectionId?: string;
  options?: Array<{ id: string; text: string }>;
  testcases?: Array<{
    input: string;
    expectedOutput: string;
    isHidden?: boolean;
    timeoutMs?: number;
  }>;
  starterCode?: string | null;
  wordLimit?: number | null;
  mediaAsset?: {
    id: string;
    url: string;
    kind: string;
  } | null;
  config?: Record<string, unknown> | null;
  maxDurationSec?: number | null;
};

/** A student's exam attempt with exam metadata, responses, and order map. */
export type Attempt = {
  id: string;
  status: string;
  startedAt: string;
  submittedAt: string | null;
  studentId: string;
  timeSpentSec?: number;
  score?: number | null;
  maxScore?: number | null;
  student?: {
    name: string;
    email: string;
  };
  examId: string;
  exam: {
    id: string;
    title: string;
    durationMins: number;
    timingMode?: 'OVERALL_ONLY' | 'PER_SECTION_ONLY' | 'BOTH';
    sectionLockPolicy?: 'NONE' | 'LOCK_ON_COMPLETE' | 'LINEAR_NO_BACKTRACK';
    maxTabSwitches?: number | null;
    allowedLanguages?: string[] | null;

    enableProctoring?: boolean;
    mode?: 'STANDARD' | 'DYNAMIC';
    dynamicQuestionCount?: number | null;
    questions: Array<{ id: string; order: number }>;
    sections?: Array<{
      id: string;
      title: string;
      order: number;
      durationMins?: number | null;
      sectionQuestions: Array<{
        questionId: string;
        order: number;
      }>;
    }>;
  };
  responses: Array<{
    questionId: string;
    answer: {
      chosenOptionIds?: string[];
      code?: string;
      language?: string;
      textAnswer?: string;
      text?: string;
      [key: string]: unknown;
    };
  }>;
  orderMap: string[] | null;
  eyeTrackingViolations?: number;
  headTrackingViolations?: number;
};
