import { type TrackingViolation } from '@/hooks/eye-tracking/types';

type ReportViolation = (
  type: string,
  description: string,
  severity: TrackingViolation['severity'],
) => void;

/**
 * Fallback face-presence heuristic used when MediaPipe is unavailable.
 *
 * Samples the center of the video frame for extreme brightness or darkness,
 * which usually means the face is missing, facing away, or the lighting is
 * poor.
 *
 * @param video - Video element currently streaming the webcam.
 * @param canvas - Offscreen canvas used to read pixels from the video.
 * @param onViolation - Called when the heuristic suggests a problem.
 */
export function analyzeBasicFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  onViolation: ReportViolation,
): void {
  const ctx = canvas.getContext('2d');

  if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) return;

  try {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = imageData;

    let brightPixels = 0;
    let darkPixels = 0;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const regionSize = Math.min(canvas.width, canvas.height) / 3;

    for (let y = centerY - regionSize / 2; y < centerY + regionSize / 2; y += 2) {
      for (let x = centerX - regionSize / 2; x < centerX + regionSize / 2; x += 2) {
        const idx = (Math.floor(y) * canvas.width + Math.floor(x)) * 4;
        const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;

        if (brightness > 150) brightPixels++;
        if (brightness < 80) darkPixels++;
      }
    }

    const totalPixels = (regionSize * regionSize) / 4;
    const brightRatio = brightPixels / totalPixels;
    const darkRatio = darkPixels / totalPixels;

    if (brightRatio > 0.7) {
      onViolation('LOOKING_AWAY', 'Please keep your face centered in the camera view', 'low');
    } else if (darkRatio > 0.6) {
      onViolation(
        'FACE_NOT_DETECTED',
        'Face not detected - please ensure proper lighting',
        'medium',
      );
    }

    const avgBrightness =
      data.reduce((sum, val, idx) => (idx % 4 === 3 ? sum : sum + val), 0) / (data.length * 0.75);

    if (avgBrightness < 50) {
      onViolation('HEAD_TURNED_AWAY', 'Please keep your head facing forward', 'low');
    }
  } catch (error) {
    console.error('Error in basic face detection:', error);
  }
}
