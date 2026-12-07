'use client';

import { useEffect } from 'react';
import { type Socket } from 'socket.io-client';
import { type Attempt, type Question } from '@/types/exam';

interface UseExamAttemptSocketOptions {
  socket: Socket | null;
  attempt: Attempt | null;
  attemptId: string;
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  setReportedQuestions: React.Dispatch<React.SetStateAction<Set<string>>>;
  removeViolation: (attemptId: string) => void;
  setShowKeyboardViolation: (value: boolean) => void;
  onForceSubmit: () => void;
}

/**
 * Subscribes an attempt page to live staff actions: verified question updates,
 * newly created question reports, and keyboard-violation resolutions.
 *
 * @param options - Hook options.
 * @param options.socket - Connected exam socket.
 * @param options.attempt - Active attempt.
 * @param options.attemptId - Attempt identifier used to filter violation events.
 * @param options.setQuestions - Merges a verified question update into the list.
 * @param options.setReportedQuestions - Locks the report action for new reports.
 * @param options.removeViolation - Clears the pending violation after resolution.
 * @param options.setShowKeyboardViolation - Closes the violation overlay after resolution.
 * @param options.onForceSubmit - Force-submits when staff choose that outcome.
 */
export function useExamAttemptSocket({
  socket,
  attempt,
  attemptId,
  setQuestions,
  setReportedQuestions,
  removeViolation,
  setShowKeyboardViolation,
  onForceSubmit,
}: UseExamAttemptSocketOptions) {
  useEffect(() => {
    if (!socket || !attempt) return;

    const handleQuestionUpdate = (payload: { questionId: string; data: any }) => {
      // The notification carries the full verified question from question.service,
      // so merging it over the cached copy keeps every field in sync.
      setQuestions((prev) =>
        prev.map((q) => {
          if (q.id === payload.questionId) {
            return { ...q, ...payload.data };
          }
          return q;
        }),
      );
    };

    const handleReportCreated = (report: any) => {
      setReportedQuestions((prev) => new Set(prev).add(report.questionId));
    };

    const handleViolationResolved = (data: {
      attemptId: string;
      action: 'force-submit' | 'continue';
    }) => {
      if (data.attemptId === attemptId) {
        setShowKeyboardViolation(false);
        removeViolation(attemptId);
        if (data.action === 'force-submit') {
          onForceSubmit();
        }
      }
    };

    socket.on('question-updated', handleQuestionUpdate);
    socket.on('report-created', handleReportCreated);
    socket.on('violation-resolved', handleViolationResolved);

    return () => {
      socket.off('question-updated', handleQuestionUpdate);
      socket.off('report-created', handleReportCreated);
      socket.off('violation-resolved', handleViolationResolved);
    };
  }, [
    socket,
    attempt,
    attemptId,
    setQuestions,
    setReportedQuestions,
    removeViolation,
    setShowKeyboardViolation,
    onForceSubmit,
  ]);
}
