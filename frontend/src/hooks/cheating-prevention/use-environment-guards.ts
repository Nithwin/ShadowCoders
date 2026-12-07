import { useEffect, useRef } from 'react';
import { type Attempt } from '@/types/exam';
import {
  didScreenConfigurationChange,
  isAttemptActive,
  isDeveloperToolsOpen,
  type WarningNotifier,
} from '@/hooks/cheating-prevention/utils';

/**
 * Periodically checks for an open developer tools panel and warns once when it
 * first becomes visible.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useDevToolsGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  const devToolsOpenRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    let devToolsCheckInterval: NodeJS.Timeout | null = null;

    const checkDevTools = () => {
      if (isDeveloperToolsOpen()) {
        if (!devToolsOpenRef.current) {
          devToolsOpenRef.current = true;
          notifyWarning('Developer Tools detected');
        }
      } else {
        devToolsOpenRef.current = false;
      }
    };

    devToolsCheckInterval = setInterval(checkDevTools, 500);

    const handleResize = () => {
      checkDevTools();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      if (devToolsCheckInterval) {
        clearInterval(devToolsCheckInterval);
        devToolsCheckInterval = null;
      }
      window.removeEventListener('resize', handleResize);
    };
  }, [attempt, notifyWarning]);
}

/**
 * Watches the window's screen position and dimensions to detect a move to
 * another monitor.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useScreenConfigurationGuard(
  attempt: Attempt | null,
  notifyWarning: WarningNotifier,
) {
  const screenCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    let previous = {
      x: window.screenX,
      y: window.screenY,
      width: window.screen.width,
      height: window.screen.height,
    };

    const checkScreenChange = () => {
      const current = {
        x: window.screenX,
        y: window.screenY,
        width: window.screen.width,
        height: window.screen.height,
      };

      if (didScreenConfigurationChange(previous, current)) {
        notifyWarning('Screen configuration changed (External monitor?)');
      }

      previous = current;
    };

    screenCheckIntervalRef.current = setInterval(checkScreenChange, 1000);

    return () => {
      if (screenCheckIntervalRef.current) {
        clearInterval(screenCheckIntervalRef.current);
        screenCheckIntervalRef.current = null;
      }
    };
  }, [attempt, notifyWarning]);
}

/**
 * Detects Print Screen key presses and clears the clipboard so the screenshot
 * cannot be pasted into the exam.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useScreenshotGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || (e.shiftKey && e.key === 'PrintScreen')) {
        e.preventDefault();
        notifyWarning('Screenshot attempt detected');
        navigator.clipboard?.writeText('').catch(() => {});
      }
    };

    document.addEventListener('keyup', handleKeyUp);

    return () => {
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, [attempt, notifyWarning]);
}

/**
 * Disables image dragging and restricts opening links in new tabs.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useBrowserFeatureGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const handleImageDrag = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
        return false;
      }
    };

    const handleLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'A' && (e.ctrlKey || e.metaKey || e.shiftKey)) {
        e.preventDefault();
        notifyWarning('Opening links in new tab is restricted');
        return false;
      }
    };

    document.addEventListener('dragstart', handleImageDrag);
    document.addEventListener('click', handleLinkClick, { capture: true });

    return () => {
      document.removeEventListener('dragstart', handleImageDrag);
      document.removeEventListener('click', handleLinkClick, { capture: true });
    };
  }, [attempt, notifyWarning]);
}

/**
 * Removes iframes injected into the page, since they can be used to load
 * outside assistance during an exam.
 *
 * @param attempt - Attempt being taken.
 * @param notifyWarning - Called with a human-readable warning reason.
 */
export function useIframeGuard(attempt: Attempt | null, notifyWarning: WarningNotifier) {
  useEffect(() => {
    if (!isAttemptActive(attempt)) return;

    const checkForIframes = () => {
      const iframes = document.querySelectorAll('iframe');
      if (iframes.length > 0) {
        notifyWarning('Unauthorized iframe detected');
        iframes.forEach((iframe) => {
          iframe.remove();
        });
      }
    };

    const observer = new MutationObserver(checkForIframes);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    const checkInterval = setInterval(checkForIframes, 2000);

    return () => {
      observer.disconnect();
      clearInterval(checkInterval);
    };
  }, [attempt, notifyWarning]);
}
