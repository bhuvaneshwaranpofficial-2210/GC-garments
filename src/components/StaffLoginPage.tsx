import React, { useState } from 'react';
import { api } from '../services/api';
import { Scissors, Lock, User, ArrowLeft } from 'lucide-react';
import { PasswordVisibilityButton, FormErrorSummary } from '../design-system';

export interface StaffUser {
  userId: string;
  username: string;
  fullName: string;
  role: string;
  branchIds: string[];
}

interface StaffLoginPageProps {
  onLoginSuccess: (user: StaffUser) => void;
  onBackToPublic: () => void;
}

export const StaffLoginPage: React.FC<StaffLoginPageProps> = ({
  onLoginSuccess,
  onBackToPublic,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Username and password are required.');
      return;
    }
    setLoading(true);
    setError(null);
    const res = await api.loginStaff(username.trim(), password);
    setLoading(false);

    if (!res.ok || !res.user) {
      setError(res.error || 'Invalid credentials.');
      return;
    }
    onLoginSuccess(res.user);
  };

  return (
    <div className="min-h-screen bg-[#F0EFEB] text-[#2B211E] flex flex-col items-center justify-center p-4 management-shell">
      <div className="w-full max-w-md bg-white rounded-[10px] border border-[#D7D1C9] shadow-sm p-6 sm:p-7 space-y-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#2B211E] text-white flex items-center justify-center shrink-0">
            <Scissors className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#2B211E] leading-tight">Giriraj City Garments</h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#706862]">
              Walk-in ERP · Staff Sign In
            </p>
          </div>
        </div>

        <FormErrorSummary error={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1.5">
              Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#706862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter staff username"
                className="w-full h-[42px] !pl-10 pr-4 rounded-[8px] border border-[#D7D1C9] focus:border-[#3B2B25] focus:outline-none text-sm font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-[#706862] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#706862] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full h-[42px] !pl-10 pr-11 rounded-[8px] border border-[#D7D1C9] focus:border-[#3B2B25] focus:outline-none text-sm font-medium"
              />
              <PasswordVisibilityButton
                visible={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-[8px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-[8px] bg-[#2B211E] hover:bg-[#3B2B25] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Signing In...' : 'Sign In to Walk-in ERP'}
          </button>
        </form>

        <div className="pt-3 border-t border-[#D7D1C9] flex items-center justify-between text-xs text-[#706862]">
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-1 hover:text-[#2B211E] font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Website</span>
          </button>
          <span>Role-Based Access</span>
        </div>
      </div>
    </div>
  );
};
