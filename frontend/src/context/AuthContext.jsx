import React, { createContext, useContext, useState, useEffect } from 'react';
import authService from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('smartserve_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('smartserve_token') || null);
  const [loading, setLoading] = useState(true);

  // Re-verify token and fetch latest user profile on startup
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('smartserve_token');
      if (storedToken) {
        try {
          const res = await authService.getCurrentUser();
          if (res.data?.user) {
            setUser(res.data.user);
            localStorage.setItem('smartserve_user', JSON.stringify(res.data.user));
          }
        } catch (error) {
          console.warn('Session expired or invalid token:', error.message);
          logout();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email, password) => {
    const res = await authService.login({ email, password });
    const { token: receivedToken, user: receivedUser } = res.data;

    setToken(receivedToken);
    setUser(receivedUser);
    localStorage.setItem('smartserve_token', receivedToken);
    localStorage.setItem('smartserve_user', JSON.stringify(receivedUser));

    return receivedUser;
  };

  const setSession = (receivedUser, receivedToken) => {
    setToken(receivedToken);
    setUser(receivedUser);
    localStorage.setItem('smartserve_token', receivedToken);
    localStorage.setItem('smartserve_user', JSON.stringify(receivedUser));
  };

  const registerCustomer = async (data) => {
    const res = await authService.registerCustomer(data);
    // Option A: registration requires 6-digit email OTP verification before JWT is issued
    if (res.data?.token && res.data?.user) {
      setSession(res.data.user, res.data.token);
    }
    return res.data;
  };

  const registerProvider = async (data) => {
    const res = await authService.registerProvider(data);
    return res.data;
  };

  const verifyEmail = async (email, otp) => {
    const res = await authService.verifyEmail(email, otp);
    if (res.data?.token && res.data?.user) {
      setSession(res.data.user, res.data.token);
    }
    return res.data;
  };

  const loginWithGoogle = async (credential, role = 'customer') => {
    const res = await authService.googleLogin(credential, role);
    if (res.data?.token && res.data?.user) {
      setSession(res.data.user, res.data.token);
    }
    return res.data;
  };

  const completePhone = async (phone) => {
    const res = await authService.completePhone(phone);
    if (res.data?.user) {
      const merged = { ...user, ...res.data.user };
      setUser(merged);
      localStorage.setItem('smartserve_user', JSON.stringify(merged));
      return merged;
    }
    return user;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('smartserve_token');
    localStorage.removeItem('smartserve_user');
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!token && !!user,
    role: user?.role || null,
    isCustomer: user?.role === 'customer',
    isProvider: user?.role === 'provider',
    isAdmin: user?.role === 'admin',
    isProviderApproved: user?.role === 'provider' && user?.approvalStatus === 'approved',
    login,
    loginWithGoogle,
    completePhone,
    registerCustomer,
    registerProvider,
    verifyEmail,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

