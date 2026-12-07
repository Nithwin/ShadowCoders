// MediaPipe Face Mesh landmark indices used for eye aspect ratio and gaze
// estimation. These indices are stable for the Face Landmarker model.
/** Landmark indices around the left eye, ordered for the EAR formula. */
export const LEFT_EYE_INDICES = [33, 160, 158, 133, 153, 144];
/** Landmark indices around the right eye, ordered for the EAR formula. */
export const RIGHT_EYE_INDICES = [362, 385, 387, 263, 373, 380];

/** Face Mesh index of the nose tip. */
export const NOSE_TIP = 1;
/** Face Mesh index of the left iris center. */
export const LEFT_EYE_CENTER = 468;
/** Face Mesh index of the right iris center. */
export const RIGHT_EYE_CENTER = 473;

/** A single normalized MediaPipe landmark. */
export interface Landmark {
  x: number;
  y: number;
  z: number;
}

/**
 * Calculates the Eye Aspect Ratio (EAR) used to distinguish blinks from
 * sustained eye closure.
 *
 * @param landmarks - Face landmark array returned by MediaPipe.
 * @param indices - Six landmark indices describing one eye.
 * @returns The EAR value, or `0.3` (a normal-open value) if the calculation
 * fails.
 */
export function calculateEAR(landmarks: Landmark[], indices: number[]): number {
  try {
    const p1 = landmarks[indices[0]];
    const p2 = landmarks[indices[1]];
    const p3 = landmarks[indices[2]];
    const p4 = landmarks[indices[3]];
    const p5 = landmarks[indices[4]];
    const p6 = landmarks[indices[5]];

    const vertical1 = Math.sqrt(
      Math.pow(p2.x - p6.x, 2) + Math.pow(p2.y - p6.y, 2) + Math.pow(p2.z - p6.z, 2),
    );

    const vertical2 = Math.sqrt(
      Math.pow(p3.x - p5.x, 2) + Math.pow(p3.y - p5.y, 2) + Math.pow(p3.z - p5.z, 2),
    );

    const horizontal = Math.sqrt(
      Math.pow(p1.x - p4.x, 2) + Math.pow(p1.y - p4.y, 2) + Math.pow(p1.z - p4.z, 2),
    );

    return (vertical1 + vertical2) / (2.0 * horizontal);
  } catch {
    return 0.3;
  }
}

/**
 * Estimates head yaw and pitch from the nose tip and iris centers.
 *
 * @param landmarks - Face landmark array returned by MediaPipe.
 * @returns Head rotation values scaled to approximate degrees.
 */
export function calculateHeadPose(landmarks: Landmark[]): { yaw: number; pitch: number } {
  try {
    const noseTip = landmarks[NOSE_TIP];
    const leftEye = landmarks[LEFT_EYE_CENTER];
    const rightEye = landmarks[RIGHT_EYE_CENTER];

    const eyeCenterX = (leftEye.x + rightEye.x) / 2;
    const yaw = (noseTip.x - eyeCenterX) * 100;

    const eyeCenterY = (leftEye.y + rightEye.y) / 2;
    const pitch = (noseTip.y - eyeCenterY) * 100;

    return { yaw, pitch };
  } catch {
    return { yaw: 0, pitch: 0 };
  }
}

/**
 * Estimates how far the gaze deviates from the center of the eye line.
 *
 * @param landmarks - Face landmark array returned by MediaPipe.
 * @returns Normalized horizontal and vertical gaze deviation.
 */
export function calculateGazeDirection(landmarks: Landmark[]): {
  horizontal: number;
  vertical: number;
} {
  try {
    const noseTip = landmarks[NOSE_TIP];
    const leftEye = landmarks[LEFT_EYE_CENTER];
    const rightEye = landmarks[RIGHT_EYE_CENTER];

    const eyeCenterX = (leftEye.x + rightEye.x) / 2;
    const eyeCenterY = (leftEye.y + rightEye.y) / 2;

    return {
      horizontal: Math.abs(noseTip.x - eyeCenterX),
      vertical: Math.abs(noseTip.y - eyeCenterY),
    };
  } catch {
    return { horizontal: 0, vertical: 0 };
  }
}
