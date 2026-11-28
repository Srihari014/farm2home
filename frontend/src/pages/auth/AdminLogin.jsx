import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Mail, Lock, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SignInPreviewNotice } from './SignInPreviewNotice';

export const AdminLogin = () => {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, isSignInPreview } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setError('');
    setLoading(true);

    try {
      await login(fields.get('email'), fields.get('password'), 'ADMIN');
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-gray-200 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-xl bg-gray-900 text-emerald-400 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            Administration Portal
          </h2>
          <p className="text-xs text-gray-500">
            Platform governance, seller approvals & oversight
          </p>
        </div>

        {isSignInPreview && <SignInPreviewNotice />}

        {error && (
          <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-login-email" className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1">
              Admin Email
            </label>
            <div className="relative">
              <input
                type="email"
                id="admin-login-email"
                name="email"
                autoComplete="username"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
              <Mail className="pointer-events-none w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label htmlFor="admin-login-password" className="text-xs font-bold text-gray-700 uppercase tracking-wider block mb-1">
              Admin Password
            </label>
            <div className="relative">
              <input
                type="password"
                id="admin-login-password"
                name="password"
                autoComplete="current-password"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
              <Lock className="pointer-events-none w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || isSignInPreview}
            className="w-full py-3 rounded-xl bg-gray-900 hover:bg-black text-white font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogIn className="w-4 h-4 text-emerald-400" />
            <span>{isSignInPreview ? 'Sign-in unavailable' : loading ? 'Verifying admin authorization...' : 'Sign In as Administrator'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
