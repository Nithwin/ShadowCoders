'use client';

import { useEffect, useState, useRef } from 'react';
import { Clock } from 'lucide-react';

interface ExamTimerProps {
  durationMins: number;
  startedAt: string;
  onTimeUp: () => void;
  status: string;
  isFullscreen?: boolean;
}

/**
 * Countdown for an in-progress attempt. The timer only ticks in fullscreen and
 * fires `onTimeUp` once, when the remaining time reaches zero.
 *
 * @param props - Component props.
 * @param props.durationMins - Allowed duration in minutes.
 * @param props.startedAt - ISO timestamp when the attempt started.
 * @param props.onTimeUp - Called when the countdown reaches zero.
 * @param props.status - Attempt status; the timer only runs for `IN_PROGRESS`.
 * @param props.isFullscreen - Pauses the timer whenever fullscreen is lost.
 * @returns The formatted countdown badge.
 */
export default function ExamTimer({
  durationMins,
  startedAt,
  onTimeUp,
  status,
  isFullscreen = true,
}: ExamTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const onTimeUpRef = useRef(onTimeUp);

  useEffect(() => {
    onTimeUpRef.current = onTimeUp;
  }, [onTimeUp]);

  useEffect(() => {
    if (status !== 'IN_PROGRESS' || !isFullscreen) {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      if (!isFullscreen && status === 'IN_PROGRESS') {
        return;
      }
      setTimeRemaining(0);
      return;
    }

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (!startedAt || !durationMins) {
      console.warn('Timer data not yet loaded:', { startedAt, durationMins });
      return;
    }

    const duration = Number(durationMins);
    if (!Number.isFinite(duration) || duration <= 0) {
      console.error('Invalid exam duration:', durationMins);
      setTimeRemaining(0);
      return;
    }

    const durationSeconds = duration * 60;
    const startTime = new Date(startedAt).getTime();

    if (!Number.isFinite(startTime) || isNaN(startTime) || startTime === 0) {
      console.error('Invalid start time:', startedAt);
      setTimeRemaining(0);
      return;
    }

    const endTime = startTime + durationSeconds * 1000;

    const updateTimer = () => {
      const now = Date.now();
      const remaining = Math.max(0, Math.floor((endTime - now) / 1000));

      if (!Number.isFinite(remaining)) {
        console.error('Invalid time remaining calculated:', remaining);
        setTimeRemaining(0);
        return;
      }

      // A resumed attempt can load with an already-elapsed window. Only submit
      // when the server still reports the attempt as IN_PROGRESS.
      if (remaining === 0 && status === 'IN_PROGRESS') {
        setTimeRemaining(0);
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
        if (onTimeUpRef.current) {
          onTimeUpRef.current();
        }
        return;
      }

      setTimeRemaining(remaining);
    };

    updateTimer();
    timerIntervalRef.current = setInterval(updateTimer, 1000);

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [durationMins, startedAt, status, isFullscreen]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return '0:00';
    }

    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-mono text-base md:text-lg font-bold border transition-all ${
        timeRemaining < 300
          ? 'bg-red-50 text-red-700 border-red-300 animate-pulse'
          : timeRemaining < 600
            ? 'bg-yellow-50 text-yellow-700 border-yellow-300'
            : 'bg-primary/10 text-primary border-primary/30'
      }`}
    >
      <Clock className="w-5 h-5" />
      <span>{formatTime(timeRemaining)}</span>
    </div>
  );
}
