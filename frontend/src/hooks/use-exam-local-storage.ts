import { useState, useEffect, useCallback } from 'react';
import {
  clearExamAnswers,
  getExamStorageKey,
  readExamAnswers,
  writeExamAnswers,
} from '@/utils/exam-storage';

/**
 * Caches exam answers in localStorage with a short debounce.
 *
 * The localStorage value is re-read on mount so a reload does not lose draft
 * answers.
 *
 * @param attemptId - Attempt identifier, or `undefined` before it loads.
 * @returns Cached answers plus save and clear helpers.
 */
export function useExamLocalStorage(attemptId: string | undefined) {
  const storageKey = getExamStorageKey(attemptId);
  const [localAnswers, setLocalAnswers] = useState<Record<string, { [key: string]: unknown }>>({});

  useEffect(() => {
    if (attemptId && storageKey) {
      const saved = readExamAnswers(storageKey);
      if (Object.keys(saved).length > 0) {
        setLocalAnswers(saved);
      }
    }
  }, [attemptId, storageKey]);

  const saveToLocalStorage = useCallback(
    (answers: Record<string, { [key: string]: unknown }>) => {
      if (attemptId && storageKey && Object.keys(answers).length > 0) {
        const timeoutId = setTimeout(() => {
          writeExamAnswers(storageKey, answers);
        }, 500);

        return () => clearTimeout(timeoutId);
      }
    },
    [attemptId, storageKey],
  );

  const clearLocalStorage = useCallback(() => {
    clearExamAnswers(storageKey);
  }, [storageKey]);

  return {
    localAnswers,
    saveToLocalStorage,
    clearLocalStorage,
  };
}
