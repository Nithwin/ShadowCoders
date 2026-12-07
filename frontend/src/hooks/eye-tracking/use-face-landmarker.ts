import { useCallback, useRef } from 'react';

// MediaPipe is browser-only, so the import is deferred until the module runs in
// a browser. Keeping the symbols module-level lets the camera hook reuse them.
let FaceLandmarker: any;
let FilesetResolver: any;

if (typeof window !== 'undefined') {
  import('@mediapipe/tasks-vision').then((module) => {
    FaceLandmarker = module.FaceLandmarker;
    FilesetResolver = module.FilesetResolver;
  });
}

/**
 * Loads and owns the MediaPipe Face Landmarker model.
 *
 * Falls back to the basic brightness detector when the model cannot be loaded
 * (for example on a slow network or a device without GPU support).
 *
 * @returns Refs for the landmarker and fallback mode, plus load and close
 * helpers.
 */
export function useFaceLandmarker() {
  const faceLandmarkerRef = useRef<any>(null);
  const useFallbackRef = useRef<boolean>(false);
  const modelLoadingRef = useRef<boolean>(false);

  const loadFaceLandmarker = useCallback(async (): Promise<boolean> => {
    if (
      modelLoadingRef.current ||
      faceLandmarkerRef.current ||
      !FaceLandmarker ||
      !FilesetResolver
    ) {
      return false;
    }

    modelLoadingRef.current = true;

    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
      );

      faceLandmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 2, // Detect two faces so a second person can be flagged.
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      useFallbackRef.current = false;
      modelLoadingRef.current = false;
      return true;
    } catch (error) {
      console.error('❌ Failed to load MediaPipe Face Landmarker:', error);
      useFallbackRef.current = true;
      faceLandmarkerRef.current = null;
      modelLoadingRef.current = false;
      return false;
    }
  }, []);

  const closeFaceLandmarker = useCallback(() => {
    if (faceLandmarkerRef.current) {
      try {
        faceLandmarkerRef.current.close();
      } catch (error) {
        console.error('Error closing face landmarker:', error);
      }
      faceLandmarkerRef.current = null;
    }
  }, []);

  return {
    faceLandmarkerRef,
    useFallbackRef,
    loadFaceLandmarker,
    closeFaceLandmarker,
  };
}
