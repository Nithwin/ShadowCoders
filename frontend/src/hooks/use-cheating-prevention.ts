import { useCallback, useEffect, useRef, useState } from 'react';
import { type Attempt } from '@/types/exam';
import { useVisibilityGuard } from '@/hooks/cheating-prevention/use-visibility-guard';
import {
  useClipboardGuard,
  useContextMenuGuard,
  useKeyboardGuard,
  useSelectionGuard,
} from '@/hooks/cheating-prevention/use-input-guards';
import {
  useBrowserFeatureGuard,
  useDevToolsGuard,
  useIframeGuard,
  useScreenConfigurationGuard,
  useScreenshotGuard,
} from '@/hooks/cheating-prevention/use-environment-guards';

/**
 * Applies the exam anti-cheating guards and reports the warning shown to the
 * student.
 *
 * Guards cover tab/window switching, restricted shortcuts, clipboard and text
 * selection, developer tools, screenshots, external monitors, and injected
 * iframes. Warnings are debounced so overlapping browser events are counted
 * once.
 *
 * @param attempt - Attempt being taken; guards are inactive unless its status
 * is `IN_PROGRESS`.
 * @param onAutoSubmit - Auto-submit callback reserved for when the warning
 * limit is reached. It is stored for future use but not invoked because
 * auto-submit is currently disabled.
 * @param maxTabSwitches - Warning limit before the "limit reached" message is
 * shown. `0` means unlimited.
 * @returns The warning count, whether the warning banner is visible, the
 * warning message, and a setter to dismiss the banner.
 */
export function useCheatingPrevention(
  attempt: Attempt | null,
  onAutoSubmit: (reason: string) => void,
  maxTabSwitches: number | null = 3,
) {
  const [warningCount, setWarningCount] = useState(0);
  const [fullscreenWarning, setFullscreenWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string>('');
  const handleSubmitExamRef = useRef<((reason: string) => void) | null>(null);

  useEffect(() => {
    handleSubmitExamRef.current = onAutoSubmit;
  }, [onAutoSubmit]);

  const lastWarningTimeRef = useRef<number>(0);

  const incrementWarningRef = useRef<((reason: string) => void) | undefined>(undefined);

  useEffect(() => {
    incrementWarningRef.current = (reason: string) => {
      const now = Date.now();
      // The same switch can fire both `blur` and `visibilitychange`; debounce
      // them into a single warning.
      if (now - lastWarningTimeRef.current < 500) {
        return;
      }
      lastWarningTimeRef.current = now;

      setWarningCount((prev) => {
        const newCount = prev + 1;
        const limit = maxTabSwitches === 0 ? Infinity : (maxTabSwitches ?? 3);

        if (limit !== Infinity && newCount >= limit) {
          // Auto-submit on warning limit reached is intentionally disabled
          // until proctoring policy is finalized.
          setWarningMessage(`${reason} (Warning limit reached - Please stay on this page!)`);
          setFullscreenWarning(true);
          setTimeout(() => setFullscreenWarning(false), 5000);
        } else {
          setWarningMessage(reason);
          setFullscreenWarning(true);
          setTimeout(() => setFullscreenWarning(false), 3000);
        }
        return newCount;
      });
    };
  }, [maxTabSwitches]);

  const notifyWarning = useCallback((reason: string) => {
    incrementWarningRef.current?.(reason);
  }, []);

  useVisibilityGuard(attempt, notifyWarning);
  useContextMenuGuard(attempt, notifyWarning);
  useKeyboardGuard(attempt, notifyWarning);
  useSelectionGuard(attempt);
  useClipboardGuard(attempt, notifyWarning);
  useDevToolsGuard(attempt, notifyWarning);
  useScreenConfigurationGuard(attempt, notifyWarning);
  useScreenshotGuard(attempt, notifyWarning);
  useBrowserFeatureGuard(attempt, notifyWarning);
  useIframeGuard(attempt, notifyWarning);

  return {
    warningCount,
    fullscreenWarning,
    warningMessage,
    setFullscreenWarning,
  };
}
