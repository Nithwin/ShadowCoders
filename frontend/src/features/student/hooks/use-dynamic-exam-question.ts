'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { type Attempt, type Question } from '@/types/exam';

interface UseDynamicExamQuestionOptions {
  attempt: Attempt | null;
  questions: Question[];
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  isLoading: boolean;
  setCurrentQuestionIndex: React.Dispatch<React.SetStateAction<number>>;
  handleSubmitExam: (isAutoSubmit?: boolean, reason?: string) => void;
}

/**
 * Loads questions one at a time for adaptive exams. The first question is
 * fetched as soon as the attempt is ready, and later questions are appended
 * when the student advances past the last loaded question.
 *
 * @param options - Hook options.
 * @param options.attempt - Active attempt, or `null` before it loads.
 * @param options.questions - Questions loaded so far.
 * @param options.setQuestions - Appends a newly fetched question.
 * @param options.isLoading - Suppresses the initial fetch while data is loading.
 * @param options.setCurrentQuestionIndex - Advances to the newly appended question.
 * @param options.handleSubmitExam - Submits the attempt when the server reports completion.
 * @returns Dynamic-mode flags and the fetch function used by navigation.
 */
export function useDynamicExamQuestion({
  attempt,
  questions,
  setQuestions,
  isLoading,
  setCurrentQuestionIndex,
  handleSubmitExam,
}: UseDynamicExamQuestionOptions) {
  const [isFetchingNext, setIsFetchingNext] = useState(false);
  const isDynamicMode = attempt?.exam?.mode === 'DYNAMIC';

  const fetchNextDynamicQuestion = useCallback(async () => {
    if (!attempt || isFetchingNext) return;
    setIsFetchingNext(true);
    try {
      const res = await api.get(`/adaptive/${attempt.exam.id}/next-question`);
      const data = res.data;

      if (data.finished) {
        handleSubmitExam(false, 'Dynamic exam completed');
        return;
      }

      if (data.question) {
        setQuestions((prev) => {
          if (prev.find((q) => q.id === data.question.id)) return prev;
          return [...prev, data.question];
        });
        setTimeout(() => {
          setCurrentQuestionIndex((prev) => prev + 1);
        }, 100);
      }
    } catch (err) {
      console.error('Failed to fetch next question', err);
    } finally {
      setIsFetchingNext(false);
    }
  }, [attempt, isFetchingNext, setQuestions, setCurrentQuestionIndex, handleSubmitExam]);

  useEffect(() => {
    if (attempt && isDynamicMode && questions.length === 0 && !isLoading && !isFetchingNext) {
      fetchNextDynamicQuestion();
    }
  }, [
    attempt,
    isDynamicMode,
    questions.length,
    isLoading,
    isFetchingNext,
    fetchNextDynamicQuestion,
  ]);

  return { isDynamicMode, isFetchingNext, fetchNextDynamicQuestion };
}
