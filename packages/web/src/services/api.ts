import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/authStore';
import { toast } from '../stores/notificationStore';
import type { ApiResponse, AuthTokens } from '@standard/shared';

// Map common error messages to user-friendly versions
function getUserFriendlyMessage(error: AxiosError<{ error?: { message?: string } }>): string {
  const status = error.response?.status;
  const serverMessage = error.response?.data?.error?.message;

  // If server provided a message, use it (already user-friendly from backend)
  if (serverMessage) {
    return serverMessage;
  }

  // Network errors
  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.';
    }
    return 'Unable to connect to server. Please check your connection.';
  }

  // HTTP status-based messages
  switch (status) {
    case 400:
      return 'Invalid request. Please check your input.';
    case 401:
      return 'Session expired. Please sign in again.';
    case 402:
      return 'Service quota exceeded. Please contact support.';
    case 403:
      return 'You don\'t have permission to do this.';
    case 404:
      return 'The requested resource was not found.';
    case 409:
      return 'This conflicts with existing data.';
    case 422:
      return 'Invalid data provided. Please check your input.';
    case 429:
      return 'Too many requests. Please slow down.';
    case 500:
      return 'Server error. Please try again later.';
    case 502:
    case 503:
    case 504:
      return 'Service temporarily unavailable. Please try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Token refresh state - prevents multiple concurrent refresh attempts
let isRefreshing = false;
let refreshPromise: Promise<string> | null = null;

// Queue of requests waiting for token refresh
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

// Process the queue of waiting requests
function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

// Get the API server origin for static file URLs (uploads, etc.)
// This removes the /api/v1 suffix if present
export function getApiOrigin(): string {
  const baseUrl = import.meta.env.VITE_API_URL || '';
  // If it ends with /api/v1, remove it to get the origin
  if (baseUrl.endsWith('/api/v1')) {
    return baseUrl.slice(0, -7);
  }
  // In development, if no VITE_API_URL is set, default to localhost:3001
  if (!baseUrl && import.meta.env.DEV) {
    return 'http://localhost:3001';
  }
  return baseUrl || '';
}

// Get full URL for uploaded files (logos, etc.)
export function getUploadUrl(path: string | undefined | null): string | null {
  if (!path) return null;
  // If already a full URL or data URL, return as-is
  if (path.startsWith('http') || path.startsWith('data:')) {
    return path;
  }
  // Prepend API origin for relative paths
  return `${getApiOrigin()}${path}`;
}

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token and wait for any ongoing refresh
api.interceptors.request.use(
  async (config: InternalAxiosRequestConfig & { _skipAuth?: boolean }) => {
    // Skip if this is a retry with manually set auth header
    if (config._skipAuth) {
      return config;
    }

    // If a refresh is in progress, wait for it to complete before proceeding
    if (isRefreshing && refreshPromise) {
      try {
        const newToken = await refreshPromise;
        config.headers.Authorization = `Bearer ${newToken}`;
        return config;
      } catch {
        // Refresh failed, proceed without token (will get 401 and handle normally)
      }
    }

    const tokens = useAuthStore.getState().tokens;
    if (tokens?.accessToken) {
      config.headers.Authorization = `Bearer ${tokens.accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle token refresh and show error toasts
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { message?: string } }>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean; _skipAuth?: boolean; _silent?: boolean };

    // Don't try to refresh for login/auth endpoints
    const isAuthEndpoint = originalRequest.url?.includes('/auth/');

    // If error is 401 and we haven't retried yet and it's not an auth endpoint
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      const tokens = useAuthStore.getState().tokens;
      const isAuthenticated = useAuthStore.getState().isAuthenticated;

      // If user thinks they're authenticated but has no tokens, force logout
      if (!tokens?.refreshToken) {
        if (isAuthenticated) {
          console.log('No valid session, logging out');
          toast.warning('Your session has expired. Please sign in again.');
          useAuthStore.getState().logout();
        }
        return Promise.reject(error);
      }

      // If already refreshing, queue this request to retry after refresh completes
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              originalRequest._skipAuth = true;
              resolve(api(originalRequest));
            },
            reject: (err: unknown) => {
              reject(err);
            },
          });
        });
      }

      isRefreshing = true;

      try {
        const response = await axios.post<ApiResponse<AuthTokens>>(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken: tokens.refreshToken }
        );

        if (response.data.success && response.data.data) {
          const newTokens = response.data.data;
          useAuthStore.getState().setTokens(newTokens);
          const newToken = newTokens.accessToken;

          // Process all queued requests with the new token
          processQueue(null, newToken);

          // Retry the original request
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          originalRequest._skipAuth = true;
          return api(originalRequest);
        }
        throw new Error('Refresh failed');
      } catch (refreshError) {
        // Process queue with error - all waiting requests will fail
        processQueue(refreshError, null);

        // Refresh failed - but only logout if it's a definite auth failure (not network error)
        const refreshAxiosError = refreshError as AxiosError;
        if (refreshAxiosError.response?.status === 401 || refreshAxiosError.response?.status === 403) {
          console.log('Session expired, logging out');
          toast.warning('Your session has expired. Please sign in again.');
          useAuthStore.getState().logout();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
        refreshPromise = null;
      }
    }

    // Show toast for errors (unless it's an auth endpoint - those handle their own errors)
    // Also skip if the request has _silent flag
    if (!isAuthEndpoint && !originalRequest._silent) {
      const userMessage = getUserFriendlyMessage(error);
      // Show toast for errors - for 401s only if not already handled above
      const isUnhandled401 = error.response?.status === 401 && !originalRequest._retry;
      if (error.response?.status !== 401 || isUnhandled401) {
        toast.error(userMessage);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// Helper functions for common API operations
export async function get<T>(url: string, params?: object): Promise<T> {
  const response = await api.get<ApiResponse<T>>(url, { params });
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

export async function post<T>(url: string, data?: unknown): Promise<T> {
  const response = await api.post<ApiResponse<T>>(url, data);
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

export async function put<T>(url: string, data?: unknown): Promise<T> {
  const response = await api.put<ApiResponse<T>>(url, data);
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

export async function patch<T>(url: string, data?: unknown): Promise<T> {
  const response = await api.patch<ApiResponse<T>>(url, data);
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

export async function del<T>(url: string, config?: { data?: unknown }): Promise<T> {
  const response = await api.delete<ApiResponse<T>>(url, config);
  // 204 No Content has no body - treat as success
  if (response.status === 204) {
    return undefined as T;
  }
  if (!response.data?.success) {
    throw new Error(response.data?.error?.message || 'Request failed');
  }
  return response.data.data!;
}
