'use client';

import { useEffect } from 'react';
import { type Attempt, type Question } from '@/types/exam';
import { mergeAnswersFromResponses } from '@/utils/exam-data-utils';

interface UseAttemptAnswerHydrationOptions {
  attempt: Attempt | null;
  questions: Question[];
  storageKey: string;
  formatAnswersForStorage: (
    questions: Question[],
    answers: Record<string, { [key: string]: unknown }>,
  ) => Record<string, { [key: string]: unknown }>;
  updateAnswers: (answers: Record<string, { [key: string]: unknown }>) => void;
}

/**
 * Seeds the answer map once questions and the attempt are available. Locally
 * saved answers are merged with the server responses, then formatted per
 * question type so every renderer receives its expected answer shape.
 *
 * @param options - Hook options.
 * @param options.attempt - Active attempt.
 * @param options.questions - Questions in the attempt.
 * @param options.storageKey - localStorage key holding the local answer draft.
 * @param options.formatAnswersForStorage - Converts raw answers to the stored shape.
 * @param options.updateAnswers - Replaces the answer map.
 */
export function useAttemptAnswerHydration({
  attempt,
  questions,
  storageKey,
  formatAnswersForStorage,
  updateAnswers,
}: UseAttemptAnswerHydrationOptions) {
  useEffect(() => {
    if (questions.length > 0 && attempt) {
      const savedAnswers: Record<string, { [key: string]: unknown }> = {};
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          Object.assign(savedAnswers, JSON.parse(saved));
        }
      } catch (err) {
        if (process.env.NODE_ENV === 'development') {
          console.error('Error loading from localStorage:', err);
        }
      }

      const mergedAnswers = attempt.responses
        ? mergeAnswersFromResponses(savedAnswers, attempt.responses)
        : savedAnswers;

      const formattedAnswers = formatAnswersForStorage(questions, mergedAnswers);

      if (Object.keys(formattedAnswers).length > 0) {
        updateAnswers(formattedAnswers);
      } else if (Object.keys(mergedAnswers).length > 0) {
        updateAnswers(mergedAnswers);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, attempt]);
}
