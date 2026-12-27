import api from './api';

export const authService = {
  // Universal login for Customer, Provider, and Admin
  login: async (credentials) => {
    return await api.post('/auth/login', credentials);
  },

  // Customer self-registration
  registerCustomer: async (customerData) => {
    return await api.post('/auth/register/customer', customerData);
  },

  // Provider self-registration (subject to admin approval)
  registerProvider: async (providerData) => {
    return await api.post('/auth/register/provider', providerData);
  },

  // Email OTP Verification (Option A security hardening)
  verifyEmail: async (email, otp) => {
    return await api.post('/auth/verify-email', { email, otp });
  },

  resendOtp: async (email) => {
    return await api.post('/auth/resend-otp', { email }, { timeout: 20000 });
  },

  // Google OAuth 2.0 Sign-In & First-time phone completion
  googleLogin: async (credential, role = 'customer') => {
    return await api.post('/auth/google', { credential, role });
  },

  completePhone: async (phone) => {
    return await api.patch('/auth/complete-phone', { phone });
  },

  // Fetch current user profile
  getCurrentUser: async () => {
    return await api.get('/auth/me');
  },

  // Health check to test backend + database connectivity
  checkHealth: async () => {
    return await api.get('/health');
  },

  // Forgot & Reset Password
  forgotPassword: async (email) => {
    return await api.post('/auth/forgot-password', { email }, { timeout: 20000 });
  },

  resetPassword: async (token, password) => {
    return await api.post('/auth/reset-password', { token, password });
  },
};

export default authService;

