import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, RefreshCw, Smartphone } from 'lucide-react';

export interface SmsOtpPanelProps {
  purpose: 'REGISTER' | 'LOGIN' | 'FORGOT_PASSWORD' | 'CHANGE_MOBILE';
  initialMobile?: string;
  onVerifiedLoginOrRegister?: (data: any) => void;
  onVerifiedPasswordReset?: (message: string) => void;
  onVerifiedMobileChange?: (data: any) => void;
}

export const SmsOtpPanel: React.FC<SmsOtpPanelProps> = ({
  purpose,
  initialMobile = '',
  onVerifiedLoginOrRegister,
  onVerifiedPasswordReset,
  onVerifiedMobileChange,
}) => {
  const [mobile, setMobile] = useState(initialMobile.replace(/\D/g, '').slice(-10));
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [requestToken, setRequestToken] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifiedDone, setVerifiedDone] = useState(false);
  const [smsEnabled, setSmsEnabled] = useState<boolean | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/otp/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        if (d && typeof d.enabled === 'boolean') {
          setSmsEnabled(d.enabled);
        } else {
          setSmsEnabled(false);
        }
      })
      .catch(() => {
        if (active) setSmsEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
  const otpString = otpDigits.join('');

  const handleSendOtp = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setVerifiedDone(false);
    setOtpDigits(['', '', '', '', '', '']);
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    try {
      setLoading(true);
      const endpoint =
        purpose === 'CHANGE_MOBILE' ? '/api/customer/change-mobile/send-otp' : '/api/auth/otp/send';
      const body =
        purpose === 'CHANGE_MOBILE'
          ? { newMobile: cleanMobile }
          : { mobile: cleanMobile, purpose };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || data.message || 'Unable to send verification OTP right now.');
        return;
      }
      setRequestToken(data.requestToken || '');
      setCooldown(Number(data.resendCooldownSeconds || 30));
      setStatusMsg(`6-digit SMS OTP sent to +91 ${cleanMobile}.`);
      setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      setErrorMsg('Network error while sending OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!requestToken || cooldown > 0) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      setLoading(true);
      const res = await fetch('/api/auth/otp/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ requestToken, mobile: cleanMobile }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not resend OTP.');
        if (data.retryAfterSeconds) setCooldown(Number(data.retryAfterSeconds));
        return;
      }
      setCooldown(Number(data.resendCooldownSeconds || 30));
      setStatusMsg(`OTP resent to +91 ${cleanMobile}.`);
    } catch {
      setErrorMsg('Network error while resending OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (otpString.length < 6) {
      setErrorMsg('Please enter all 6 digits of the SMS OTP.');
      return;
    }
    try {
      setLoading(true);
      const endpoint =
        purpose === 'CHANGE_MOBILE' ? '/api/customer/change-mobile/verify-otp' : '/api/auth/otp/verify';
      const payload =
        purpose === 'CHANGE_MOBILE'
          ? { requestToken, newMobile: cleanMobile, otp: otpString }
          : {
              requestToken,
              mobile: cleanMobile,
              otp: otpString,
              purpose,
              ...(purpose === 'REGISTER' ? { customerName, email, password } : {}),
              ...(purpose === 'FORGOT_PASSWORD' ? { newPassword: password } : {}),
            };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'OTP verification failed.');
        return;
      }
      setVerifiedDone(true);
      setStatusMsg(data.message || 'Mobile number verified successfully.');
      if ((purpose === 'LOGIN' || purpose === 'REGISTER') && onVerifiedLoginOrRegister) {
        onVerifiedLoginOrRegister(data);
      } else if (purpose === 'FORGOT_PASSWORD' && onVerifiedPasswordReset) {
        onVerifiedPasswordReset(data.message || 'Password reset successfully.');
      } else if (purpose === 'CHANGE_MOBILE' && onVerifiedMobileChange) {
        onVerifiedMobileChange(data);
      }
    } catch {
      setErrorMsg('Network error during OTP verification.');
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (idx: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6; i++) {
        next[i] = cleaned[i] || '';
      }
      setOtpDigits(next);
      inputRefs.current[Math.min(5, cleaned.length - 1)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[idx] = cleaned;
    setOtpDigits(next);
    if (cleaned && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  return (
    <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs text-[#080808]">
      {smsEnabled === false && (
        <div className="rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] px-3 py-2 text-[#4A3E2D]">
          SMS OTP verification is currently unavailable. Please use Email &amp; Password or contact store support.
        </div>
      )}
      <div>
        <label className="block font-semibold text-[#111111] mb-1">
          {purpose === 'CHANGE_MOBILE' ? 'New Mobile Number' : 'Mobile Number'}
        </label>
        <div className="flex items-center gap-2">
          <span className="px-3 py-2 rounded-lg bg-[#FFFDF7] border border-[#EFE8D8] font-bold text-[#111111]">
            +91
          </span>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={mobile}
            disabled={Boolean(requestToken) || loading || smsEnabled === false}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile number"
            className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#EFE8D8] focus:outline-none focus:border-[#B89545]"
          />
          {!requestToken ? (
            <button
              type="button"
              disabled={loading || smsEnabled === false}
              onClick={handleSendOtp}
              className="px-3.5 py-2 rounded-lg bg-[#D6B66B] hover:bg-[#B89545] text-[#080808] font-semibold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Send OTP
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setRequestToken('');
                setVerifiedDone(false);
                setOtpDigits(['', '', '', '', '', '']);
                setErrorMsg(null);
                setStatusMsg(null);
              }}
              className="px-2.5 py-2 rounded-lg border border-[#EFE8D8] bg-[#FFFDF7] text-[#111111] font-semibold cursor-pointer"
            >
              Change
            </button>
          )}
        </div>
      </div>

      {requestToken && !verifiedDone && (
        <>
          <div>
            <label className="block font-semibold text-[#111111] mb-1.5">Enter 6-Digit SMS OTP</label>
            <div className="flex items-center gap-2">
              {otpDigits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={d}
                  aria-label={`OTP digit ${idx + 1}`}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="w-10 h-10 text-center text-sm font-bold rounded-lg border border-[#EFE8D8] bg-[#FFFDF7]/60 focus:bg-white focus:border-[#B89545] focus:outline-none"
                />
              ))}
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleResendOtp}
                className="ml-auto px-3 py-2 rounded-lg border border-[#EFE8D8] bg-white text-[11px] font-semibold text-[#111111] disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                {cooldown > 0 ? `Resend (${cooldown}s)` : 'Resend OTP'}
              </button>
            </div>
          </div>

          {purpose === 'REGISTER' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Full Name *"
                className="px-3 py-2 rounded-lg border border-[#EFE8D8] bg-white"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address *"
                className="px-3 py-2 rounded-lg border border-[#EFE8D8] bg-white"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create Strong Password *"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#EFE8D8] bg-white"
              />
            </div>
          )}

          {purpose === 'FORGOT_PASSWORD' && (
            <div>
              <label className="block font-semibold text-[#111111] mb-1">New Password *</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-[#4A3E2D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#EFE8D8] bg-white"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#111111] hover:bg-[#1A1710] text-white font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Verifying...' : 'Verify SMS OTP & Continue'}
          </button>
        </>
      )}

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
    </form>
  );
};
