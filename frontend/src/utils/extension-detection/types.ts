/**
 * Extension Detection Types
 * Shared type definitions for the extension detection system
 */

/** Describes the extensions found by a detection scan. */
export interface ExtensionDetectionResult {
  hasExtensions: boolean;
  detectedExtensions: string[];
  message: string;
}
