import { useEffect, useRef } from 'react';
import { type Attempt } from '@/types/exam';
import {
  isAttemptActive,
  isModalOpen,
  isPageReload,
  isWithinInitialLoad,
  type WarningNotifier,
} from '@/hooks/cheating-prevention/utils';

/**
 * Watches tab visibility and window focus to flag tab or application switches.
 *
 * Reloads, the initial load grace period, and open dialogs are ignored so the
 * student is not warned for legitimate navigation.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useVisibilityGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  const lastFocusTimeRef = useRef<number>(0);
  const initialLoadTimeRef = useRef<number>(0);

  useEffect(() => {
    const now = Date.now();
    initialLoadTimeRef.current = now;
    lastFocusTimeRef.current = now;
  }, []);

  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    if (initialLoadTimeRef.current === 0) {
      initialLoadTimeRef.current = Date.now();
      lastFocusTimeRef.current = Date.now();
    }

    const handleVisibilityChange = () => {
      if (isWithinInitialLoad(initialLoadTimeRef.current) || isPageReload()) return;
      if (isModalOpen()) return;

      if (document.hidden) {
        notifyWarning('Tab switching or window minimized');
      }
    };

    const handleBlur = () => {
      if (isWithinInitialLoad(initialLoadTimeRef.current)) return;
      if (isModalOpen()) return;

      notifyWarning('Window lost focus');
    };

    const handleFocus = () => {
      if (isWithinInitialLoad(initialLoadTimeRef.current)) {
        lastFocusTimeRef.current = Date.now();
        return;
      }

      const timeDiff = Date.now() - lastFocusTimeRef.current;
      if (timeDiff > 2000) {
        notifyWarning('Focus lost for too long');
      }
      lastFocusTimeRef.current = Date.now();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [attempt, notifyWarning]);
}
