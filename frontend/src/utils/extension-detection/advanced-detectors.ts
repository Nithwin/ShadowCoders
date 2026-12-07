/**
 * Advanced Detectors
 * Sophisticated detection methods including CSP violations, DevTools, and more
 */

/**
 * Listens for CSP violations caused by extension-injected resources.
 *
 * @param callback - Called with the blocked extension URL when one is detected.
 */
export function setupCSPViolationListener(callback: (extensionUrl: string) => void): void {
  if (typeof document === 'undefined') return;

  document.addEventListener('securitypolicyviolation', (e) => {
    const blockedUri = e.blockedURI || '';

    if (blockedUri.includes('chrome-extension://') || blockedUri.includes('moz-extension://')) {
      callback(blockedUri);
    }
  });
}

/**
 * Detects an open developer tools panel by comparing outer and inner window
 * dimensions.
 *
 * @returns `true` when the viewport is significantly smaller than the window.
 */
export function detectDevTools(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const widthThreshold = 160;
    const heightThreshold = 160;

    const widthDiff = window.outerWidth - window.innerWidth;
    const heightDiff = window.outerHeight - window.innerHeight;

    return widthDiff > widthThreshold || heightDiff > heightThreshold;
  } catch (e) {
    return false;
  }
}

/**
 * Looks for extension URLs in a generated stack trace.
 *
 * @returns `true` when the stack contains a browser extension origin.
 */
export function detectViaStackTrace(): boolean {
  try {
    const err = new Error('stack_trace_check');
    if (err.stack) {
      return err.stack.includes('chrome-extension://') || err.stack.includes('moz-extension://');
    }
  } catch (e) {}

  return false;
}

/**
 * Checks Resource Timing entries for extension-origin requests.
 *
 * @returns `true` when a loaded resource came from a browser extension.
 */
export function checkResourceTiming(): boolean {
  if (typeof performance === 'undefined' || !performance.getEntriesByType) return false;

  try {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];

    return resources.some((resource) => {
      const name = resource.name || '';
      return name.includes('chrome-extension://') || name.includes('moz-extension://');
    });
  } catch (e) {
    return false;
  }
}

/**
 * Scans document stylesheets for extension-injected CSS.
 *
 * @returns `true` when a stylesheet's href uses an extension protocol.
 */
export function checkStylesheets(): boolean {
  if (typeof document === 'undefined') return false;

  try {
    const sheets = document.styleSheets;

    for (let i = 0; i < sheets.length; i++) {
      try {
        const sheet = sheets[i];
        const href = sheet.href || '';

        if (href.includes('chrome-extension://') || href.includes('moz-extension://')) {
          return true;
        }
      } catch (e) {
        // Cross-origin stylesheets will throw - this itself can indicate an extension
        continue;
      }
    }
  } catch (e) {}

  return false;
}

/**
 * Enumerates installed extensions through the privileged `chrome.management`
 * API when the browser exposes it.
 *
 * @returns Names of enabled extensions, or an empty array when the API is
 * unavailable.
 */
export async function getChromeExtensions(): Promise<string[]> {
  const chrome = typeof window !== 'undefined' ? (window as any).chrome : undefined;

  if (!chrome || !chrome.management) {
    return [];
  }

  try {
    const extensions = await chrome.management.getAll();
    return extensions
      .filter((ext: any) => ext.enabled && ext.type === 'extension')
      .map((ext: any) => ext.name);
  } catch (e) {
    return [];
  }
}
