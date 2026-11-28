import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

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

  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    const { access_token, user: userData } = response.data;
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
