import { Calendar, CheckCircle2, Clock, Play } from 'lucide-react';
import { type Exam } from './exam-types';

/** Derived status and available actions for an exam card. */
export type ExamStatus = {
  label: string;
  color: string;
  icon: React.ReactNode;
  canStart: boolean;
  canRetake: boolean;
  canResume?: boolean;
};

/**
 * Derives the student-facing status of an exam from its time window and attempt
 * history. The attempt count distinguishes a fresh retake allowance from a
 * reset attempt that should be presented as a first start.
 *
 * @param exam - Exam summary from the list endpoint.
 * @returns The status label, icon, color, and allowed actions.
 */
export function getExamStatus(exam: Exam): ExamStatus {
  const now = new Date();
  const start = new Date(exam.startAt);
  const end = new Date(exam.endAt);
  const hasSubmittedAttempt = exam.hasAttempt && exam.attemptStatus === 'SUBMITTED';
  const isWithinTimeWindow = now >= start && now <= end;
  const maxAttempts = exam.maxAttempts;
  const attemptCount = exam.attemptCount || 0;

  const canRetake = maxAttempts === null || maxAttempts === undefined || attemptCount < maxAttempts;

  if (exam.hasAttempt && exam.attemptStatus === 'IN_PROGRESS' && isWithinTimeWindow) {
    return {
      label: 'In Progress',
      color: 'bg-blue-100 text-blue-800',
      icon: <Clock className="w-4 h-4" />,
      canStart: true,
      canResume: true,
      canRetake: false,
    };
  }

  if (hasSubmittedAttempt) {
    if (canRetake && isWithinTimeWindow && attemptCount > 0) {
      return {
        label: 'Completed - Can Retake',
        color: 'bg-purple-100 text-purple-800',
        icon: <CheckCircle2 className="w-4 h-4" />,
        canStart: true,
        canRetake: true,
      };
    }
    return {
      label: 'Completed',
      color: 'bg-gray-100 text-gray-800',
      icon: <CheckCircle2 className="w-4 h-4" />,
      canStart: false,
      canRetake: false,
    };
  }

  if (now < start) {
    return {
      label: 'Upcoming',
      color: 'bg-blue-100 text-blue-800',
      icon: <Calendar className="w-4 h-4" />,
      canStart: false,
      canRetake: false,
    };
  }
  if (isWithinTimeWindow) {
    return {
      label: 'Live',
      color: 'bg-green-100 text-green-800',
      icon: <Play className="w-4 h-4" />,
      canStart: true,
      canRetake: false,
    };
  }
  return {
    label: 'Completed',
    color: 'bg-gray-100 text-gray-800',
    icon: <CheckCircle2 className="w-4 h-4" />,
    canStart: false,
    canRetake: false,
  };
}
