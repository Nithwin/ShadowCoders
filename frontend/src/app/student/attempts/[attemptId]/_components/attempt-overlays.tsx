'use client';

import FullscreenWarning from '@/features/student/components/exam/fullscreen-warning';
import FullscreenRequirement from '@/features/student/components/exam/fullscreen-requirement';
import KeyboardViolationPopup from '@/features/student/components/exam/keyboard-violation-popup';
import { ProctoringInitialDialog } from '@/features/student/components/exam/proctoring-initial-dialog';

interface AttemptOverlaysProps {
  attemptId: string;
  showKeyboardViolation: boolean;
  onViolationResolved: () => void;
  warningCount: number;
  showFullscreenWarning: boolean;
  maxTabSwitches?: number | null;
  showFullscreenRequirement: boolean;
  onEnterFullscreen: () => void;
  showProctoringDialog: boolean;
  enableProctoring?: boolean;
  onProctoringReady: () => void;
  onProctoringCancel: () => void;
}

/**
 * Modal and banner layer for an exam attempt: keyboard-violation lock, tab
 * warnings, the fullscreen gate, and the proctoring camera setup.
 *
 * @param props - Component props.
 * @param props.attemptId - Attempt being taken.
 * @param props.showKeyboardViolation - Opens the admin-review overlay.
 * @param props.onViolationResolved - Clears the violation state after review.
 * @param props.warningCount - Number of fullscreen exits recorded.
 * @param props.showFullscreenWarning - Shows the fullscreen warning banner.
 * @param props.maxTabSwitches - Configured warning limit.
 * @param props.showFullscreenRequirement - Shows the blocking fullscreen gate.
 * @param props.onEnterFullscreen - Requests fullscreen from the browser.
 * @param props.showProctoringDialog - Opens the proctoring setup dialog.
 * @param props.enableProctoring - Whether the exam has proctoring enabled.
 * @param props.onProctoringReady - Called once camera permission is granted.
 * @param props.onProctoringCancel - Called when the student declines proctoring.
 * @returns The overlay layer.
 */
export function AttemptOverlays({
  attemptId,
  showKeyboardViolation,
  onViolationResolved,
  warningCount,
  showFullscreenWarning,
  maxTabSwitches,
  showFullscreenRequirement,
  onEnterFullscreen,
  showProctoringDialog,
  enableProctoring,
  onProctoringReady,
  onProctoringCancel,
}: AttemptOverlaysProps) {
  return (
    <>
      <KeyboardViolationPopup
        show={showKeyboardViolation}
        onResolved={onViolationResolved}
        attemptId={attemptId}
      />
      <FullscreenWarning
        warningCount={warningCount}
        show={showFullscreenWarning}
        maxTabSwitches={maxTabSwitches}
      />

      {showFullscreenRequirement && <FullscreenRequirement onEnterFullscreen={onEnterFullscreen} />}

      {showProctoringDialog && enableProctoring && (
        <ProctoringInitialDialog
          attemptId={attemptId}
          onProctoringReady={onProctoringReady}
          onCancel={onProctoringCancel}
        />
      )}
    </>
  );
}
