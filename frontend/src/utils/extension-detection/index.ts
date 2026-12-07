/**
 * Extension Detection System
 * Main orchestrator that combines all detection methods
 */

import type { ExtensionDetectionResult } from '@/utils/extension-detection/types';
import { PROBE_EXTENSION_IDS } from '@/utils/extension-detection/constants';
import {
  detectInjectedElements,
  scanDOMAttributes,
  detectInjectedIframes,
} from '@/utils/extension-detection/dom-scanner';
import { findExtensionIdsInChrome } from '@/utils/extension-detection/memory-scanner';
import { checkExtensionByResource } from '@/utils/extension-detection/resource-checker';
import {
  setupCSPViolationListener,
  detectDevTools,
  detectViaStackTrace,
  checkResourceTiming,
  checkStylesheets,
  getChromeExtensions,
} from '@/utils/extension-detection/advanced-detectors';
import { detectByHoneypot } from '@/utils/extension-detection/honeypot-detector';

/**
 * Runs the synchronous extension checks and aggregates the result.
 *
 * Covers WebDriver, DevTools, injected DOM elements and iframes, extension ids
 * found in browser globals, resource timing, injected stylesheets, and stack
 * traces.
 *
 * @returns Detection result with a deduplicated list of findings.
 */
export function detectBrowserExtensions(): ExtensionDetectionResult {
  const detectedExtensions: string[] = [];
  let hasExtensions = false;

  if (typeof navigator !== 'undefined' && navigator.webdriver) {
    hasExtensions = true;
    detectedExtensions.push('WebDriver Detected');
  }

  // Method 0.5: chrome.management.getAll() - Most reliable but async
  // This will be handled in the async version

  setupCSPViolationListener((extensionUrl) => {
    if (!detectedExtensions.includes('Extension (CSP Violation)')) {
      detectedExtensions.push('Extension (CSP Violation)');
    }
  });

  if (detectDevTools()) {
    hasExtensions = true;
    if (!detectedExtensions.includes('DevTools Open')) {
      detectedExtensions.push('DevTools Open');
    }
  }

  const injectedElements = detectInjectedElements();
  if (injectedElements.length > 0) {
    hasExtensions = true;
    injectedElements.forEach((el) => {
      if (!detectedExtensions.includes(el)) {
        detectedExtensions.push(el);
      }
    });
  }

  const foundIds = findExtensionIdsInChrome();
  if (foundIds.length > 0) {
    hasExtensions = true;
    foundIds.forEach((id) => {
      if (!detectedExtensions.includes(`Extension ID: ${id}`)) {
        detectedExtensions.push(`Extension ID: ${id}`);
      }
    });
  }

  const domAttributes = scanDOMAttributes();
  if (domAttributes.length > 0) {
    hasExtensions = true;
    domAttributes.forEach((attr) => {
      // Clean up the attribute name to be more readable if possible
      // e.g. "data-extension-id" -> "Extension: data-extension-id"
      const name = attr.startsWith('data-') ? attr.replace('data-', '') : attr;
      const formatted = `Extension Injector: ${name}`;
      if (!detectedExtensions.includes(formatted)) {
        detectedExtensions.push(formatted);
      }
    });
  }

  if (detectInjectedIframes()) {
    hasExtensions = true;
    if (!detectedExtensions.includes('Extension Iframe')) {
      detectedExtensions.push('Extension Iframe');
    }
  }

  if (checkResourceTiming()) {
    hasExtensions = true;
    if (!detectedExtensions.includes('Extension (Resource Timing)')) {
      detectedExtensions.push('Extension (Resource Timing)');
    }
  }

  if (checkStylesheets()) {
    hasExtensions = true;
    if (!detectedExtensions.includes('Extension Stylesheet')) {
      detectedExtensions.push('Extension Stylesheet');
    }
  }

  if (detectViaStackTrace()) {
    hasExtensions = true;
    if (!detectedExtensions.includes('Injected Script (Stack Trace)')) {
      detectedExtensions.push('Injected Script (Stack Trace)');
    }
  }

  if (hasExtensions || detectedExtensions.length > 0) {
    return {
      hasExtensions: true,
      detectedExtensions:
        detectedExtensions.length > 0 ? detectedExtensions : ['Unidentified Extension'],
      message:
        'Security Alert: Browser extensions detected. You must disable ALL extensions or use an Incognito/Private window (with extensions disabled) to start the exam.',
    };
  }

  return {
    hasExtensions: false,
    detectedExtensions: [],
    message: '',
  };
}

/**
 * Runs the synchronous checks plus asynchronous extension probes.
 *
 * Adds `chrome.management` enumeration, resource probing for known extension
 * ids, and the honeypot detector on top of the synchronous result.
 *
 * @returns Detection result with a deduplicated list of findings.
 */
export async function detectBrowserExtensionsAsync(): Promise<ExtensionDetectionResult> {
  return new Promise((resolve) => {
    let detectedExtensions: string[] = [];
    let hasExtensions = false;

    // First, do an immediate synchronous check
    const immediateResult = detectBrowserExtensions();
    if (immediateResult.hasExtensions) {
      detectedExtensions = [...immediateResult.detectedExtensions];
      hasExtensions = true;
    }

    getChromeExtensions().then((extensions) => {
      if (extensions.length > 0) {
        hasExtensions = true;
        extensions.forEach((name) => {
          if (!detectedExtensions.includes(name)) {
            detectedExtensions.push(name);
          }
        });
      }

      const probePromises = PROBE_EXTENSION_IDS.map((id) => checkExtensionByResource(id));

      const honeypotPromise = detectByHoneypot();

      Promise.all([...probePromises, honeypotPromise]).then((results) => {
        const probeResults = results.slice(0, PROBE_EXTENSION_IDS.length);
        probeResults.forEach((exists, index) => {
          if (exists === true) {
            hasExtensions = true;
            const extensionId = PROBE_EXTENSION_IDS[index];
            if (!detectedExtensions.includes(`Probed Extension: ${extensionId}`)) {
              detectedExtensions.push(`Probed Extension: ${extensionId}`);
            }
          }
        });

        const honeypotResult = results[results.length - 1] as string[];
        if (Array.isArray(honeypotResult) && honeypotResult.length > 0) {
          hasExtensions = true;
          honeypotResult.forEach((item) => {
            if (!detectedExtensions.includes(item)) {
              detectedExtensions.push(item);
            }
          });
        }

        if (hasExtensions || detectedExtensions.length > 0) {
          resolve({
            hasExtensions: true,
            detectedExtensions:
              detectedExtensions.length > 0 ? detectedExtensions : ['Unidentified Extension'],
            message:
              'Security Alert: Browser extensions detected. You must disable ALL extensions or use an Incognito/Private window (with extensions disabled) to start the exam.',
          });
        } else {
          resolve({
            hasExtensions: false,
            detectedExtensions: [],
            message: '',
          });
        }
      });
    });
  });
}

/** Result returned by both extension detection entry points. */
export type { ExtensionDetectionResult } from '@/utils/extension-detection/types';
