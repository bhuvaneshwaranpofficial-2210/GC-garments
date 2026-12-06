import React, { useState } from 'react';
import { CustomerRecord } from '../types/order';
import { useOrder } from '../context/OrderContext';
import { api } from '../services/api';
import { User, LogOut, Save, BookOpen, AlertCircle, Lock, Eye, EyeOff, Mail, CheckCircle2 } from 'lucide-react';
import { CustomerSecuritySessionsPanel } from './CustomerSecuritySessionsPanel';

interface CustomerAccountPageProps {
  initialSection?: string;
  initialOrderId?: string;
  loggedInCustomer: CustomerRecord | null;
  onLogin: (cust: CustomerRecord) => void;
  onLogout: () => void;
  onTrackOrder: (orderId: string) => void;
  onSectionChange?: (section: string) => void;
  onOpenDesignStudio?: () => void;
  onOpenTailoring?: () => void;
  onOpenWishlist?: () => void;
  wishlistCount?: number;
}

const ACCOUNT_TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'orders', label: 'Orders' },
  { id: 'measurements', label: 'Measurements' },
  { id: 'designs', label: 'Saved Designs' },
  { id: 'tailoring-requests', label: 'Tailoring Requests' },
  { id: 'addresses', label: 'Addresses' },
  { id: 'payments', label: 'Payments' },
  { id: 'wishlist', label: 'Wishlist' },
  { id: 'security', label: 'Security' },
];

export const CustomerAccountPage: React.FC<CustomerAccountPageProps> = ({
  initialSection = 'profile',
  initialOrderId,
  loggedInCustomer,
  onLogin,
  onLogout,
  onTrackOrder,
  onSectionChange,
  onOpenDesignStudio,
  onOpenTailoring,
  onOpenWishlist,
  wishlistCount = 0,
}) => {
  const { savedOrders, updateCustomerRecord } = useOrder();
  const [activeSection, setActiveSection] = useState<string>(initialSection || 'profile');
  const [tailoringRequests, setTailoringRequests] = useState<any[]>([]);
  const [savedProfiles, setSavedProfiles] = useState<any[]>([]);
  const [quoteActionMsg, setQuoteActionMsg] = useState<string | null>(null);
  const [commerceOrders, setCommerceOrders] = useState<any[]>([]);
  const [retryingOrderNo, setRetryingOrderNo] = useState<string | null>(null);
  const [retryFeedback, setRetryFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleRetryPayment = async (ord: any) => {
    const orderNo = String(ord.orderNumber || ord.orderId || '');
    if (!orderNo) return;
    setRetryingOrderNo(orderNo);
    setRetryFeedback(null);
    try {
      const res = await fetch(`/api/customer/orders/${encodeURIComponent(orderNo)}/retry-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRetryFeedback({
          type: 'err',
          text: json.error || 'Could not initiate payment retry right now.',
        });
      } else {
        const rzp = (window as any).Razorpay;
        if (typeof rzp === 'function' && json.keyId && json.razorpayOrderId) {
          const rzpInstance = new rzp({
            key: json.keyId,
            amount: json.amount,
            currency: json.currency || 'INR',
            order_id: json.razorpayOrderId,
            name: 'Giriraj City Garments',
            description: `Order #${orderNo}`,
          });
          rzpInstance.open();
          setRetryFeedback({
            type: 'ok',
            text: `Razorpay retry session opened for #${orderNo} (Order ref: ${json.razorpayOrderId}).`,
          });
        } else {
          setRetryFeedback({
            type: 'ok',
            text: `Razorpay payment order ${json.razorpayOrderId} prepared for #${orderNo} (₹${Number((json.amount || 0) / 100).toLocaleString('en-IN')}).`,
          });
        }
      }
    } catch {
      setRetryFeedback({ type: 'err', text: 'Network error preparing Razorpay retry.' });
    } finally {
      setRetryingOrderNo(null);
    }
  };
  const [customerAddresses, setCustomerAddresses] = useState<any[]>([]);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    doorNo: '',
    street: '',
    areaLocation: '',
    city: '',
    district: '',
    state: '',
    pinCode: '',
    landmark: '',
    isDefault: true,
  });
  const [addrPinStatus, setAddrPinStatus] = useState<{ serviceable: boolean; message: string } | null>(null);
  const [addrMsg, setAddrMsg] = useState<string | null>(null);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialSection) setActiveSection(initialSection);
  }, [initialSection]);

  React.useEffect(() => {
    const cleanPhone = (loggedInCustomer?.primaryPhone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) return;
    fetch(`/api/public/tailoring/requests?phone=${encodeURIComponent(cleanPhone)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.requests)) setTailoringRequests(d.requests);
      })
      .catch(() => {});
    fetch(`/api/public/tailoring/measurements?phone=${encodeURIComponent(cleanPhone)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.profiles)) setSavedProfiles(d.profiles);
      })
      .catch(() => {});
  }, [loggedInCustomer?.primaryPhone]);

  React.useEffect(() => {
    if (!loggedInCustomer?.customerId) return;
    fetch('/api/customer/orders', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.orders)) setCommerceOrders(d.orders);
      })
      .catch(() => {});
    fetch('/api/customer/addresses', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.addresses)) setCustomerAddresses(d.addresses);
      })
      .catch(() => {});
  }, [loggedInCustomer?.customerId]);

  const handleQuotationAction = async (requestId: string, action: 'APPROVE' | 'REQUEST_REVISION') => {
    setQuoteActionMsg(null);
    const cleanPhone = (loggedInCustomer?.primaryPhone || '').replace(/\D/g, '').slice(-10);
    const res = await fetch(`/api/public/tailoring/requests/${encodeURIComponent(requestId)}/quotation-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        phone: cleanPhone,
        note: action === 'REQUEST_REVISION' ? 'Customer requested quotation revision' : undefined,
      }),
    });
    const data = await res.json();
    if (res.ok && data.ok && data.request) {
      setTailoringRequests((prev) => prev.map((r) => (r.requestId === requestId ? data.request : r)));
      setQuoteActionMsg(
        action === 'APPROVE'
          ? `Quotation approved for ${requestId}. Status: APPROVED_AWAITING_PAYMENT (payment on hold).`
          : `Revision requested for ${requestId}.`
      );
    }
  };

  const selectSection = (sec: string) => {
    setActiveSection(sec);
    if (onSectionChange) onSectionChange(sec);
  };

  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'OTP_VERIFY' | 'FORGOT' | 'RESET'>('LOGIN');
  const [otpPurpose, setOtpPurpose] = useState<'REGISTER' | 'LOGIN'>('LOGIN');
  const [firstNameInput, setFirstNameInput] = useState('');
  const [lastNameInput, setLastNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [otpInput, setOtpInput] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const pwRules = {
    minLen: passwordInput.length >= 8,
    twoDigits: (passwordInput.match(/\d/g) || []).length >= 2,
    lower: /[a-z]/.test(passwordInput),
    special: /[^A-Za-z0-9]/.test(passwordInput),
    matches: passwordInput.length > 0 && passwordInput === confirmPasswordInput,
  };

  const [editName, setEditName] = useState(loggedInCustomer?.customerName || '');
  const [editPhone, setEditPhone] = useState(loggedInCustomer?.primaryPhone || '');
  const [editAddress, setEditAddress] = useState(loggedInCustomer?.fullAddress || '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const applyLoggedInCustomer = (cust: any) => {
    const mapped: CustomerRecord = {
      customerId: cust.customerId,
      customerName: cust.customerName,
      primaryPhone: cust.primaryPhone,
      relationshipType: 'None',
      husbandName: '',
      fatherName: '',
      secondaryPhone: '',
      additionalPhones: [],
      doorNo: cust.doorNo || '',
      street: cust.street || '',
      areaLocation: cust.areaLocation || '',
      city: cust.city || '',
      state: cust.state || '',
      pinCode: cust.pinCode || '',
      fullAddress: cust.fullAddress || '',
    };
    setEditName(mapped.customerName);
    setEditPhone(mapped.primaryPhone);
    setEditAddress(mapped.fullAddress || '');
    onLogin(mapped);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!emailInput.trim() || !passwordInput) {
      setError('Email address and password are required.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email: emailInput.trim(), password: passwordInput }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok) {
      setError(data.error || 'Invalid email or password.');
      return;
    }
    setOtpPurpose('LOGIN');
    setOtpInput('');
    setResendCooldown(60);
    setInfoMsg(`A 6-digit verification OTP has been sent to ${emailInput.trim()}.`);
    setMode('OTP_VERIFY');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!firstNameInput.trim() || !lastNameInput.trim() || !phoneInput.trim() || !emailInput.trim()) {
      setError('All mandatory fields are required.');
      return;
    }
    if (!pwRules.minLen || !pwRules.twoDigits || !pwRules.lower || !pwRules.special || !pwRules.matches) {
      setError('Please meet all password strength requirements and confirm your password.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        firstName: firstNameInput.trim(),
        lastName: lastNameInput.trim(),
        primaryPhone: phoneInput.trim(),
        email: emailInput.trim(),
        password: passwordInput,
        confirmPassword: confirmPasswordInput,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok) {
      setError(data.error || 'Registration failed.');
      return;
    }
    setOtpPurpose('REGISTER');
    setOtpInput('');
    setResendCooldown(60);
    setInfoMsg(`A 6-digit verification OTP has been sent to ${emailInput.trim()}.`);
    setMode('OTP_VERIFY');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!otpInput.trim() || otpInput.trim().length !== 6) {
      setError('Please enter the 6-digit OTP code.');
      return;
    }
    setLoading(true);
    const endpoint = otpPurpose === 'REGISTER' ? '/api/auth/verify-email' : '/api/auth/verify-login-otp';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        email: emailInput.trim(),
        otp: otpInput.trim(),
        rememberMe,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok || !data.customer) {
      setError(data.error || 'Invalid or expired OTP.');
      return;
    }
    applyLoggedInCustomer(data.customer);
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setError(null);
    const res = await fetch('/api/auth/resend-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput.trim(), purpose: otpPurpose }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Could not resend OTP.');
      return;
    }
    setResendCooldown(60);
    setInfoMsg(`A fresh 6-digit OTP has been sent to ${emailInput.trim()}.`);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: emailInput.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error || 'Unable to process request.');
      return;
    }
    setInfoMsg(data.message || 'If an account exists, a reset OTP has been sent.');
    setOtpInput('');
    setPasswordInput('');
    setConfirmPasswordInput('');
    setMode('RESET');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pwRules.minLen || !pwRules.twoDigits || !pwRules.lower || !pwRules.special || !pwRules.matches) {
      setError('Please meet all password strength requirements.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: emailInput.trim(),
        otp: otpInput.trim(),
        newPassword: passwordInput,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok) {
      setError(data.error || 'Password reset failed.');
      return;
    }
    setInfoMsg('Password reset successfully. Please sign in with your new password.');
    setPasswordInput('');
    setMode('LOGIN');
  };

  const handleUpdateProfile = async () => {
    if (!loggedInCustomer) return;
    setError(null);
    setSavedMsg(null);
    const res = await updateCustomerRecord(loggedInCustomer.customerId, {
      customerName: editName.trim(),
      primaryPhone: editPhone.trim(),
      fullAddress: editAddress.trim(),
    });
    if (!res.ok || !res.customer) {
      setError(res.error || 'Could not update profile.');
      return;
    }
    onLogin(res.customer);
    setSavedMsg('Profile updated! Existing Customer ID preserved.');
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/customer/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    onLogout();
  };

  if (!loggedInCustomer) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-7 shadow-sm space-y-5">
          {(mode === 'LOGIN' || mode === 'REGISTER') && (
            <div className="flex items-center gap-2 border-b border-[#E8E4DC] pb-3">
              <button
                type="button"
                onClick={() => { setMode('LOGIN'); setError(null); setInfoMsg(null); }}
                className={`flex-1 py-2 rounded-[6px] text-sm font-semibold cursor-pointer ${
                  mode === 'LOGIN' ? 'bg-[#171717] text-white' : 'text-[#777777]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('REGISTER'); setError(null); setInfoMsg(null); }}
                className={`flex-1 py-2 rounded-[6px] text-sm font-semibold cursor-pointer ${
                  mode === 'REGISTER' ? 'bg-[#171717] text-white' : 'text-[#777777]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-[8px] bg-[#F7F5EF] border border-[#171717] text-red-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-[8px] bg-[#F7F5EF] border border-[#C8B88A] text-[#242424] text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#171717] flex-shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode === 'OTP_VERIFY' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#242424]">Verify Email OTP</h2>
              <p className="text-xs text-[#777777]">Enter the 6-digit code sent to <strong>{emailInput}</strong> (valid for 5 minutes).</p>
              <input
                required
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                className="w-full px-4 py-3 rounded-[6px] border border-[#E8E4DC] text-center text-lg font-bold tracking-[0.4em]"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-[6px] bg-[#171717] hover:bg-[#0D0D0D] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  onClick={handleResendOtp}
                  className="text-[#171717] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
                <button type="button" onClick={() => setMode(otpPurpose === 'REGISTER' ? 'REGISTER' : 'LOGIN')} className="text-[#777777] cursor-pointer">
                  Back
                </button>
              </div>
            </form>
          )}

          {mode === 'FORGOT' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#242424]">Forgot Password</h2>
              <div>
                <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Registered Email *</label>
                <input
                  required
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full py-3 rounded-[6px] bg-[#171717] text-white text-sm font-semibold cursor-pointer">
                {loading ? 'Sending...' : 'Send Reset OTP'}
              </button>
              <button type="button" onClick={() => setMode('LOGIN')} className="w-full text-xs text-[#777777] cursor-pointer">
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'RESET' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#242424]">Reset Password</h2>
              <input
                required
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                type={showPassword ? 'text' : 'password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="New strong password"
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                type={showPassword ? 'text' : 'password'}
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder="Confirm new password"
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <button type="submit" disabled={loading} className="w-full py-3 rounded-[6px] bg-[#171717] text-white text-sm font-semibold cursor-pointer">
                {loading ? 'Resetting...' : 'Update Password'}
              </button>
            </form>
          )}

          {(mode === 'LOGIN' || mode === 'REGISTER') && (
            <form onSubmit={mode === 'LOGIN' ? handleLogin : handleRegister} className="space-y-4">
              {mode === 'REGISTER' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#777777] mb-1">First Name *</label>
                      <input
                        required
                        type="text"
                        value={firstNameInput}
                        onChange={(e) => setFirstNameInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Last Name *</label>
                      <input
                        required
                        type="text"
                        value={lastNameInput}
                        onChange={(e) => setLastNameInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Mobile Number *</label>
                    <input
                      required
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full !pl-11 pr-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Password *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password"
                    className="w-full !pl-11 pr-10 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'REGISTER' && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Confirm Password *</label>
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
                    />
                  </div>
                  <div className="p-3 rounded-[8px] bg-[#F7F5EF] border border-[#E8E4DC] text-[11px] space-y-1">
                    <p className={pwRules.minLen ? 'text-[#171717] font-semibold' : 'text-[#777777]'}>
                      {pwRules.minLen ? '✓' : '•'} Minimum 8 characters
                    </p>
                    <p className={pwRules.twoDigits ? 'text-[#171717] font-semibold' : 'text-[#777777]'}>
                      {pwRules.twoDigits ? '✓' : '•'} At least 2 numerical digits
                    </p>
                    <p className={pwRules.lower ? 'text-[#171717] font-semibold' : 'text-[#777777]'}>
                      {pwRules.lower ? '✓' : '•'} At least 1 lowercase letter
                    </p>
                    <p className={pwRules.special ? 'text-[#171717] font-semibold' : 'text-[#777777]'}>
                      {pwRules.special ? '✓' : '•'} At least 1 special character
                    </p>
                    <p className={pwRules.matches ? 'text-[#171717] font-semibold' : 'text-[#777777]'}>
                      {pwRules.matches ? '✓' : '•'} Passwords match
                    </p>
                  </div>
                </>
              )}

              {mode === 'LOGIN' && (
                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-[#777777] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember Me (90 days)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('FORGOT'); setError(null); }}
                    className="text-[#171717] font-semibold hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-[6px] bg-[#171717] hover:bg-[#0D0D0D] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Please wait...' : mode === 'LOGIN' ? 'Sign In with Email OTP' : 'Sign Up & Verify Email'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const myOrders = savedOrders.filter((o) => o.customer.customerId === loggedInCustomer.customerId);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-[6px] bg-[#171717]/10 text-[#171717] flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase text-[#171717]">
              Customer ID: {loggedInCustomer.customerId}
            </span>
            <h1 className="font-luxury-serif text-2xl font-bold text-[#242424]">{loggedInCustomer.customerName}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="px-4 py-2 rounded-[6px] border border-[#E8E4DC] text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {ACCOUNT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectSection(t.id)}
            className={`px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
              activeSection === t.id
                ? 'bg-[#171717] text-white border-[#171717]'
                : 'bg-white text-[#242424] border-[#E8E4DC] hover:border-[#171717]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Edit Personal Info (updates existing customerId) */}
      {(activeSection === 'profile' || activeSection === 'addresses') && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">
            {activeSection === 'addresses' ? 'Saved Address' : 'Personal Information'}
          </h2>
          {savedMsg && <p className="text-xs font-semibold text-[#171717]">{savedMsg}</p>}
          {error && <p className="text-xs font-semibold text-[#171717]">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Mobile Number</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-[#777777] mb-1">Delivery Address</label>
              <textarea
                rows={2}
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={handleUpdateProfile}
            className="px-6 py-2.5 rounded-[6px] bg-[#242424] hover:bg-[#171717] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Profile</span>
          </button>
        </div>
      )}

      {/* Multi-Address Book */}
      {activeSection === 'addresses' && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-5">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">
            Saved Delivery Addresses ({customerAddresses.length})
          </h2>
          {addrMsg && <p className="text-xs font-semibold text-[#171717]">{addrMsg}</p>}
          {customerAddresses.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {customerAddresses.map((addr) => (
                <div key={addr.id} className="p-4 rounded-[8px] border border-[#E8E4DC] space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-[#171717]">
                      {addr.label || 'Home'} {addr.isDefault ? '· Default' : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch(`/api/customer/addresses/${encodeURIComponent(addr.id)}`, {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              credentials: 'include',
                              body: JSON.stringify({ isDefault: true }),
                            });
                            if (r.ok) {
                              setCustomerAddresses((prev) =>
                                prev.map((a) => ({ ...a, isDefault: a.id === addr.id }))
                              );
                            }
                          }}
                          className="text-[11px] font-semibold text-[#171717] hover:underline cursor-pointer"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await fetch(`/api/customer/addresses/${encodeURIComponent(addr.id)}`, {
                            method: 'DELETE',
                            credentials: 'include',
                          });
                          if (r.ok) {
                            setCustomerAddresses((prev) => prev.filter((a) => a.id !== addr.id));
                          }
                        }}
                        className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <p className="text-[#242424]">
                    {[addr.addressLine1, addr.city, addr.state]
                      .filter(Boolean)
                      .join(', ')}{' '}
                    - <strong>{addr.pinCode}</strong>
                  </p>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAddrMsg(null);
              const res = await fetch('/api/customer/addresses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(addrForm),
              });
              const data = await res.json();
              if (res.ok && data.ok && data.address) {
                setCustomerAddresses((prev) => [data.address, ...prev]);
                setAddrForm({
                  label: 'Home',
                  doorNo: '',
                  street: '',
                  areaLocation: '',
                  city: '',
                  district: '',
                  state: '',
                  pinCode: '',
                  landmark: '',
                  isDefault: false,
                });
                setAddrPinStatus(null);
                setAddrMsg('Address saved to your account.');
              } else {
                setAddrMsg(data.error || 'Could not save address.');
              }
            }}
            className="pt-4 border-t border-[#E8E4DC] space-y-3"
          >
            <p className="text-xs font-bold uppercase text-[#777777]">Add New Address</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                placeholder="Label (Home / Office)"
                value={addrForm.label}
                onChange={(e) => setAddrForm((f) => ({ ...f, label: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                maxLength={6}
                placeholder="6-digit PIN Code *"
                value={addrForm.pinCode}
                onChange={async (e) => {
                  const pin = e.target.value.replace(/\D/g, '');
                  setAddrForm((f) => ({ ...f, pinCode: pin }));
                  if (pin.length === 6) {
                    const r = await fetch('/api/serviceability/check', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ pinCode: pin }),
                    });
                    const d = await r.json().catch(() => null);
                    if (d) {
                      setAddrPinStatus({ serviceable: Boolean(d.serviceable), message: d.message });
                      if (d.serviceable && d.area) {
                        setAddrForm((f) => ({
                          ...f,
                          city: f.city || d.area.city || '',
                          district: f.district || d.area.district || '',
                          state: f.state || d.area.state || '',
                        }));
                      }
                    }
                  } else {
                    setAddrPinStatus(null);
                  }
                }}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                placeholder="House / Door No *"
                value={addrForm.doorNo}
                onChange={(e) => setAddrForm((f) => ({ ...f, doorNo: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                placeholder="Street *"
                value={addrForm.street}
                onChange={(e) => setAddrForm((f) => ({ ...f, street: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                placeholder="Area / Locality"
                value={addrForm.areaLocation}
                onChange={(e) => setAddrForm((f) => ({ ...f, areaLocation: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                placeholder="City *"
                value={addrForm.city}
                onChange={(e) => setAddrForm((f) => ({ ...f, city: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                placeholder="District"
                value={addrForm.district}
                onChange={(e) => setAddrForm((f) => ({ ...f, district: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                required
                placeholder="State *"
                value={addrForm.state}
                onChange={(e) => setAddrForm((f) => ({ ...f, state: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
              <input
                placeholder="Landmark (optional)"
                value={addrForm.landmark}
                onChange={(e) => setAddrForm((f) => ({ ...f, landmark: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
              />
            </div>
            {addrPinStatus && (
              <p className={`text-xs font-semibold ${addrPinStatus.serviceable ? 'text-[#171717]' : 'text-amber-700'}`}>
                {addrPinStatus.message}
              </p>
            )}
            <button
              type="submit"
              className="px-5 py-2 rounded-[6px] bg-[#171717] text-white text-xs font-semibold cursor-pointer"
            >
              Add Delivery Address
            </button>
          </form>
        </div>
      )}

      {/* Account Security — Change Password & Active Sessions */}
      {(activeSection === 'profile' || activeSection === 'security') && (
        <>
          <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">Account Security · Change Password</h2>
          {pwMsg && <p className="text-xs font-semibold text-[#171717]">{pwMsg}</p>}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setPwMsg(null);
              const res = await fetch('/api/customer/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(pwForm),
              });
              const data = await res.json();
              if (res.ok && data.ok) {
                setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                setPwMsg('Password updated successfully.');
              } else {
                setPwMsg(data.error || 'Could not update password.');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <input
              required
              type="password"
              placeholder="Current Password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
            />
            <input
              required
              type="password"
              placeholder="New Strong Password"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
            />
            <input
              required
              type="password"
              placeholder="Confirm New Password"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="px-3.5 py-2 rounded-[6px] border border-[#E8E4DC] text-sm"
            />
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="px-5 py-2 rounded-[6px] bg-[#242424] hover:bg-[#171717] text-white text-xs font-semibold cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
        <CustomerSecuritySessionsPanel onSignedOutAll={onLogout} />
        </>
      )}

      {activeSection === 'measurements' && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">Saved Measurement Profile</h2>
            {onOpenTailoring && (
              <button
                type="button"
                onClick={onOpenTailoring}
                className="px-4 py-2 rounded-[6px] bg-[#171717] text-white text-xs font-semibold cursor-pointer"
              >
                Update in Measurement Studio
              </button>
            )}
          </div>
          {savedProfiles.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[#E8E4DC]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#171717]">
                Versioned Measurement Profiles ({savedProfiles.length})
              </p>
              {savedProfiles.map((prof) => (
                <div key={prof.profileId} className="p-3 bg-[#F7F5EF] border border-[#E8E4DC] rounded-[8px] text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#242424]">{prof.profileName} ({prof.garmentType})</p>
                    <p className="text-[#777777]">
                      Version {prof.version || 1} · Unit: {prof.unit} · Updated: {String(prof.updatedAt || '').slice(0, 10)}
                    </p>
                  </div>
                  {Array.isArray(prof.versions) && prof.versions.length > 0 && (
                    <span className="text-[11px] text-[#171717] font-semibold">
                      {prof.versions.length} prior version(s) preserved
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          {(() => {
            const m = (loggedInCustomer as any).savedMeasurements || (loggedInCustomer as any).measurements;
            if (m && Object.keys(m).length > 0) {
              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {Object.entries(m)
                    .filter(([, v]) => v !== '' && v !== null && v !== undefined)
                    .map(([k, v]) => (
                      <div key={k} className="p-3 bg-[#F7F5EF] border border-[#E8E4DC] rounded-[8px]">
                        <p className="text-[10px] uppercase tracking-wider text-[#777777] font-semibold">{k}</p>
                        <p className="text-sm font-bold text-[#242424] mt-0.5">{String(v)}</p>
                      </div>
                    ))}
                </div>
              );
            }
            return (
              <p className="text-sm text-[#777777]">
                No saved measurements on file yet. Submit measurements during Custom Tailoring to save them here.
              </p>
            );
          })()}
        </div>
      )}

      {activeSection === 'designs' && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">Saved Garment Designs</h2>
          <p className="text-sm text-[#777777]">
            Create, duplicate, and manage your custom blouse, kurthi, and anarkali designs in Design Studio.
          </p>
          {onOpenDesignStudio && (
            <button
              type="button"
              onClick={onOpenDesignStudio}
              className="px-5 py-2.5 rounded-[6px] bg-[#171717] text-white text-xs font-semibold cursor-pointer"
            >
              Open My Designs in Design Studio
            </button>
          )}
        </div>
      )}

      {activeSection === 'wishlist' && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">Saved Wishlist ({wishlistCount})</h2>
          <p className="text-sm text-[#777777]">
            View and manage your saved ready-to-wear and custom-fit styles.
          </p>
          {onOpenWishlist && (
            <button
              type="button"
              onClick={onOpenWishlist}
              className="px-5 py-2.5 rounded-[6px] bg-[#171717] text-white text-xs font-semibold cursor-pointer"
            >
              Open Wishlist Page
            </button>
          )}
        </div>
      )}

      {activeSection === 'payments' && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424]">Payment &amp; Balance History</h2>
          {myOrders.length === 0 ? (
            <p className="text-sm text-[#777777]">No payment records found yet.</p>
          ) : (
            <div className="space-y-2.5">
              {myOrders.map((ord) => (
                <div key={ord.id} className="p-4 rounded-[8px] border border-[#E8E4DC] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#242424]">Order #{ord.customer.billNumber || ord.id}</p>
                    <p className="text-xs text-[#777777]">Date: {ord.customer.date}</p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-[#242424]">
                      Total: ₹{Number((ord as any).pricing?.totalAmount ?? (ord as any).payment?.totalAmount ?? 0).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[#777777]">
                      Advance Paid: ₹{Number((ord as any).pricing?.advancePaid ?? (ord as any).payment?.advancePaid ?? 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* My Orders / Tailoring Requests */}
      {(activeSection === 'orders' || activeSection === 'tailoring-requests' || activeSection === 'profile') && (
        <div className="bg-white rounded-[8px] border border-[#E8E4DC] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#242424] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#171717]" />
            <span>
              {activeSection === 'tailoring-requests' ? 'Tailoring Requests' : 'My Orders'} ({myOrders.length})
            </span>
          </h2>
          {activeSection === 'tailoring-requests' && tailoringRequests.length > 0 && (
            <div className="space-y-3 pb-4 border-b border-[#E8E4DC]">
              {quoteActionMsg && (
                <p className="p-3 rounded-[8px] bg-[#F7F5EF] border border-[#171717]/40 text-xs font-semibold text-[#171717]">
                  {quoteActionMsg}
                </p>
              )}
              {tailoringRequests.map((tr) => (
                <div key={tr.requestId} className="p-4 rounded-[8px] border border-[#E8E4DC] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#242424]">{tr.requestId} — {tr.garmentType}</p>
                      <p className="text-xs text-[#777777]">
                        Status: <strong>{tr.status}</strong> · Payment: {tr.paymentStatus || 'PAYMENT_ON_HOLD'}
                      </p>
                    </div>
                    {tr.activeQuotation && (
                      <div className="text-right text-xs">
                        <p className="font-bold text-[#171717]">
                          Quotation v{tr.activeQuotation.version}: ₹{Number(tr.activeQuotation.totalQuotation || 0).toLocaleString('en-IN')}
                        </p>
                        {tr.status === 'QUOTED' && (
                          <div className="flex gap-2 mt-1.5 justify-end">
                            <button
                              type="button"
                              onClick={() => handleQuotationAction(tr.requestId, 'APPROVE')}
                              className="px-3 py-1 rounded-[6px] bg-[#171717] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Approve Quotation
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuotationAction(tr.requestId, 'REQUEST_REVISION')}
                              className="px-3 py-1 rounded-[6px] border border-[#E8E4DC] text-[11px] font-semibold cursor-pointer"
                            >
                              Request Revision
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {initialOrderId && (
            <div className="p-3 rounded-[8px] bg-[#F7F5EF] border border-[#171717]/30 text-xs text-[#242424] flex items-center justify-between">
              <span>Selected Order Reference: <strong>{initialOrderId}</strong></span>
              <button
                type="button"
                onClick={() => onTrackOrder(initialOrderId)}
                className="text-xs font-semibold text-[#171717] underline cursor-pointer"
              >
                Open Live Tracking →
              </button>
            </div>
          )}
          {activeSection === 'tailoring-requests' && tailoringRequests.length > 0 && (
            <div className="space-y-3 pb-4 border-b border-[#E8E4DC]">
              {quoteActionMsg && (
                <p className="p-3 rounded-[8px] bg-[#F7F5EF] border border-[#171717]/40 text-xs font-semibold text-[#171717]">
                  {quoteActionMsg}
                </p>
              )}
              {tailoringRequests.map((tr) => (
                <div key={tr.requestId} className="p-4 rounded-[8px] border border-[#E8E4DC] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#242424]">{tr.requestId} — {tr.garmentType}</p>
                      <p className="text-xs text-[#777777]">
                        Status: <strong>{tr.status}</strong> · Payment: {tr.paymentStatus || 'PAYMENT_ON_HOLD'}
                      </p>
                    </div>
                    {tr.activeQuotation && (
                      <div className="text-right text-xs">
                        <p className="font-bold text-[#171717]">
                          Quotation v{tr.activeQuotation.version}: ₹{Number(tr.activeQuotation.totalQuotation || 0).toLocaleString('en-IN')}
                        </p>
                        {tr.status === 'QUOTED' && (
                          <div className="flex gap-2 mt-1.5 justify-end">
                            <button
                              type="button"
                              onClick={() => handleQuotationAction(tr.requestId, 'APPROVE')}
                              className="px-3 py-1 rounded-[6px] bg-[#171717] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Approve Quotation
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuotationAction(tr.requestId, 'REQUEST_REVISION')}
                              className="px-3 py-1 rounded-[6px] border border-[#E8E4DC] text-[11px] font-semibold cursor-pointer"
                            >
                              Request Revision
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {retryFeedback && (
            <div
              className={`p-3 rounded-[8px] border text-xs font-semibold ${
                retryFeedback.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {retryFeedback.text}
            </div>
          )}
          {commerceOrders.length > 0 && (
            <div className="space-y-3 pb-3 border-b border-[#E8E4DC]">
              {commerceOrders.map((ord) => {
                const canRetry =
                  String(ord.status || '').toUpperCase() !== 'CANCELLED' &&
                  String(ord.paymentStatus || '').toUpperCase() !== 'PAID';
                const ordNo = String(ord.orderNumber || ord.orderId || '');
                return (
                  <div
                    key={ord.orderId}
                    className="p-4 rounded-[8px] border border-[#E8E4DC] flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#242424]">
                        Online Order #{ordNo}
                      </p>
                      <p className="text-xs text-[#777777]">
                        Status: <strong>{ord.status}</strong> · Payment: <strong>{ord.paymentStatus}</strong> · Total: ₹{Number(ord.totalAmount || 0).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canRetry && (
                        <button
                          type="button"
                          disabled={retryingOrderNo === ordNo}
                          onClick={() => void handleRetryPayment(ord)}
                          className="px-4 py-2 rounded-[6px] bg-[#171717] hover:bg-[#333333] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                        >
                          {retryingOrderNo === ordNo ? 'Preparing...' : 'Retry Payment'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onTrackOrder(ord.orderId)}
                        className="px-4 py-2 rounded-[6px] bg-[#F7F5EF] border border-[#E8E4DC] text-xs font-semibold cursor-pointer"
                      >
                        Track
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {myOrders.length === 0 && commerceOrders.length === 0 ? (
            <p className="text-sm text-[#777777]">No orders found for your account yet.</p>
          ) : (
            <div className="space-y-3">
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-[8px] border border-[#E8E4DC] flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-bold text-sm text-[#242424]">
                      Order #{ord.customer.billNumber || ord.id}
                    </p>
                    <p className="text-xs text-[#777777]">
                      Date: {ord.customer.date} · Status: {ord.status.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTrackOrder(ord.id)}
                    className="px-4 py-2 rounded-[6px] bg-[#F7F5EF] border border-[#E8E4DC] text-xs font-semibold cursor-pointer"
                  >
                    Track
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
