import axios, { type AxiosInstance } from 'axios';

// Extend AxiosInstance to include our refresh promise tracker
interface ExtendedAxiosInstance extends AxiosInstance {
  _refreshPromise?: Promise<string> | null;
}

/**
 * Resolves the API base URL for the current environment.
 *
 * Prefers `NEXT_PUBLIC_API_BASE_URL`, then derives a same-host URL on port 8080
 * when the app is opened via a LAN IP, and finally falls back to localhost.
 *
 * @returns The API base URL including the `/api/v1` suffix.
 */
export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }

  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;

    // If accessing via LAN IP (not localhost), use the same IP for API
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      // Use the same hostname but port 8080 for Go backend
      const apiUrl = `${protocol}//${hostname}:8080/api/v1`;
      return apiUrl;
    }
  }

  return 'http://localhost:8080/api/v1';
}

/**
 * Shared Axios instance for the application API.
 *
 * Adds bearer auth, refreshes tokens once for concurrent 401s, and retries
 * idempotent requests with exponential backoff.
 */
export const api: ExtendedAxiosInstance = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
});

/**
 * Sets or clears the bearer token used by the shared API client.
 *
 * @param token - Access token, or `null` to remove the header.
 */
export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};

// Logout handler to be set by AuthContext
let handleUnauthorized: (() => void) | null = null;

/**
 * Registers the handler invoked when refresh fails and the session expires.
 *
 * @param handler - Callback that clears auth state and redirects to login.
 */
export const setUnauthorizedHandler = (handler: () => void) => {
  handleUnauthorized = handler;
};

// Retry configuration for network errors
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    const isAuthCheck =
      originalRequest?.url?.includes('/auth/refresh') ||
      originalRequest?.url?.includes('/auth/me') ||
      originalRequest?.url?.includes('/notifications');
    const isUnauthorized = error.response?.status === 401;

    const isForbiddenKeywordValidation =
      error.response?.status === 400 &&
      originalRequest?.url?.includes('/student/attempts/') &&
      originalRequest?.url?.includes('/responses') &&
      String(error.response?.data?.message || error.response?.data?.error?.message || '')
        .toLowerCase()
        .includes('forbidden keyword');

    // Suppress logging for all 401s as they are handled by retry/logout logic,
    // and for expected forbidden-keyword validation responses.
    if (!isAuthCheck && !isUnauthorized && !isForbiddenKeywordValidation) {
      console.error(
        `[API ERROR] ${error.response?.status} ${originalRequest?.url}`,
        error.response?.data,
      );
    }

    // Suppress console errors for 404s on attempt endpoints (expected behavior)
    if (error.response?.status === 404 && originalRequest.url?.includes('/admin/attempts/')) {
      // Silently handle 404s for attempts - they may not exist yet or have been deleted
      // Mark the error as handled to prevent console logging
      error._isHandled = true;
      // Return a rejected promise but don't log to console
      return Promise.reject(error);
    }

    if (
      originalRequest.url?.includes('/auth/refresh') ||
      originalRequest.url?.includes('/me') ||
      originalRequest.url?.includes('/auth/login')
    ) {
      // If /me fails with 401, trigger logout
      if (
        error.response?.status === 401 &&
        originalRequest.url?.includes('/me') &&
        handleUnauthorized
      ) {
        handleUnauthorized();
      }
      return Promise.reject(error);
    }

    // A single shared refresh promise prevents concurrent refresh races.
    if (error.response?.status === 401 && !originalRequest._isRetry) {
      originalRequest._isRetry = true;

      // Prevent concurrent refresh requests — queue them behind the first one
      if (!api._refreshPromise) {
        api._refreshPromise = api
          .post('/auth/refresh')
          .then(({ data }) => data.accessToken)
          .catch((refreshError) => {
            // Token refresh failed - clear everything and logout
            setAuthToken(null);

            if (typeof window !== 'undefined') {
              localStorage.removeItem('accessToken');
            }

            if (handleUnauthorized) {
              handleUnauthorized();
            } else if (
              typeof window !== 'undefined' &&
              !window.location.pathname.includes('/login')
            ) {
              window.location.href = '/login';
            }

            throw refreshError;
          })
          .finally(() => {
            api._refreshPromise = null;
          });
      }

      try {
        const newAccessToken = await api._refreshPromise;

        setAuthToken(newAccessToken);

        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', newAccessToken);
        }

        originalRequest.headers['Authorization'] = `Bearer ${newAccessToken}`;

        return api(originalRequest);
      } catch (refreshError) {
        // Refresh already handled the logout above — reject cleanly
        return Promise.reject(refreshError);
      }
    }

    // Only retry idempotent-ish methods; DELETE is deliberately excluded.
    const retryCount = originalRequest._retryCount || 0;
    const shouldRetry =
      retryCount < MAX_RETRIES &&
      ['get', 'post', 'put', 'patch'].includes(originalRequest.method?.toLowerCase() || '') &&
      (!error.response || // Network error (no response)
        error.response.status >= 500 || // Server error
        error.response.status === 408 || // Request timeout
        error.code === 'ECONNABORTED' || // Request timeout
        error.code === 'ENOTFOUND' || // DNS error
        error.code === 'ECONNRESET'); // Connection reset

    if (shouldRetry) {
      originalRequest._retryCount = retryCount + 1;

      // Exponential backoff prevents hammering a failing backend.
      const delay = RETRY_DELAY * Math.pow(2, retryCount);

      await sleep(delay);

      return api(originalRequest);
    }

    return Promise.reject(error);
  },
);
