import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Scissors, Lock, Mail, ArrowLeft, User, Phone, Building2, KeyRound, CheckCircle2 } from 'lucide-react';
import { PasswordVisibilityButton, FormErrorSummary } from '../design-system';

export interface StaffUser {
  userId: string;
  username: string;
  email?: string;
  fullName: string;
  role: string;
  branchIds: string[];
  allowedModules?: string[];
  tabPermissions?: Record<string, any>;
}

interface StaffLoginPageProps {
  onLoginSuccess: (user: StaffUser) => void;
  onBackToPublic: () => void;
}

type AuthMode = 'SIGN_IN' | 'SIGN_UP' | 'FORGOT_PASSWORD' | 'RESET_TOKEN' | 'VERIFY_EMAIL' | 'ACTIVATE_ADMIN';

export const StaffLoginPage: React.FC<StaffLoginPageProps> = ({
  onLoginSuccess,
  onBackToPublic,
}) => {
  const [mode, setMode] = useState<AuthMode>('SIGN_IN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  // Sign-Up fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('Front Desk');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Token / Reset / Verify fields
  const [tokenInput, setTokenInput] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('workerAction');
    const tok = params.get('token') || '';
    if (action === 'verify' && tok) {
      setTokenInput(tok);
      setMode('VERIFY_EMAIL');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (action === 'reset' && tok) {
      setTokenInput(tok);
      setMode('RESET_TOKEN');
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (action === 'activate' && tok) {
      setTokenInput(tok);
      setMode('ACTIVATE_ADMIN');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMsg(null);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Email address and password are required.');
      return;
    }
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    const res = await api.loginStaff(email.trim(), password, rememberMe);
    setLoading(false);
    if (!res.ok || !res.user) {
      setError(res.error || 'Invalid credentials.');
      return;
    }
    onLoginSuccess(res.user);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !password) {
      setError('Full name, email address, and password are required.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    setInfoMsg(null);
    const res = await api.registerWorker({
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      department,
      password,
      confirmPassword,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }
    setInfoMsg(res.message || 'Registered. Please verify your email address.');
    setMode('VERIFY_EMAIL');
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) {
      setError('Verification token is required.');
      return;
    }
    setLoading(true);
    setError(null);
    const res = await api.verifyWorkerEmail(tokenInput.trim());
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Verification failed.');
      return;
    }
    setInfoMsg(res.message || 'Email verified. Awaiting Super Admin approval.');
    setMode('SIGN_IN');
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    setError(null);
    const res = await api.forgotWorkerPassword(email.trim());
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Failed to request password reset.');
      return;
    }
    setInfoMsg(res.message || 'Password reset link sent.');
    setMode('RESET_TOKEN');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim() || !newPassword) {
      setError('Reset token and new password are required.');
      return;
    }
    setLoading(true);
    setError(null);
    const res =
      mode === 'ACTIVATE_ADMIN'
        ? await api.activateAdminAccount(tokenInput.trim(), newPassword)
        : await api.resetWorkerPassword(tokenInput.trim(), newPassword);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Password update failed.');
      return;
    }
    setInfoMsg(res.message || 'Password updated. Please sign in.');
    setPassword('');
    setNewPassword('');
    setTokenInput('');
    setMode('SIGN_IN');
  };

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#111111] flex flex-col items-center justify-center p-4 management-shell">
      <div className="w-full max-w-md bg-white rounded-[10px] border border-[#EFE8D8] shadow-sm p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[8px] bg-[#111111] text-white flex items-center justify-center shrink-0">
            <Scissors className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#111111] leading-tight">Giriraj City Garments</h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4A3E2D]">
              Walk-in ERP · Worker Portal
            </p>
          </div>
        </div>

        {/* 3 Clear Options: Sign In | Worker Sign Up | Forgot Password */}
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#FFFDF7] rounded-[8px] border border-[#EFE8D8] text-xs font-bold">
          <button
            type="button"
            onClick={() => switchMode('SIGN_IN')}
            className={`py-2 rounded-[6px] cursor-pointer transition-colors ${
              mode === 'SIGN_IN' ? 'bg-[#111111] text-white' : 'text-[#4A3E2D] hover:text-[#111111]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('SIGN_UP')}
            className={`py-2 rounded-[6px] cursor-pointer transition-colors ${
              mode === 'SIGN_UP' || mode === 'VERIFY_EMAIL'
                ? 'bg-[#111111] text-white'
                : 'text-[#4A3E2D] hover:text-[#111111]'
            }`}
          >
            Worker Sign Up
          </button>
          <button
            type="button"
            onClick={() => switchMode('FORGOT_PASSWORD')}
            className={`py-2 rounded-[6px] cursor-pointer transition-colors ${
              mode === 'FORGOT_PASSWORD' || mode === 'RESET_TOKEN'
                ? 'bg-[#111111] text-white'
                : 'text-[#4A3E2D] hover:text-[#111111]'
            }`}
          >
            Forgot Password
          </button>
        </div>

        <FormErrorSummary error={error} />

        {infoMsg && (
          <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode === 'SIGN_IN' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="worker@girirajcitygarments.com"
                  className="w-full h-[42px] !pl-10 pr-4 rounded-[8px] border border-[#EFE8D8] focus:border-[#1A1710] focus:outline-none text-sm font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full h-[42px] !pl-10 pr-11 rounded-[8px] border border-[#EFE8D8] focus:border-[#1A1710] focus:outline-none text-sm font-medium"
                />
                <PasswordVisibilityButton
                  visible={showPassword}
                  onToggle={() => setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-[8px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-[#4A3E2D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#EFE8D8]"
                />
                <span>Remember this session</span>
              </label>
              <button
                type="button"
                onClick={() => switchMode('FORGOT_PASSWORD')}
                className="font-semibold text-[#8F702E] hover:underline cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-[8px] bg-[#111111] hover:bg-[#1A1710] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Signing In...' : 'Sign In with Email'}
            </button>
          </form>
        )}

        {mode === 'SIGN_UP' && (
          <form onSubmit={handleSignUp} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Full Name *</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full h-10 !pl-9 pr-3 rounded-[8px] border border-[#EFE8D8] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 !pl-9 pr-3 rounded-[8px] border border-[#EFE8D8] text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Phone</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full h-10 !pl-8 pr-2 rounded-[8px] border border-[#EFE8D8] text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Department</label>
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full h-10 !pl-8 pr-2 rounded-[8px] border border-[#EFE8D8] text-xs bg-white"
                  >
                    <option value="Front Desk">Front Desk</option>
                    <option value="Cutting">Cutting</option>
                    <option value="Stitching">Stitching</option>
                    <option value="Quality Control">Quality Control</option>
                    <option value="Dispatch">Dispatch</option>
                    <option value="Accounts">Accounts</option>
                    <option value="Inventory">Inventory</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Password *</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, 2 digits, 1 symbol"
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#4A3E2D] mb-1">Confirm *</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-[8px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Submitting...' : 'Create Worker Account'}
            </button>
          </form>
        )}

        {mode === 'VERIFY_EMAIL' && (
          <form onSubmit={handleVerifyEmail} className="space-y-3.5">
            <p className="text-xs text-[#4A3E2D]">
              Paste the verification token sent to your email address. After verification, your account awaits Super Admin approval.
            </p>
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Email verification token"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-mono"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-[8px] bg-[#111111] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify Email'}
            </button>
          </form>
        )}

        {mode === 'FORGOT_PASSWORD' && (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <p className="text-xs text-[#4A3E2D]">
              Enter your registered worker email address to receive a single-use password reset link.
            </p>
            <div>
              <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1.5">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="worker@girirajcitygarments.com"
                  className="w-full h-[42px] !pl-10 pr-4 rounded-[8px] border border-[#EFE8D8] text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-[8px] bg-[#111111] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
            <button
              type="button"
              onClick={() => switchMode('RESET_TOKEN')}
              className="w-full text-xs font-semibold text-[#8F702E] hover:underline cursor-pointer"
            >
              Already have a reset token? Enter token
            </button>
          </form>
        )}

        {(mode === 'RESET_TOKEN' || mode === 'ACTIVATE_ADMIN') && (
          <form onSubmit={handleResetPassword} className="space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
              <KeyRound className="w-4 h-4 text-[#8F702E]" />
              <span>{mode === 'ACTIVATE_ADMIN' ? 'Activate Administrator Account' : 'Set New Password'}</span>
            </div>
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste token from email"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-xs font-mono"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New strong password (min 8 chars, 2 digits, 1 symbol)"
              className="w-full h-10 px-3 rounded-[8px] border border-[#EFE8D8] text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-[8px] bg-[#111111] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Updating...' : 'Save New Password'}
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-[#EFE8D8] flex items-center justify-between text-xs text-[#4A3E2D]">
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-1 hover:text-[#111111] font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Website</span>
          </button>
          <span>Email-Only Access</span>
        </div>
      </div>
    </div>
  );
};
