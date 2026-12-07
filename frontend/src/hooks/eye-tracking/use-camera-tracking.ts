import { useCallback, useRef, useState } from 'react';
import { analyzeBasicFrame } from '@/hooks/eye-tracking/basic-frame-detection';
import {
  calculateEAR,
  calculateGazeDirection,
  calculateHeadPose,
  LEFT_EYE_INDICES,
  RIGHT_EYE_INDICES,
  type Landmark,
} from '@/hooks/eye-tracking/landmark-analysis';
import { type TrackingViolation } from '@/hooks/eye-tracking/types';

interface UseCameraTrackingOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  faceLandmarkerRef: React.MutableRefObject<any>;
  useFallbackRef: React.MutableRefObject<boolean>;
  loadFaceLandmarker: () => Promise<boolean>;
  closeFaceLandmarker: () => void;
  handleViolation: (
    type: string,
    description: string,
    severity?: TrackingViolation['severity'],
  ) => void;
  recordViolation: (
    eventType: string,
    severity: TrackingViolation['severity'],
    description: string,
    metadata?: Record<string, any>,
  ) => Promise<void>;
}

/**
 * Owns the webcam stream and the face-detection loop.
 *
 * Prefers MediaPipe landmarks and falls back to a brightness heuristic if the
 * model fails to load or throws during analysis.
 *
 * @param options - Video/canvas refs, landmarker helpers, and violation
 * callbacks from the tracking hook.
 * @returns Camera state plus start/stop controls.
 */
export function useCameraTracking({
  videoRef,
  canvasRef,
  faceLandmarkerRef,
  useFallbackRef,
  loadFaceLandmarker,
  closeFaceLandmarker,
  handleViolation,
  recordViolation,
}: UseCameraTrackingOptions) {
  const [isTracking, setIsTracking] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt'>(
    'prompt',
  );

  const streamRef = useRef<MediaStream | null>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  const eyeClosureStartRef = useRef<number | null>(null);
  const lastEyeClosureViolationRef = useRef<number>(0);

  const analyzeFrameBasic = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    analyzeBasicFrame(videoRef.current, canvasRef.current, handleViolation);
  }, [canvasRef, handleViolation, videoRef]);

  const analyzeFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) {
      return;
    }

    const video = videoRef.current;

    if (video.readyState !== video.HAVE_ENOUGH_DATA) {
      return;
    }

    if (useFallbackRef.current || !faceLandmarkerRef.current) {
      analyzeFrameBasic();
      return;
    }

    try {
      const startTimeMs = performance.now();

      if (video.currentTime === lastVideoTimeRef.current) {
        return;
      }
      lastVideoTimeRef.current = video.currentTime;

      const results = faceLandmarkerRef.current.detectForVideo(video, startTimeMs);

      if (!results.faceLandmarks || results.faceLandmarks.length === 0) {
        handleViolation(
          'FACE_NOT_DETECTED',
          'No face detected - please ensure you are visible in the camera',
          'high',
        );
        return;
      }

      if (results.faceLandmarks.length > 1) {
        handleViolation(
          'MULTIPLE_FACES_DETECTED',
          'Multiple faces detected - only you should be visible',
          'critical',
        );
        return;
      }

      const landmarks = results.faceLandmarks[0] as Landmark[];

      const leftEAR = calculateEAR(landmarks, LEFT_EYE_INDICES);
      const rightEAR = calculateEAR(landmarks, RIGHT_EYE_INDICES);
      const avgEAR = (leftEAR + rightEAR) / 2;

      const eyesClosed = avgEAR < 0.18;
      const now = Date.now();

      if (eyesClosed) {
        if (eyeClosureStartRef.current === null) {
          eyeClosureStartRef.current = now;
        }

        // Blinks close the eyes briefly; only sustained closure is a violation.
        const closureDuration = now - eyeClosureStartRef.current;
        if (closureDuration > 1000) {
          if (now - lastEyeClosureViolationRef.current > 3000) {
            handleViolation(
              'EYES_CLOSED',
              'Eyes appear to be closed - please keep your eyes open',
              'medium',
            );
            lastEyeClosureViolationRef.current = now;
          }
        }
      } else {
        eyeClosureStartRef.current = null;
      }

      const gazeDirection = calculateGazeDirection(landmarks);
      if (gazeDirection.horizontal > 0.15 || gazeDirection.vertical > 0.15) {
        handleViolation('LOOKING_AWAY', 'Please keep your eyes on the screen', 'medium');
      }

      const headPose = calculateHeadPose(landmarks);
      if (Math.abs(headPose.yaw) > 35) {
        handleViolation('HEAD_TURNED_AWAY', 'Please keep your head facing forward', 'medium');
      }

      if (Math.abs(headPose.pitch) > 30) {
        handleViolation(
          'HEAD_TURNED_AWAY',
          'Please keep your head level with the camera',
          'medium',
        );
      }
    } catch (error) {
      console.error('Error in MediaPipe face detection:', error);
      useFallbackRef.current = true;
      analyzeFrameBasic();
    }
  }, [analyzeFrameBasic, faceLandmarkerRef, handleViolation, useFallbackRef, videoRef, canvasRef]);

  const startTracking = useCallback(async () => {
    try {
      await loadFaceLandmarker();

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraPermission('granted');
      setIsTracking(true);

      // 3 FPS keeps detection responsive without saturating the main thread.
      detectionIntervalRef.current = setInterval(() => {
        analyzeFrame();
      }, 333);
    } catch (error: any) {
      console.error('Failed to access camera:', error);
      setCameraPermission('denied');

      let errorDesc = 'Camera access denied or unavailable';
      if (error.name === 'NotReadableError') {
        errorDesc = 'Camera is in use by another application';
      } else if (error.name === 'NotAllowedError') {
        errorDesc = 'Camera permission denied';
      }

      recordViolation('FACE_NOT_DETECTED', 'critical', errorDesc, {
        error: error.message,
        name: error.name,
      });
    }
  }, [analyzeFrame, loadFaceLandmarker, recordViolation, videoRef]);

  const stopTracking = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    closeFaceLandmarker();

    setIsTracking(false);
  }, [closeFaceLandmarker]);

  return {
    isTracking,
    cameraPermission,
    startTracking,
    stopTracking,
  };
}
