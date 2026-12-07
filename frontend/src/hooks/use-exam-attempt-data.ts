import { useState, useEffect } from 'react';
import { type Attempt, type Question } from '@/types/exam';
import {
  fetchAttemptData,
  fetchQuestionsData,
  mergeAnswersFromResponses,
} from '@/utils/exam-data-utils';
import { formatAnswerForStorage } from '@/utils/answer-formatting';
import { getExamStorageKey, readExamAnswers } from '@/utils/exam-storage';

/**
 * Loads an attempt, its questions, and any locally cached answers.
 *
 * When the attempt is in progress, questions are fetched individually so the
 * randomized order is preserved. Cached answers are merged with server
 * responses, with server answers taking precedence.
 *
 * @param attemptId - Attempt identifier, or `undefined` before it is known.
 * @returns Attempt data, questions, loading/error state, the storage key, and a
 * helper for normalizing answers before persisting them.
 */
export function useExamAttemptData(attemptId: string | undefined) {
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const storageKey = getExamStorageKey(attemptId);

  useEffect(() => {
    if (!attemptId) return;
    const abortController = new AbortController();
    let cancelled = false;

    const doFetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const attemptData = await fetchAttemptData(attemptId);
        if (cancelled) return null;
        setAttempt(attemptData);

        const savedAnswers = readExamAnswers(getExamStorageKey(attemptId));
        const mergedAnswers = mergeAnswersFromResponses(savedAnswers, attemptData.responses);

        let fetchedQuestions: Question[] = [];
        if (attemptData.status === 'IN_PROGRESS') {
          fetchedQuestions = await fetchQuestionsData(attemptId, attemptData);
        }
        if (cancelled) return null;
        setQuestions(fetchedQuestions);

        return { attemptData, mergedAnswers, fetchedQuestions };
      } catch (err: unknown) {
        if (cancelled) return null;
        const error = err as { response?: { data?: { error?: { message?: string } } } };
        if (process.env.NODE_ENV === 'development') {
          console.error('Error loading exam attempt:', err);
        }
        setError(error.response?.data?.error?.message || 'Failed to load exam attempt.');
        return null;
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    doFetch();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [attemptId]);

  /**
   * Normalizes stored answers into the shape expected for the given questions.
   *
   * @param fetchedQuestions - Questions to normalize answers for.
   * @param existingAnswers - Raw answer map from local or server state.
   * @returns Answers keyed by question id.
   */
  const formatAnswersForStorage = (
    fetchedQuestions: Question[],
    existingAnswers: Record<string, { [key: string]: unknown }>,
  ) => {
    const formattedAnswers: Record<string, { [key: string]: unknown }> = {};
    fetchedQuestions.forEach((q) => {
      const existingAnswer = existingAnswers[q.id];
      if (existingAnswer) {
        const formatted = formatAnswerForStorage(q, existingAnswer);
        if (formatted) {
          formattedAnswers[q.id] = formatted;
        } else {
          formattedAnswers[q.id] = existingAnswer;
        }
      }
    });
    return formattedAnswers;
  };

  return {
    attempt,
    questions,
    isLoading,
    error,
    formatAnswersForStorage,
    storageKey,
    setQuestions,
  };
}
