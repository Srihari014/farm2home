import React, { createContext, useContext, useState, useEffect } from 'react';
import api, { isSignInPreview } from '../services/api';

const AuthContext = createContext(null);
const loginUnavailable = 'The sign-in service is unavailable. Please try again later.';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('f2h_user');
    const token = localStorage.getItem('f2h_token');
    if (savedUser && token) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('f2h_user');
        localStorage.removeItem('f2h_token');
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password, requiredRole) => {
    if (isSignInPreview) throw new Error(loginUnavailable);

    const response = await api.post('/auth/login', { email: email.trim(), password }, { timeout: 15000 }).catch((error) => {
      const { status, data } = error.response ?? {};
      const detail = typeof data?.detail === 'string' ? data.detail : '';

      if (status === 401) throw new Error('Invalid email or password.');
      if (status === 403) throw new Error(detail || 'This account cannot sign in.');
      if (status === 422) throw new Error('Check your email address and password and try again.');
      if (status === 429) throw new Error('Too many sign-in attempts. Please try again later.');
      throw new Error(loginUnavailable);
    });
    const { access_token, user: userData } = response.data ?? {};
    if (typeof access_token !== 'string' || !access_token || !['ADMIN', 'SELLER', 'CONSUMER'].includes(userData?.role)) {
      throw new Error(loginUnavailable);
    }
    if (requiredRole && userData.role !== requiredRole) {
      throw new Error('This account is not authorized to use the Administration Portal.');
    }
    localStorage.setItem('f2h_token', access_token);
    localStorage.setItem('f2h_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const registerConsumer = async (data) => {
    const response = await api.post('/auth/register/consumer', data);
    const { access_token, user: userData } = response.data;
    localStorage.setItem('f2h_token', access_token);
    localStorage.setItem('f2h_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const registerSeller = async (data) => {
    const response = await api.post('/auth/register/seller', data);
    const { access_token, user: userData } = response.data;
    localStorage.setItem('f2h_token', access_token);
    localStorage.setItem('f2h_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('f2h_token');
    localStorage.removeItem('f2h_user');
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSignInPreview,
        login,
        registerConsumer,
        registerSeller,
        logout,
        isAdmin: user?.role === 'ADMIN',
        isSeller: user?.role === 'SELLER',
        isConsumer: user?.role === 'CONSUMER',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
