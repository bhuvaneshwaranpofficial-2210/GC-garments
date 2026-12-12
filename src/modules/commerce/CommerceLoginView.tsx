import React, { useEffect, useState } from 'react';
import {
  ShoppingBag,
  Lock,
  UserPlus,
  KeyRound,
  ArrowRightLeft,
  ExternalLink,
  CheckCircle2,
  ArrowLeft,
  Mail,
} from 'lucide-react';
import { PasswordVisibilityButton, FormErrorSummary } from '../../design-system';

export interface CommerceAdminUser {
  adminId: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  scope: 'COMMERCE_ADMIN';
}

interface CommerceLoginViewProps {
  onLoginSuccess: (user: CommerceAdminUser) => void;
  onSwitchToErp: () => void;
  onBackToPublic: () => void;
}

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

export const CommerceLoginView: React.FC<CommerceLoginViewProps> = ({
  onLoginSuccess,
  onSwitchToErp,
  onBackToPublic,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');

  // Sign-In state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Sign-Up state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupUsername, setSignupUsername] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  // Forgot / Reset state
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Support deep links like /commerce/login?action=reset&email=...&code=... or ?mode=signup
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const initialMode = params.get('mode');
    const qEmail = params.get('email');
    const qCode = params.get('code');
    if (action === 'reset') {
      setMode('reset');
      if (qEmail) setResetEmail(qEmail);
      if (qCode) setResetCode(qCode);
    } else if (initialMode === 'signup') {
      setMode('signup');
    } else if (initialMode === 'forgot') {
      setMode('forgot');
    }
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/commerce/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: identifier.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Invalid E-commerce credentials');
        return;
      }
      onLoginSuccess(data.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/commerce/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: signupEmail.trim(),
          username: signupUsername.trim() || undefined,
          password: signupPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Unable to create E-Commerce account.');
        return;
      }
      onLoginSuccess(data.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/commerce/auth/forgot-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Unable to send reset code.');
        return;
      }
      setSuccessMsg(data.message || 'Reset code sent! Enter the 6-digit code below.');
      setMode('reset');
    } catch (err: any) {
      setError(err?.message || 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/commerce/auth/reset-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail.trim(),
          code: resetCode.trim(),
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Unable to reset password.');
        return;
      }
      setIdentifier(resetEmail.trim());
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('login');
      setSuccessMsg(data.message || 'Password updated! Please sign in with your new password.');
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    'w-full h-10 px-3.5 text-sm bg-white text-[#080808] border border-[#D6B66B] rounded-[7px] placeholder:text-[#4A3E2D]/75 focus:outline-none focus:border-[#B89545] focus:ring-2 focus:ring-[#D6B66B]/30';

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-[#080808] flex items-center justify-center p-4 management-shell">
      <div className="max-w-md w-full bg-[#080808] border border-[#D6B66B] rounded-[12px] shadow-2xl overflow-hidden">
        {/* Obsidian Black × Champagne Gold Header */}
        <div className="bg-[#111111] text-white p-5 space-y-1.5 border-b border-[#D6B66B]/30">
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#D6B66B] font-semibold">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Giriraj City Garments</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">E-Commerce Management</h1>
          <p className="text-xs text-[#F5EBD0]/85">
            Independent online operations session. Walk-in ERP login does not auto-authenticate here.
          </p>

          {/* Sign In / Sign Up Switcher */}
          {(mode === 'login' || mode === 'signup') && (
            <div className="pt-3 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`h-9 rounded-[7px] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#D6B66B] text-[#080808]'
                    : 'bg-[#080808] text-white border border-[#D6B66B]/35 hover:border-[#D6B66B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`h-9 rounded-[7px] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#D6B66B] text-[#080808]'
                    : 'bg-[#080808] text-white border border-[#D6B66B]/35 hover:border-[#D6B66B]'
                }`}
              >
                Sign Up
              </button>
            </div>
          )}
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4 bg-[#080808]">
          <FormErrorSummary error={error} />

          {successMsg && (
            <div className="flex items-start gap-2 rounded-[7px] bg-[#E7F6EE] border border-[#168451]/40 px-3 py-2.5 text-xs font-semibold text-[#105C3B]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#168451]" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* ── SIGN IN FORM ── */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1.5">
                  Username or Email
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@girirajcitygarments.com"
                  className={inputCls}
                  required
                  autoFocus
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[12px] font-semibold text-[#F5EBD0]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (identifier.includes('@')) setResetEmail(identifier.trim());
                      switchMode('forgot');
                    }}
                    className="text-[11.5px] font-semibold text-[#D6B66B] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${inputCls} pr-10`}
                    required
                  />
                  <PasswordVisibilityButton
                    visible={showPassword}
                    onToggle={() => setShowPassword((v) => !v)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-[#4A3E2D] hover:text-[#080808]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{loading ? 'Signing in...' : 'Sign In to E-Commerce'}</span>
              </button>
            </form>
          )}

          {/* ── SIGN UP FORM ── */}
          {mode === 'signup' && (
            <form onSubmit={handleSignupSubmit} className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className={inputCls}
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@girirajcitygarments.com"
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Username <span className="text-[#D6B66B]/75 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={signupUsername}
                  onChange={(e) => setSignupUsername(e.target.value)}
                  placeholder="Leave blank to use email"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showSignupPassword ? 'text' : 'password'}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Min 8 chars (upper, lower, number, symbol)"
                    className={`${inputCls} pr-10`}
                    required
                  />
                  <PasswordVisibilityButton
                    visible={showSignupPassword}
                    onToggle={() => setShowSignupPassword((v) => !v)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-[#4A3E2D] hover:text-[#080808]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Confirm Password
                </label>
                <input
                  type={showSignupPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className={inputCls}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{loading ? 'Creating Account...' : 'Create E-Commerce Account'}</span>
              </button>
            </form>
          )}

          {/* ── FORGOT PASSWORD FORM ── */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">Forgot Password</span>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D6B66B] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>
              <p className="text-xs text-[#F5EBD0]/80">
                Enter your E-Commerce email or username. We will send a 6-digit password reset code.
              </p>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1.5">
                  Email or Username
                </label>
                <input
                  type="text"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="admin@girirajcitygarments.com"
                  className={inputCls}
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{loading ? 'Sending Code...' : 'Send 6-Digit Reset Code'}</span>
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-xs font-semibold text-[#D6B66B] hover:underline cursor-pointer"
                >
                  Already have a reset code? Enter it now
                </button>
              </div>
            </form>
          )}

          {/* ── RESET PASSWORD FORM ── */}
          {mode === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">Reset Password</span>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D6B66B] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Email or Username
                </label>
                <input
                  type="text"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="admin@girirajcitygarments.com"
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  6-Digit Reset Code
                </label>
                <input
                  type="text"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className={`${inputCls} tracking-[0.2em] font-mono`}
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars (upper, lower, number, symbol)"
                    className={`${inputCls} pr-10`}
                    required
                  />
                  <PasswordVisibilityButton
                    visible={showNewPassword}
                    onToggle={() => setShowNewPassword((v) => !v)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 text-[#4A3E2D] hover:text-[#080808]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#F5EBD0] mb-1">
                  Confirm New Password
                </label>
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className={inputCls}
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 rounded-[7px] bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{loading ? 'Updating Password...' : 'Reset Password'}</span>
              </button>
            </form>
          )}

          {/* Footer Navigation Links */}
          <div className="pt-3 border-t border-[#D6B66B]/25 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={onSwitchToErp}
              className="inline-flex items-center gap-1.5 text-[#D6B66B] font-semibold hover:underline cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Walk-in ERP Login</span>
            </button>
            <button
              type="button"
              onClick={onBackToPublic}
              className="inline-flex items-center gap-1.5 text-[#F5EBD0]/85 font-semibold hover:text-white cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public Storefront</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
