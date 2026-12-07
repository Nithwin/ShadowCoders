import type { QType } from '@/types';

/** Question record managed on the exam edit page. */
export type Question = {
  id: string;
  order: number;
  type: QType;
  prompt: string | null;
  points: number;
  options?: Array<{ id: string; text: string }>;
  correctOptionIds?: string[];
  testcases?: Array<{
    input: string;
    expectedOutput: string;
    isHidden: boolean;
    timeoutMs: number;
  }>;
  starterCode?: string | null;
  wordLimit?: number | null;
  config?: any;
};
