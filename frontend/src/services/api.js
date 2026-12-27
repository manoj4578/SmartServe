import axios from 'axios';

const getDefaultApiUrl = () => {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api/v1`;
  }
  return 'http://localhost:5000/api/v1';
};

const API_BASE_URL = import.meta.env.VITE_API_URL || getDefaultApiUrl();

// Central Axios instance for all HTTP requests to backend
// 45s timeout accommodates Render Free Tier cold starts (~30-40s wake-up)
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 45000,
});

/**
 * Fire-and-forget wake-up ping so a sleeping Render backend starts booting
 * as soon as a visitor opens the site. Never throws or affects auth state.
 */
export const wakeUpBackend = () => {
  if (typeof fetch !== 'function') return;
  fetch(`${API_BASE_URL}/ping`, { method: 'GET', cache: 'no-store' }).catch(() => {});
};

// Request Interceptor: Attach JWT Token if stored
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('smartserve_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Standardize error handling
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred.';

    // If unauthorized, clean up expired session
    if (error.response?.status === 401) {
      localStorage.removeItem('smartserve_token');
      localStorage.removeItem('smartserve_user');
    }

    return Promise.reject({
      message,
      statusCode: error.response?.status || 500,
      errors: error.response?.data?.errors || null,
      raw: error,
    });
  }
);

export default api;

