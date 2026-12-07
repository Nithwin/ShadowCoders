/** A single eye/head tracking violation captured during an attempt. */
export interface TrackingViolation {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  timestamp: number;
}

/** Options accepted by the eye/head tracking hook. */
export interface EyeTrackingOptions {
  attemptId: string;
  enabled: boolean;
  onViolation?: (type: string, description: string) => void;
  warningThreshold?: number;
  severityLevels?: {
    low: number;
    medium: number;
    high: number;
  };
}

/** Aggregated counts for the violation panel. */
export interface TrackingViolationSummary {
  total: number;
  eye: number;
  head: number;
  face: number;
  violations: TrackingViolation[];
}
