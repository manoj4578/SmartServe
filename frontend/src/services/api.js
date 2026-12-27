import axios from 'axios';

const getDefaultApiUrl = () => {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api/v1`;
  }
  return 'http://localhost:5000/api/v1';
};

const API_BASE_URL = import.meta.env.VITE_API_URL || getDefaultApiUrl();

// Central Axios instance for all HTTP requests to backend
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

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

