'use client';

import { useEffect } from 'react';
import { type Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { type Attempt } from '@/types/exam';

interface ViolationPayload {
  attemptId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  examId: string;
  timestamp: Date;
}

interface UseKeyboardViolationDetectionOptions {
  attempt: Attempt | null;
  attemptId: string;
  socket: Socket | null;
  strictMonitoringEnabled: boolean;
  showKeyboardViolation: boolean;
  setShowKeyboardViolation: (value: boolean) => void;
  addViolation: (violation: ViolationPayload) => void;
  removeViolation: (attemptId: string) => void;
}

/**
 * Watches for suspicious keyboard shortcuts during a strictly monitored exam
 * and pauses the attempt for admin review. It also polls the attempt while the
 * violation is pending so a force-submit is picked up even if the socket event
 * is missed.
 *
 * @param options - Hook options.
 * @param options.attempt - Active attempt, or `null` before it loads.
 * @param options.attemptId - Attempt identifier used for status polling.
 * @param options.socket - Connected exam socket used to notify staff.
 * @param options.strictMonitoringEnabled - Enables keyboard enforcement for this exam.
 * @param options.showKeyboardViolation - Whether a violation overlay is already open.
 * @param options.setShowKeyboardViolation - Opens or closes the violation overlay.
 * @param options.addViolation - Adds the attempt to the pending-violation context.
 * @param options.removeViolation - Clears the pending violation for the attempt.
 */
export function useKeyboardViolationDetection({
  attempt,
  attemptId,
  socket,
  strictMonitoringEnabled,
  showKeyboardViolation,
  setShowKeyboardViolation,
  addViolation,
  removeViolation,
}: UseKeyboardViolationDetectionOptions) {
  useEffect(() => {
    if (!strictMonitoringEnabled || !attempt || attempt.status !== 'IN_PROGRESS') return;

    const checkAttemptStatus = async () => {
      try {
        const res = await api.get(`/student/attempts/${attemptId}`);
        const updatedAttempt = res.data;

        if (updatedAttempt.submittedAt || updatedAttempt.status !== 'IN_PROGRESS') {
          setShowKeyboardViolation(false);
          removeViolation(attemptId);
          if (updatedAttempt.submittedAt && !attempt.submittedAt) {
            window.location.reload();
          }
        }
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
          console.error('Error checking attempt status:', error);
        }
      }
    };

    if (showKeyboardViolation && !attempt.submittedAt && attempt.status === 'IN_PROGRESS') {
      checkAttemptStatus();
      const interval = setInterval(checkAttemptStatus, 5000);
      return () => clearInterval(interval);
    }
  }, [
    showKeyboardViolation,
    attemptId,
    attempt,
    removeViolation,
    setShowKeyboardViolation,
    strictMonitoringEnabled,
  ]);

  useEffect(() => {
    if (
      !strictMonitoringEnabled ||
      !attempt ||
      attempt.status !== 'IN_PROGRESS' ||
      showKeyboardViolation ||
      !socket?.connected
    )
      return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInputField =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        target.closest('[contenteditable="true"]') ||
        target.closest('input') ||
        target.closest('textarea');

      if (isInputField) return;

      const modifierKeys = ['Control', 'Ctrl', 'Shift', 'Alt', 'Meta', 'OS'];
      const isModifierKey = modifierKeys.includes(e.key);

      if (isModifierKey) {
        return;
      }

      // macOS reserves Command for normal text and navigation shortcuts, so
      // only the Windows/Linux Ctrl combinations are treated as violations.
      if (e.metaKey && !e.ctrlKey && !e.altKey) {
        const key = e.key.toLowerCase();
        if (
          key === 'v' ||
          key === 'c' ||
          key === 'a' ||
          key === 'z' ||
          key === 'y' ||
          key === 'x'
        ) {
          return;
        }
        if (e.shiftKey && key === 'z') {
          return;
        }
        return;
      }

      if (e.key === 'CapsLock' || e.key === 'Caps') {
        return;
      }

      if (e.shiftKey && e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
        return;
      }

      if (e.ctrlKey && !e.altKey && !e.metaKey) {
        const key = e.key.toLowerCase();
        if (e.shiftKey && key === 'z') {
          return;
        }
        if (
          key === 'v' ||
          key === 'c' ||
          key === 'a' ||
          key === 'z' ||
          key === 'y' ||
          key === 'x'
        ) {
          return;
        }
      }

      if (
        (e.ctrlKey && (e.key === ' ' || e.key === 'Space')) ||
        (e.altKey && (e.key === ' ' || e.key === 'Space')) ||
        (e.ctrlKey && e.shiftKey && e.key.toLowerCase() !== 'z')
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (socket?.connected && !showKeyboardViolation && attempt) {
          socket.emit('keyboard-violation', {
            key: e.ctrlKey && e.shiftKey ? 'Ctrl+Shift' : e.ctrlKey ? 'Ctrl+Space' : 'Alt+Space',
          });
          setShowKeyboardViolation(true);
          addViolation({
            attemptId: attempt.id,
            studentId: attempt.studentId,
            studentName: attempt.student?.name || 'Student',
            studentEmail: attempt.student?.email || '',
            examId: attempt.examId,
            timestamp: new Date(),
          });
        }
        return;
      }

      const allowedKeys = [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Home',
        'End',
        'PageUp',
        'PageDown',
        'Backspace',
        'Delete',
        'Insert',
        'Tab',
        'Enter',
        'Escape',
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        ' ',
        '!',
        '@',
        '#',
        '$',
        '%',
        '^',
        '&',
        '*',
        '(',
        ')',
        '-',
        '_',
        '=',
        '+',
        '[',
        ']',
        '{',
        '}',
        '\\',
        '|',
        ';',
        ':',
        "'",
        '"',
        ',',
        '.',
        '<',
        '>',
        '/',
        '?',
        '`',
        '~',
      ];

      if (allowedKeys.includes(e.key)) {
        return;
      }

      if (!e.ctrlKey && !e.altKey && !e.metaKey && e.key.length === 1) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      if (socket?.connected && !showKeyboardViolation && attempt) {
        socket.emit('keyboard-violation', { key: e.key });
        setShowKeyboardViolation(true);
        addViolation({
          attemptId: attempt.id,
          studentId: attempt.studentId,
          studentName: attempt.student?.name || 'Student',
          studentEmail: attempt.student?.email || '',
          examId: attempt.examId,
          timestamp: new Date(),
        });
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [
    attempt,
    socket,
    showKeyboardViolation,
    addViolation,
    strictMonitoringEnabled,
    setShowKeyboardViolation,
  ]);
}
