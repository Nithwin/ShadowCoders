import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getApiBaseUrl } from '@/lib/api';

/**
 * Merges conditional class names and resolves conflicting Tailwind utilities.
 *
 * @param inputs - Class values accepted by `clsx`.
 * @returns The merged class string.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Resolves a possibly-relative image path against the backend host.
 *
 * Absolute URLs and data URIs are returned unchanged. Relative paths are
 * prefixed with the API origin (the base URL without its `/api` suffix).
 *
 * @param url - Image path from the API.
 * @returns An absolute URL, or `undefined` when no path was provided.
 */
export function getAbsoluteImageUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http') || url.startsWith('data:')) return url;

  const apiBase = getApiBaseUrl();
  const serverRoot = apiBase.replace(/\/api$/, '');

  if (url.startsWith('/')) {
    return `${serverRoot}${url}`;
  }
  return `${serverRoot}/${url}`;
}

/**
 * Copies text to the clipboard, falling back to `execCommand` in non-secure
 * contexts where the async Clipboard API is unavailable.
 *
 * @param text - Text to place on the clipboard.
 * @returns `true` when the copy succeeded, otherwise `false`.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    throw new Error('Clipboard API unavailable');
  } catch (err) {
    // execCommand is deprecated but still works in non-secure contexts.
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;

      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      textArea.style.top = '0';
      document.body.appendChild(textArea);

      textArea.focus();
      textArea.select();

      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);

      if (successful) return true;
      else throw new Error('execCommand failed');
    } catch (fallbackErr) {
      console.error('Failed to copy to clipboard:', fallbackErr);
      return false;
    }
  }
}
