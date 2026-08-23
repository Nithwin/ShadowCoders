import axios, { AxiosInstance } from 'axios';

// Extend AxiosInstance to include our refresh promise tracker
interface ExtendedAxiosInstance extends AxiosInstance {
  _refreshPromise?: Promise<string> | null;
}

// Auto-detect API URL from current hostname (supports LAN IP access)
export function getApiBaseUrl(): string {
  // Check environment variable first
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }

  // In browser, auto-detect from current location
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

  // Default to Go backend on localhost:8080
  return 'http://localhost:8080/api/v1';
}

export const api: ExtendedAxiosInstance = axios.create({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};

// Request interceptor to attach Bearer token from localStorage
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return config;
});

// Logout handler to be set by AuthContext
let handleUnauthorized: (() => void) | null = null;

export const setUnauthorizedHandler = (handler: () => void) => {
  handleUnauthorized = handler;
};

// Retry configuration for network errors
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 second

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

api.interceptors.response.use(
  (response) => {
    // Log success for debugging
    if (process.env.NODE_ENV === 'production') {

    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    
    // Log error for debugging, but suppress expected 401s during auth checks
    const isAuthCheck = originalRequest?.url?.includes('/auth/refresh') || originalRequest?.url?.includes('/auth/me') || originalRequest?.url?.includes('/notifications');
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
      console.error(`[API ERROR] ${error.response?.status} ${originalRequest?.url}`, error.response?.data);
    }

    // Suppress console errors for 404s on attempt endpoints (expected behavior)
    if (error.response?.status === 404 && originalRequest.url?.includes('/admin/attempts/')) {
      // Silently handle 404s for attempts - they may not exist yet or have been deleted
      // Mark the error as handled to prevent console logging
      error._isHandled = true;
      // Return a rejected promise but don't log to console
      return Promise.reject(error);
    }

    // Don't intercept refresh or initial auth check requests
    if (originalRequest.url?.includes('/auth/refresh') || 
        originalRequest.url?.includes('/me') ||
        originalRequest.url?.includes('/auth/login')) {
      // If /me fails with 401, trigger logout
      if (error.response?.status === 401 && originalRequest.url?.includes('/me') && handleUnauthorized) {
        handleUnauthorized();
      }
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized - token refresh
    if (error.response?.status === 401 && !originalRequest._isRetry) {
      originalRequest._isRetry = true;

      // Prevent concurrent refresh requests — queue them behind the first one
      if (!api._refreshPromise) {
        api._refreshPromise = api.post('/auth/refresh')
          .then(({ data }) => {
            const token = data?.accessToken || data?.access_token;
            if (!token) {
              throw new Error('No token returned from refresh');
            }
            return token;
          })
          .catch((refreshError) => {
            // Token refresh failed - clear everything and logout
            setAuthToken(null);
            
            if (typeof window !== 'undefined') {
              localStorage.removeItem('accessToken');
            }
            
            if (handleUnauthorized) {
              handleUnauthorized();
            } else if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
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

    // Handle network errors and 5xx server errors with retry logic
    // Only retry for GET, POST, PUT, PATCH requests (not DELETE)
    const retryCount = originalRequest._retryCount || 0;
    const shouldRetry = 
      retryCount < MAX_RETRIES &&
      ['get', 'post', 'put', 'patch'].includes(originalRequest.method?.toLowerCase() || '') &&
      (
        !error.response || // Network error (no response)
        error.response.status >= 500 || // Server error
        error.response.status === 408 || // Request timeout
        error.code === 'ECONNABORTED' || // Request timeout
        error.code === 'ENOTFOUND' || // DNS error
        error.code === 'ECONNRESET' // Connection reset
      );

    if (shouldRetry) {
      originalRequest._retryCount = retryCount + 1;
      
      // Exponential backoff: wait longer for each retry
      const delay = RETRY_DELAY * Math.pow(2, retryCount);
      
      if (process.env.NODE_ENV === 'development') {
        // Retrying request
      }
      
      await sleep(delay);
      
      return api(originalRequest);
    }

    return Promise.reject(error);
  }
);