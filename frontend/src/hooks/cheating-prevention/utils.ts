import { type Attempt } from '@/types/exam';

/**
 * Callback used by the anti-cheating guards to surface a warning to the user.
 */
export type WarningNotifier = (reason: string) => void;

/**
 * Tells whether anti-cheating guards should currently be active.
 *
 * @param attempt - Attempt being taken, or `null` before it loads.
 * @returns `true` while the attempt is `IN_PROGRESS`.
 */
export function isAttemptActive(attempt: Attempt | null): boolean {
  return attempt?.status === 'IN_PROGRESS';
}

/**
 * Detects whether the page was reached through a browser reload.
 *
 * Used to ignore the focus/visibility noise that reloads create, because Page
 * Visibility and Navigation Timing behave differently across browsers.
 *
 * @returns `true` when the current navigation type is `reload`.
 */
export function isPageReload(): boolean {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return false;

  const navigationEntries = performance.getEntriesByType(
    'navigation',
  ) as PerformanceNavigationTiming[];
  if (navigationEntries.length > 0) {
    return navigationEntries[0].type === 'reload';
  }

  // Older browsers only expose the deprecated performance.navigation API.
  if ('navigation' in performance && (performance as any).navigation) {
    return (performance as any).navigation.type === 1; // RELOAD = 1
  }

  return false;
}

/**
 * Checks the grace period after mount during which focus events are ignored.
 *
 * @param startedAt - Timestamp captured when the hook first mounted.
 * @param windowMs - Length of the grace period in milliseconds.
 * @returns `true` while still inside the grace period.
 */
export function isWithinInitialLoad(startedAt: number, windowMs = 5000): boolean {
  return Date.now() - startedAt < windowMs;
}

/**
 * Checks for an open dialog or popover overlay.
 *
 * Interacting with an application dialog (for example "Report Issue") should
 * not count as leaving the exam, so guards skip warnings while one is open.
 *
 * @returns `true` when a dialog or open overlay is present in the DOM.
 */
export function isModalOpen(): boolean {
  return Boolean(
    document.querySelector('[role="dialog"]') || document.querySelector('[data-state="open"]'),
  );
}

/**
 * Detects an open browser developer tools panel via viewport size mismatch.
 *
 * @returns `true` when the outer window is significantly larger than the
 * rendered viewport.
 */
export function isDeveloperToolsOpen(): boolean {
  const widthThreshold = window.outerWidth - window.innerWidth > 160;
  const heightThreshold = window.outerHeight - window.innerHeight > 160;
  return widthThreshold || heightThreshold;
}

/**
 * Compares two screen snapshots to detect a monitor or resolution change.
 *
 * @param previous - Previous screen coordinates and dimensions.
 * @param next - Current screen coordinates and dimensions.
 * @returns `true` when the window moved or the screen size changed.
 */
export function didScreenConfigurationChange(
  previous: { x: number; y: number; width: number; height: number },
  next: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    Math.abs(next.x - previous.x) > 100 ||
    Math.abs(next.y - previous.y) > 100 ||
    next.width !== previous.width ||
    next.height !== previous.height
  );
}
