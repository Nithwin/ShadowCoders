import { useCallback, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { type TrackingViolation, type TrackingViolationSummary } from '@/hooks/eye-tracking/types';

/**
 * Tracks eye/head tracking violations, persists them to the proctoring API, and
 * controls the on-screen warning banner.
 *
 * @param attemptId - Attempt the violations belong to.
 * @param onViolation - Optional callback invoked for each accepted violation.
 * @param warningThreshold - Number of violations before the banner is shown.
 * @returns Violation state, the violation counter ref, and the handlers used by
 * the detection loop.
 */
export function useTrackingViolations(
  attemptId: string,
  onViolation?: (type: string, description: string) => void,
  warningThreshold = 3,
) {
  const [violations, setViolations] = useState<TrackingViolation[]>([]);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState('');
  const lastViolationTimeRef = useRef<number>(0);
  const violationCountRef = useRef(0);

  const recordViolation = useCallback(
    async (
      eventType: string,
      severity: TrackingViolation['severity'],
      description: string,
      metadata?: Record<string, any>,
    ) => {
      try {
        await api.post('/proctoring/events', {
          attemptId,
          eventType,
          severity,
          description,
          metadata,
        });
      } catch (error) {
        console.error('Failed to record proctoring event:', error);
      }
    },
    [attemptId],
  );

  const handleViolation = useCallback(
    (type: string, description: string, severity: TrackingViolation['severity'] = 'medium') => {
      const now = Date.now();

      // Face detection runs several times per second; debounce so one physical
      // action is not recorded repeatedly.
      if (now - lastViolationTimeRef.current < 2000) {
        return;
      }
      lastViolationTimeRef.current = now;

      violationCountRef.current += 1;

      const violation: TrackingViolation = {
        type,
        severity,
        description,
        timestamp: now,
      };

      setViolations((prev) => [...prev, violation]);

      recordViolation(type, severity, description, {
        violationCount: violationCountRef.current,
        timestamp: new Date().toISOString(),
      });

      if (violationCountRef.current >= warningThreshold) {
        setWarningMessage(description);
        setShowWarning(true);
        setTimeout(() => setShowWarning(false), 4000);
      }

      if (onViolation) {
        onViolation(type, description);
      }
    },
    [recordViolation, onViolation, warningThreshold],
  );

  const getViolationSummary = useCallback((): TrackingViolationSummary => {
    const eyeViolations = violations.filter(
      (v) => v.type.includes('EYE') || v.type === 'LOOKING_AWAY',
    ).length;

    const headViolations = violations.filter(
      (v) => v.type.includes('HEAD') || v.type === 'HEAD_TURNED_AWAY',
    ).length;

    const faceViolations = violations.filter((v) => v.type.includes('FACE')).length;

    return {
      total: violations.length,
      eye: eyeViolations,
      head: headViolations,
      face: faceViolations,
      violations,
    };
  }, [violations]);

  return {
    violations,
    violationCountRef,
    showWarning,
    warningMessage,
    recordViolation,
    handleViolation,
    getViolationSummary,
  };
}
