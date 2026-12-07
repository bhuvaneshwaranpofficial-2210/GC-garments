import React, { useState } from 'react';
import { ShoppingBag, Lock, ArrowRightLeft, ExternalLink } from 'lucide-react';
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

export const CommerceLoginView: React.FC<CommerceLoginViewProps> = ({
  onLoginSuccess,
  onSwitchToErp,
  onBackToPublic,
}) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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

  return (
    <div className="min-h-screen bg-[#111318] text-[#E8EAF0] flex items-center justify-center p-4 management-shell">
      <div className="max-w-md w-full bg-[#1D212A] border border-[#303642] rounded-[8px] shadow-2xl overflow-hidden">
        <div className="bg-[#171A21] text-[#E8EAF0] p-6 space-y-1.5 border-b border-[#303642]">
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#C69B45] font-semibold">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Giriraj City Garments</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#E8EAF0]">E-Commerce Management</h1>
          <p className="text-xs text-[#929AAA]">
            Independent online operations session (`gcg_commerce_session`). Walk-in ERP login does not auto-authenticate here.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <FormErrorSummary error={error} />

          <div>
            <label className="block text-[12px] font-semibold text-[#929AAA] mb-1.5">
              Username or Email
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin@girirajcitygarments.com"
              className="w-full h-11 px-3.5 text-sm bg-[#252A35] text-[#E8EAF0] border border-[#303642] rounded-lg focus:outline-none focus:border-[#C69B45]"
              required
              autoFocus
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#929AAA] mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 pl-3.5 pr-11 text-sm bg-[#252A35] text-[#E8EAF0] border border-[#303642] rounded-lg focus:outline-none focus:border-[#C69B45]"
                required
              />
              <PasswordVisibilityButton
                visible={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 -translate-y-1/2 text-[#929AAA] hover:text-[#E8EAF0]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#C69B45] hover:bg-[#C7AD83] text-[#111318] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{loading ? 'Signing in...' : 'Sign In to E-Commerce'}</span>
          </button>

          <div className="pt-3 border-t border-[#303642] flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={onSwitchToErp}
              className="inline-flex items-center gap-1.5 text-[#C69B45] font-semibold hover:underline cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Walk-in ERP Login</span>
            </button>
            <button
              type="button"
              onClick={onBackToPublic}
              className="inline-flex items-center gap-1.5 text-[#929AAA] font-semibold hover:text-[#E8EAF0] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Public Storefront</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
