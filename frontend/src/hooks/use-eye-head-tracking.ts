import { useEffect, useRef } from 'react';
import { useTrackingViolations } from '@/hooks/eye-tracking/use-tracking-violations';
import { useFaceLandmarker } from '@/hooks/eye-tracking/use-face-landmarker';
import { useCameraTracking } from '@/hooks/eye-tracking/use-camera-tracking';
import { type EyeTrackingOptions } from '@/hooks/eye-tracking/types';

/**
 * Runs webcam-based eye and head tracking for proctoring.
 *
 * Detects missing/extra faces, sustained eye closure, looking away, and head
 * turns, records each event through the proctoring API, and exposes the camera
 * and canvas refs so a monitor component can mount the video preview.
 *
 * @param options - Tracking configuration, attempt id, and violation callback.
 * @returns Tracking state, violation summary, media refs, and start/stop
 * controls.
 */
export function useEyeHeadTracking(options: EyeTrackingOptions) {
  const { attemptId, enabled, onViolation, warningThreshold = 3 } = options;

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const {
    violations,
    violationCountRef,
    showWarning,
    warningMessage,
    recordViolation,
    handleViolation,
    getViolationSummary,
  } = useTrackingViolations(attemptId, onViolation, warningThreshold);

  const { faceLandmarkerRef, useFallbackRef, loadFaceLandmarker, closeFaceLandmarker } =
    useFaceLandmarker();

  const { isTracking, cameraPermission, startTracking, stopTracking } = useCameraTracking({
    videoRef,
    canvasRef,
    faceLandmarkerRef,
    useFallbackRef,
    loadFaceLandmarker,
    closeFaceLandmarker,
    handleViolation,
    recordViolation,
  });

  useEffect(() => {
    if (!enabled || !attemptId) return;

    // The monitor component renders the video element after this hook mounts,
    // so wait briefly before starting the camera.
    const timer = setTimeout(() => {
      if (videoRef.current) {
        startTracking();
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      stopTracking();
    };
    // Intentionally omit the tracking functions to avoid restarting the camera
    // whenever their identities change.
  }, [enabled, attemptId]);

  return {
    isTracking,
    cameraPermission,
    violations,
    violationCount: violationCountRef.current,
    showWarning,
    warningMessage,
    videoRef,
    canvasRef,
    startTracking,
    stopTracking,
    getViolationSummary,
  };
}
