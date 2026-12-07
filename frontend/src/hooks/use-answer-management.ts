import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import {
  clearExamAnswers,
  getExamStorageKey,
  readExamAnswers,
  writeExamAnswers,
} from '@/utils/exam-storage';

/** Answer data held in the local answer map. */
export type AnswerData = {
  chosenOptionIds?: string[];
  code?: string;
  language?: string;
  textAnswer?: string;
  text?: string;
  skipServerSync?: boolean;
  [key: string]: unknown;
};

/**
 * Manages exam answers locally and synchronizes them to the server.
 *
 * Answers are cached in localStorage (debounced to avoid excessive writes) and
 * posted to the responses endpoint whenever they change. Individual answers can
 * opt out of server sync with `skipServerSync`.
 *
 * @param attemptId - Attempt identifier, or `undefined` before it loads.
 * @param initialAnswers - Answers loaded from the server to seed the map.
 * @returns The answer map and handlers for changing, replacing, and clearing
 * answers.
 */
export function useAnswerManagement(
  attemptId: string | undefined,
  initialAnswers?: Record<string, AnswerData>,
) {
  const storageKey = getExamStorageKey(attemptId);
  const [answers, setAnswers] = useState<Record<string, AnswerData>>(initialAnswers || {});

  useEffect(() => {
    if (attemptId && storageKey) {
      const saved = readExamAnswers(storageKey);
      if (Object.keys(saved).length > 0) {
        setAnswers(saved);
      }
    }
  }, [attemptId, storageKey]);

  useEffect(() => {
    if (initialAnswers && Object.keys(initialAnswers).length > 0) {
      setAnswers((prev) => {
        const merged = { ...prev };
        Object.keys(initialAnswers).forEach((key) => {
          if (!merged[key]) {
            merged[key] = initialAnswers[key];
          }
        });
        return merged;
      });
    }
  }, [initialAnswers]);

  useEffect(() => {
    if (attemptId && storageKey && Object.keys(answers).length > 0) {
      const timeoutId = setTimeout(() => {
        writeExamAnswers(storageKey, answers);
      }, 5000);

      return () => clearTimeout(timeoutId);
    }
  }, [answers, attemptId, storageKey]);

  const clearLocalStorage = useCallback(() => {
    clearExamAnswers(storageKey);
  }, [storageKey]);

  const handleAnswerChange = useCallback(
    (questionId: string, answer: AnswerData) => {
      setAnswers((prev) => {
        const currentAnswer = prev[questionId];
        const answerStr = JSON.stringify(answer);
        const currentAnswerStr = JSON.stringify(currentAnswer);

        if (answerStr === currentAnswerStr) {
          return prev;
        }

        return {
          ...prev,
          [questionId]: answer,
        };
      });

      // Some inputs (for example forbidden-keyword coding drafts) should stay
      // local-only, so server sync is opt-out per answer.
      if (attemptId && !answer.skipServerSync) {
        api
          .post(`/student/attempts/${attemptId}/responses`, {
            questionId,
            answer,
          })
          .catch((err) => {
            if (process.env.NODE_ENV === 'development') {
              console.error('Error submitting answer to backend:', err);
            }
            // Don't block the UI if backend fails - answer is still saved locally.
          });
      }
    },
    [attemptId],
  );

  const updateAnswers = useCallback((newAnswers: Record<string, AnswerData>) => {
    setAnswers((prev) => {
      const hasChanges = Object.keys(newAnswers).some((key) => {
        const existingAnswer = prev[key];
        const newAnswer = newAnswers[key];
        if (!existingAnswer) return true;
        return JSON.stringify(existingAnswer) !== JSON.stringify(newAnswer);
      });

      if (!hasChanges) {
        return prev;
      }

      return { ...prev, ...newAnswers };
    });
  }, []);

  return {
    answers,
    setAnswers,
    handleAnswerChange,
    updateAnswers,
    clearLocalStorage,
  };
}
