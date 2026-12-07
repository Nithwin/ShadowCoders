/**
 * Gets the API base URL, automatically detecting LAN IP when accessing from different devices
 *
 * Priority:
 * 1. NEXT_PUBLIC_API_URL or NEXT_PUBLIC_API_BASE_URL environment variable
 * 2. Auto-detect from current window location (for LAN access)
 * 3. Default to localhost:8080/api/v1
 */

function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL;
  if (envUrl) {
    return envUrl;
  }

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;

    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return `${protocol}//${hostname}:8080/api/v1`;
    }
  }

  return 'http://localhost:8080/api/v1';
}

/**
 * API base URL resolved once at module load.
 *
 * Prefers environment variables, then auto-detects LAN access from the current
 * window location, and finally falls back to the local Go backend.
 */
export const API_BASE_URL = getApiBaseUrl();
