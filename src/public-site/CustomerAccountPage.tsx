import React, { useState } from 'react';
import { CustomerRecord } from '../types/order';
import { useOrder } from '../context/OrderContext';
import { loadRazorpayScript } from '../utils/loadRazorpay';
import { api } from '../services/api';
import {
  User,
  LogOut,
  Save,
  BookOpen,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
  Mail,
  CheckCircle2,
  ShieldCheck,
  Link2,
  Package,
  Scissors,
  Ruler,
  Sparkles,
  MapPin,
  CreditCard,
  Heart,
  ArrowRight,
  Download,
  ChevronDown,
  ChevronUp,
  Edit3,
} from 'lucide-react';
import { printHtmlDocument } from '../utils/printHtmlDocument';
import { CustomerSecuritySessionsPanel } from './CustomerSecuritySessionsPanel';
import { CustomerWhatsAppConsentPanel } from './CustomerWhatsAppConsentPanel';
import { SmsOtpPanel } from './SmsOtpPanel';
import { GoogleSignInButton } from './GoogleSignInButton';

interface CustomerAccountPageProps {
  initialSection?: string;
  initialOrderId?: string;
  loggedInCustomer: CustomerRecord | null;
  onLogin: (cust: CustomerRecord) => void;
  onLogout: () => void;
  onTrackOrder: (orderId: string) => void;
  onSectionChange?: (section: string) => void;
  onOpenDesignStudio?: () => void;
  onOpenTailoring?: (garmentName?: string) => void;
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
  const [savedDesigns, setSavedDesigns] = useState<any[]>([]);
  const [quoteActionMsg, setQuoteActionMsg] = useState<string | null>(null);
  const [payingAdvanceId, setPayingAdvanceId] = useState<string | null>(null);
  const [commerceOrders, setCommerceOrders] = useState<any[]>([]);
  const [retryingOrderNo, setRetryingOrderNo] = useState<string | null>(null);
  const [retryFeedback, setRetryFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [smsOtpTab, setSmsOtpTab] = useState<'EMAIL' | 'SMS_OTP'>('EMAIL');
  const [smsOtpPurpose, setSmsOtpPurpose] = useState<'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD'>('LOGIN');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [orderActionMsg, setOrderActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [cancellingOrderNo, setCancellingOrderNo] = useState<string | null>(null);
  const [returnTargetOrder, setReturnTargetOrder] = useState<string | null>(null);
  const [returnType, setReturnType] = useState<'RETURN' | 'REPLACEMENT'>('RETURN');
  const [returnReason, setReturnReason] = useState('');
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);

  const handleDownloadInvoice = (ord: any) => {
    const ordNo = String(ord.orderNumber || ord.orderId || '');
    const dateStr = ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
    const itemsRows = (Array.isArray(ord.items) ? ord.items : [])
      .map(
        (it: any) => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #E5D4A6;">${String(it.garmentName || 'Garment').replace(/</g, '&lt;')}</td>
          <td style="padding:8px;border-bottom:1px solid #E5D4A6;text-align:center;">${Number(it.quantity || 1)}</td>
          <td style="padding:8px;border-bottom:1px solid #E5D4A6;text-align:right;">₹${Number(it.unitPrice || 0).toLocaleString('en-IN')}</td>
          <td style="padding:8px;border-bottom:1px solid #E5D4A6;text-align:right;font-weight:700;">₹${Number(it.lineTotal || 0).toLocaleString('en-IN')}</td>
        </tr>`
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${ordNo}</title>
      <style>body{font-family:Segoe UI,Arial,sans-serif;color:#111;padding:24px;max-width:760px;margin:0 auto}h1{margin:0;font-size:22px}table{width:100%;border-collapse:collapse;margin-top:16px}th{background:#FAF6F0;padding:8px;border-bottom:2px solid #111;text-align:left;font-size:12px}</style>
      </head><body>
      <div style="display:flex;justify-content:space-between;border-bottom:2px solid #111;padding-bottom:12px;">
        <div><h1>GIRIRAJ CITY GARMENTS</h1><div style="font-size:12px;color:#555;">Indian Ethnic Wear &amp; Custom Tailoring · Coimbatore</div></div>
        <div style="text-align:right;font-size:12px;"><strong>TAX INVOICE</strong><div>Order #${ordNo}</div><div>Date: ${dateStr}</div></div>
      </div>
      <div style="margin-top:16px;font-size:13px;">
        <div><strong>Customer:</strong> ${String(loggedInCustomer?.customerName || '').replace(/</g, '&lt;')} (${String(loggedInCustomer?.primaryPhone || '')})</div>
        <div><strong>Delivery Address:</strong> ${String(ord.deliveryAddress || 'Store Pickup / Registered Address').replace(/</g, '&lt;')}</div>
        <div><strong>Order Status:</strong> ${String(ord.status || '')} · <strong>Payment Status:</strong> ${String(ord.paymentStatus || '')}</div>
      </div>
      <table>
        <thead><tr><th>Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Unit Price</th><th style="text-align:right;">Amount</th></tr></thead>
        <tbody>${itemsRows || '<tr><td colspan="4" style="padding:10px;">Order line items recorded on receipt.</td></tr>'}</tbody>
      </table>
      <div style="margin-top:16px;text-align:right;font-size:14px;">
        <div>Total Amount (Inclusive of GST): <strong>₹${Number(ord.totalAmount || 0).toLocaleString('en-IN')}</strong></div>
        <div>Paid / Advance: ₹${Number(ord.advanceAmount || 0).toLocaleString('en-IN')} · Balance Due: <strong>₹${Number(ord.balanceAmount || 0).toLocaleString('en-IN')}</strong></div>
      </div>
      <p style="margin-top:24px;font-size:11px;color:#666;">Computer-generated invoice from Giriraj City Garments (https://girirajcitygarments.com).</p>
    </body></html>`;
    printHtmlDocument(html);
  };

  const handleCancelOrder = async (ordNo: string) => {
    setCancellingOrderNo(ordNo);
    setOrderActionMsg(null);
    try {
      const res = await fetch(`/api/customer/orders/${encodeURIComponent(ordNo)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason: 'Customer self-service cancellation from My Orders' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setOrderActionMsg({ type: 'err', text: data.error || 'Unable to cancel this order.' });
        return;
      }
      setCommerceOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === ordNo || o.orderId === ordNo ? { ...o, status: 'CANCELLED' } : o
        )
      );
      setOrderActionMsg({ type: 'ok', text: data.message || `Order #${ordNo} cancelled.` });
    } catch {
      setOrderActionMsg({ type: 'err', text: 'Network error while cancelling order.' });
    } finally {
      setCancellingOrderNo(null);
    }
  };

  const handleSubmitReturnRequest = async (ordNo: string) => {
    if (returnReason.trim().length < 5) {
      setOrderActionMsg({ type: 'err', text: 'Please enter a reason (at least 5 characters).' });
      return;
    }
    setSubmittingReturn(true);
    setOrderActionMsg(null);
    try {
      const res = await fetch(`/api/customer/orders/${encodeURIComponent(ordNo)}/return-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ requestType: returnType, reason: returnReason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setOrderActionMsg({ type: 'err', text: data.error || 'Could not submit return request.' });
        return;
      }
      setReturnTargetOrder(null);
      setReturnReason('');
      setOrderActionMsg({ type: 'ok', text: data.message || 'Return/replacement request submitted.' });
    } catch {
      setOrderActionMsg({ type: 'err', text: 'Network error submitting request.' });
    } finally {
      setSubmittingReturn(false);
    }
  };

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
        await loadRazorpayScript();
        const rzp = (window as any).Razorpay;
        if (typeof rzp === 'function' && json.keyId && json.razorpayOrderId) {
          const rzpInstance = new rzp({
            key: json.keyId,
            amount: json.amount,
            currency: json.currency || 'INR',
            order_id: json.razorpayOrderId,
            name: 'Giriraj City Garments',
            description: `Order #${orderNo}`,
            handler: async (resp: any) => {
              const vr = await fetch('/api/payment/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                  orderId: ord.orderId || orderNo,
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_signature: resp.razorpay_signature,
                }),
              });
              const vd = await vr.json().catch(() => ({}));
              if (vr.ok && vd.ok) {
                setRetryFeedback({ type: 'ok', text: `Payment verified cleanly for #${orderNo}.` });
                setCommerceOrders((prev) =>
                  prev.map((o) =>
                    o.orderId === ord.orderId ? { ...o, paymentStatus: 'PAID', balanceAmount: 0 } : o,
                  ),
                );
              } else {
                setRetryFeedback({ type: 'err', text: vd.error || 'Payment verification failed.' });
              }
            },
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
  const [initialPwForm, setInitialPwForm] = useState({ newPassword: '', confirmPassword: '' });
  const [initialPwMsg, setInitialPwMsg] = useState<string | null>(null);
  const [accountMethods, setAccountMethods] = useState<{
    hasPassword: boolean;
    googleLinked: boolean;
    googleEmail: string | null;
    hasVerifiedMobile: boolean;
    primaryPhone: string;
    email: string | null;
  } | null>(null);
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null);
  const [forgotStep, setForgotStep] = useState<'IDENTIFY' | 'VERIFY_OTP' | 'NEW_PASSWORD' | 'DONE'>('IDENTIFY');

  React.useEffect(() => {
    if (initialSection) setActiveSection(initialSection);
  }, [initialSection]);

  React.useEffect(() => {
    const cleanPhone = (loggedInCustomer?.primaryPhone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) return;
    fetch(`/api/public/tailoring/requests?phone=${encodeURIComponent(cleanPhone)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.requests)) setTailoringRequests(d.requests);
      })
      .catch(() => {});
    fetch(`/api/public/tailoring/measurements?phone=${encodeURIComponent(cleanPhone)}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.profiles)) setSavedProfiles(d.profiles);
      })
      .catch(() => {});
    Promise.all([
      fetch('/api/public/tailoring/saved-designs', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/designs', { credentials: 'include', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([tailoringRes, studioRes]) => {
      const merged: any[] = [];
      const seen = new Set<string>();
      const pushUnique = (item: any) => {
        const key = String(item?.designId || item?.id || '');
        if (!key || seen.has(key)) return;
        seen.add(key);
        merged.push(item);
      };
      if (tailoringRes && Array.isArray(tailoringRes.designs)) {
        tailoringRes.designs.forEach(pushUnique);
      }
      if (studioRes && Array.isArray(studioRes.designs)) {
        studioRes.designs.forEach((sd: any) =>
          pushUnique({
            designId: sd.designId || sd.id,
            title: sd.title || sd.designName || 'Studio Design',
            garmentType: sd.garmentType || sd.garmentCategory || 'Custom Garment',
            designSelection: sd.designSelection || sd.configuration || {},
            notes: sd.notes || '',
            createdAt: sd.createdAt,
            source: 'DESIGN_STUDIO',
          })
        );
      }
      if (merged.length > 0) setSavedDesigns(merged);
    });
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
        if (d && Array.isArray(d.addresses)) {
          setCustomerAddresses(d.addresses);
          const def = d.addresses.find((a: any) => a.isDefault) || d.addresses[0];
          if (def) {
            setEditAddress((prev) => prev || def.addressLine1 || '');
            setEditPinCode((prev) => prev || def.pinCode || '');
          }
        }
      })
      .catch(() => {});
    fetch('/api/auth/account-methods', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.ok && d.methods) setAccountMethods(d.methods);
      })
      .catch(() => {});
  }, [loggedInCustomer?.customerId]);

  const handleQuotationAction = async (requestId: string, action: 'APPROVE' | 'REJECT' | 'REQUEST_REVISION') => {
    setQuoteActionMsg(null);
    const res = await fetch(`/api/public/tailoring/requests/${encodeURIComponent(requestId)}/quotation-action`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        note:
          action === 'REQUEST_REVISION'
            ? 'Customer requested quotation revision'
            : action === 'REJECT'
              ? 'Customer rejected quotation'
              : undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok && data.request) {
      setTailoringRequests((prev) => prev.map((r) => (r.requestId === requestId ? data.request : r)));
      setQuoteActionMsg(
        action === 'APPROVE'
          ? `Quotation approved for ${requestId}. You can now pay the advance amount to confirm production.`
          : action === 'REJECT'
            ? `Quotation rejected for ${requestId}.`
            : `Revision requested for ${requestId}. Our team will update the quotation.`
      );
    } else {
      setQuoteActionMsg(data?.error || 'Could not update quotation status.');
    }
  };

  const handlePayAdvance = async (tr: any) => {
    const reqId = String(tr.requestId || '');
    if (!reqId) return;
    setPayingAdvanceId(reqId);
    setQuoteActionMsg(null);
    try {
      const res = await fetch(`/api/public/tailoring/requests/${encodeURIComponent(reqId)}/create-advance-order`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        setQuoteActionMsg(json?.error || 'Online advance payment is not available right now.');
        return;
      }
      await loadRazorpayScript();
      const rzp = (window as any).Razorpay;
      if (typeof rzp === 'function' && json.keyId && json.razorpayOrderId) {
        const instance = new rzp({
          key: json.keyId,
          amount: json.amount,
          currency: json.currency || 'INR',
          order_id: json.razorpayOrderId,
          name: 'Giriraj City Garments',
          description: `Custom Tailoring Advance (${json.advancePercentage}%) · ${reqId}`,
          handler: async (resp: any) => {
            const vr = await fetch(`/api/public/tailoring/requests/${encodeURIComponent(reqId)}/pay-advance`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              }),
            });
            const vd = await vr.json().catch(() => ({}));
            if (vr.ok && vd?.ok && vd.request) {
              setTailoringRequests((prev) => prev.map((r) => (r.requestId === reqId ? vd.request : r)));
              setQuoteActionMsg(
                `Advance payment of ₹${Number(vd.advancePaidAmount || 0).toLocaleString('en-IN')} verified for ${reqId}. Ready for ERP production handoff.`
              );
            } else {
              setQuoteActionMsg(vd?.error || 'Advance payment verification failed.');
            }
          },
        });
        instance.open();
      } else {
        setQuoteActionMsg(
          `Advance payment order ${json.razorpayOrderId} prepared (₹${Number(json.advanceRequired || 0).toLocaleString('en-IN')} · ${json.advancePercentage}%).`
        );
      }
    } catch {
      setQuoteActionMsg('Network error preparing advance payment.');
    } finally {
      setPayingAdvanceId(null);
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
  const [editDoorNo, setEditDoorNo] = useState(loggedInCustomer?.doorNo || '');
  const [editStreet, setEditStreet] = useState(loggedInCustomer?.street || '');
  const [editArea, setEditArea] = useState(loggedInCustomer?.areaLocation || '');
  const [editLocality, setEditLocality] = useState(loggedInCustomer?.city || '');
  const [editDistrict, setEditDistrict] = useState(loggedInCustomer?.state || '');
  const [editAddress, setEditAddress] = useState(loggedInCustomer?.fullAddress || '');
  const [editPinCode, setEditPinCode] = useState(loggedInCustomer?.pinCode || '');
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
    setEditDoorNo(mapped.doorNo || '');
    setEditStreet(mapped.street || '');
    setEditArea(mapped.areaLocation || '');
    setEditLocality(mapped.city || '');
    setEditDistrict(mapped.state || '');
    setEditAddress(mapped.fullAddress || '');
    setEditPinCode(mapped.pinCode || '');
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
      body: JSON.stringify({ email: emailInput.trim(), password: passwordInput, rememberMe }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok) {
      setError(data.error || 'Invalid email or password.');
      return;
    }
    if (data.customer && !data.otpRequired) {
      applyLoggedInCustomer(data.customer);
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
    setRecoveryToken(null);
    setForgotStep('VERIFY_OTP');
    setMode('RESET');
  };

  const handleVerifyForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!otpInput.trim() || otpInput.trim().length !== 6) {
      setError('Please enter the 6-digit verification OTP.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/auth/forgot-password/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'EMAIL',
        email: emailInput.trim(),
        otp: otpInput.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok || !data.recoveryToken) {
      setError(data.error || 'Invalid or expired OTP.');
      return;
    }
    setRecoveryToken(data.recoveryToken);
    setForgotStep('NEW_PASSWORD');
    setInfoMsg('OTP verified. Set your new password below.');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pwRules.minLen || !pwRules.twoDigits || !pwRules.lower || !pwRules.special || !pwRules.matches) {
      setError('Please meet all password strength requirements and confirm your password.');
      return;
    }
    if (!recoveryToken) {
      setError('Please verify your OTP first.');
      return;
    }
    setLoading(true);
    const res = await fetch('/api/auth/reset-password/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recoveryToken,
        newPassword: passwordInput,
        confirmPassword: confirmPasswordInput,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok || !data.ok) {
      setError(data.error || 'Password reset failed.');
      return;
    }
    setRecoveryToken(null);
    setForgotStep('DONE');
    setInfoMsg('Password reset successfully. Please sign in with your new password.');
    setPasswordInput('');
    setConfirmPasswordInput('');
    setMode('LOGIN');
  };

  const handleGoogleCredential = async (idToken: string) => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ idToken, rememberMe, completeWithoutMobile: true }),
      });
      const data = await res.json().catch(() => ({}));
      setLoading(false);
      if (!res.ok || !data.ok) {
        setError(data.error || 'Google Sign-In failed.');
        return;
      }
      if (data.needsLinking) {
        setInfoMsg(data.message || 'Please sign in with your existing method and link Google in Security.');
        return;
      }
      if (data.customer) {
        applyLoggedInCustomer(data.customer);
      }
    } catch {
      setLoading(false);
      setError('Network error during Google Sign-In.');
    }
  };

  const handleUpdateProfile = async () => {
    if (!loggedInCustomer) return;
    setError(null);
    setSavedMsg(null);
    const cleanPin = editPinCode.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(cleanPin)) {
      setError('PIN Code is required and must be a valid 6-digit number.');
      return;
    }
    const assembledAddress =
      [
        editDoorNo.trim() ? `No. ${editDoorNo.trim()}` : '',
        editStreet.trim(),
        editArea.trim(),
        editLocality.trim(),
        editDistrict.trim(),
        cleanPin ? `PIN: ${cleanPin}` : '',
      ]
        .filter(Boolean)
        .join(', ') || editAddress.trim();
    try {
      const res = await fetch('/api/customer/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          customerName: editName.trim(),
          doorNo: editDoorNo.trim(),
          street: editStreet.trim(),
          areaLocation: editArea.trim(),
          city: editLocality.trim(),
          state: editDistrict.trim(),
          fullAddress: assembledAddress,
          pinCode: cleanPin,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.customer) {
        setError(data.error || 'Could not update profile.');
        return;
      }
      applyLoggedInCustomer(data.customer);
      setSavedMsg('Profile updated! Existing Customer ID preserved.');
    } catch {
      setError('Network error while saving profile.');
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/customer/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    onLogout();
  };

  if (!loggedInCustomer) {
    return (
      <div className="max-w-md mx-auto px-4 py-8 sm:py-10">
        <div className="panel-luxury rounded-[14px] border border-[#EFE8D8] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="text-center space-y-1">
            <h1 className="font-luxury-serif text-2xl font-bold text-[#080808]">
              Welcome to Giriraj City Garments
            </h1>
            <p className="text-xs text-[#4A3E2D]">
              Sign in or create your customer account to track orders, measurements &amp; tailoring.
            </p>
          </div>
          {(mode === 'LOGIN' || mode === 'REGISTER') && (
            <div className="space-y-3 border-b border-[#EFE8D8] pb-3">
              <GoogleSignInButton
                label="Continue with Google"
                onCredential={handleGoogleCredential}
                onError={(msg) => setError(msg)}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setMode('LOGIN'); setSmsOtpTab('EMAIL'); setError(null); setInfoMsg(null); }}
                  className={`flex-1 py-2.5 rounded-[8px] text-sm font-semibold cursor-pointer transition-colors ${
                    mode === 'LOGIN' && smsOtpTab === 'EMAIL' ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#4A3E2D] hover:text-[#080808]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('REGISTER'); setSmsOtpTab('EMAIL'); setError(null); setInfoMsg(null); }}
                  className={`flex-1 py-2.5 rounded-[8px] text-sm font-semibold cursor-pointer transition-colors ${
                    mode === 'REGISTER' && smsOtpTab === 'EMAIL' ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#4A3E2D] hover:text-[#080808]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => { setSmsOtpTab('SMS_OTP'); setSmsOtpPurpose(mode === 'REGISTER' ? 'REGISTER' : 'LOGIN'); setError(null); setInfoMsg(null); }}
                  className={`flex-1 py-2.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                    smsOtpTab === 'SMS_OTP' ? 'bg-[#111111] text-white' : 'bg-[#FFFDF7] border border-[#EFE8D8] text-[#4A3E2D] hover:text-[#080808]'
                  }`}
                >
                  Mobile OTP
                </button>
              </div>
              {smsOtpTab === 'SMS_OTP' && (
                <div className="pt-2">
                  <SmsOtpPanel
                    purpose={smsOtpPurpose}
                    onVerifiedLoginOrRegister={(data: any) => {
                      if (data?.customer) applyLoggedInCustomer(data.customer);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <>

          {error && (
            <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#111111] text-red-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#D6B66B] text-[#080808] text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#111111] flex-shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          {mode === 'OTP_VERIFY' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#080808]">Verify Email OTP</h2>
              <p className="text-xs text-[#4A3E2D]">Enter the 6-digit code sent to <strong>{emailInput}</strong> (valid for 5 minutes).</p>
              <input
                required
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                className="w-full px-4 py-3 rounded-[6px] border border-[#EFE8D8] text-center text-lg font-bold tracking-[0.4em]"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-[6px] bg-[#111111] hover:bg-[#111111] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={resendCooldown > 0}
                  onClick={handleResendOtp}
                  className="text-[#111111] font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
                <button type="button" onClick={() => setMode(otpPurpose === 'REGISTER' ? 'REGISTER' : 'LOGIN')} className="text-[#4A3E2D] cursor-pointer">
                  Back
                </button>
              </div>
            </form>
          )}

          {mode === 'FORGOT' && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#080808]">Forgot Password</h2>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Registered Email *</label>
                <input
                  required
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                />
              </div>
              <button type="submit" disabled={loading} className="w-full py-3 rounded-[6px] bg-[#111111] text-white text-sm font-semibold cursor-pointer">
                {loading ? 'Sending...' : 'Send Reset OTP'}
              </button>
              <button type="button" onClick={() => setMode('LOGIN')} className="w-full text-xs text-[#4A3E2D] cursor-pointer">
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'RESET' && forgotStep === 'VERIFY_OTP' && (
            <form onSubmit={handleVerifyForgotOtp} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#080808]">Verify Reset OTP</h2>
              <p className="text-xs text-[#4A3E2D]">Enter the 6-digit verification OTP sent to <strong>{emailInput}</strong>.</p>
              <input
                required
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#EFE8D8] text-center text-lg font-bold tracking-[0.4em]"
              />
              <button type="submit" disabled={loading} className="w-full py-3 rounded-[6px] bg-[#111111] text-white text-sm font-semibold cursor-pointer">
                {loading ? 'Verifying...' : 'Verify OTP & Continue'}
              </button>
              <button type="button" onClick={() => setMode('FORGOT')} className="w-full text-xs text-[#4A3E2D] cursor-pointer">
                Back
              </button>
            </form>
          )}

          {mode === 'RESET' && forgotStep !== 'VERIFY_OTP' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <h2 className="font-luxury-serif text-2xl text-[#080808]">Set New Password</h2>
              <div className="relative">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="New strong password (12+ chars recommended)"
                  className="w-full px-4 pr-10 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A3E2D] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <input
                required
                type={showPassword ? 'text' : 'password'}
                value={confirmPasswordInput}
                onChange={(e) => setConfirmPasswordInput(e.target.value)}
                placeholder="Confirm new password"
                className="w-full px-4 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <button type="submit" disabled={loading} className="w-full py-3 rounded-[6px] bg-[#111111] text-white text-sm font-semibold cursor-pointer">
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          )}

          {(mode === 'LOGIN' || mode === 'REGISTER') && (
            <form onSubmit={mode === 'LOGIN' ? handleLogin : handleRegister} className="space-y-4">
              {mode === 'REGISTER' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">First Name *</label>
                      <input
                        required
                        type="text"
                        value={firstNameInput}
                        onChange={(e) => setFirstNameInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Last Name *</label>
                      <input
                        required
                        type="text"
                        value={lastNameInput}
                        onChange={(e) => setLastNameInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Mobile Number *</label>
                    <input
                      required
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-4 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full !pl-11 pr-4 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Password *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#4A3E2D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password"
                    className="w-full !pl-11 pr-10 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A3E2D] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {mode === 'REGISTER' && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Confirm Password *</label>
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-4 py-2.5 rounded-[6px] border border-[#EFE8D8] text-sm"
                    />
                  </div>
                  <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8] text-[11px] space-y-1">
                    <p className={pwRules.minLen ? 'text-[#111111] font-semibold' : 'text-[#4A3E2D]'}>
                      {pwRules.minLen ? '✓' : '•'} Minimum 8 characters
                    </p>
                    <p className={pwRules.twoDigits ? 'text-[#111111] font-semibold' : 'text-[#4A3E2D]'}>
                      {pwRules.twoDigits ? '✓' : '•'} At least 2 numerical digits
                    </p>
                    <p className={pwRules.lower ? 'text-[#111111] font-semibold' : 'text-[#4A3E2D]'}>
                      {pwRules.lower ? '✓' : '•'} At least 1 lowercase letter
                    </p>
                    <p className={pwRules.special ? 'text-[#111111] font-semibold' : 'text-[#4A3E2D]'}>
                      {pwRules.special ? '✓' : '•'} At least 1 special character
                    </p>
                    <p className={pwRules.matches ? 'text-[#111111] font-semibold' : 'text-[#4A3E2D]'}>
                      {pwRules.matches ? '✓' : '•'} Passwords match
                    </p>
                  </div>
                </>
              )}

              {mode === 'LOGIN' && (
                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-[#4A3E2D] cursor-pointer">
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
                    className="text-[#111111] font-semibold hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-[6px] bg-[#111111] hover:bg-[#080808] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Please wait...' : mode === 'LOGIN' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          )}
          </>
          <div className="pt-2 border-t border-[#EFE8D8] text-center text-[11px] text-[#4A3E2D]">
            By continuing, you agree to Giriraj City Garments{' '}
            <a href="/policies/terms-and-conditions" className="underline font-semibold text-[#111111]">Terms of Service</a>{' '}
            and{' '}
            <a href="/policies/privacy-policy" className="underline font-semibold text-[#111111]">Privacy Policy</a>.
          </div>
        </div>
      </div>
    );
  }

  const myOrders = savedOrders.filter((o) => o.customer.customerId === loggedInCustomer.customerId);
  const totalOrdersCount = commerceOrders.length + myOrders.length;
  const initials = (loggedInCustomer.customerName || 'G')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const tabMeta: Record<string, { icon: React.ComponentType<{ className?: string }>; count?: number }> = {
    profile: { icon: User },
    orders: { icon: Package, count: totalOrdersCount },
    'tailoring-requests': { icon: Scissors, count: tailoringRequests.length },
    measurements: { icon: Ruler, count: savedProfiles.length },
    designs: { icon: Sparkles, count: savedDesigns.length },
    addresses: { icon: MapPin, count: customerAddresses.length },
    payments: { icon: CreditCard, count: totalOrdersCount },
    wishlist: { icon: Heart, count: wishlistCount },
    security: { icon: ShieldCheck },
  };

  return (
    <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* Luxury Obsidian × Gold Member Header Banner */}
      <div className="relative rounded-[20px] bg-[#0B0908] text-white border border-[#D6B66B]/55 overflow-hidden p-5 sm:p-7 shadow-[0_20px_50px_-22px_rgba(8,8,8,0.65)]">
        <div aria-hidden="true" className="absolute inset-0 gcg-futuristic-grid opacity-70 pointer-events-none" />
        <div
          aria-hidden="true"
          className="gcg-orb-glow pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full blur-[90px]"
          style={{ background: 'radial-gradient(circle, rgba(214,182,107,0.34) 0%, rgba(214,182,107,0) 70%)' }}
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-[14px] bg-gradient-to-br from-[#E8CC86] via-[#C8A252] to-[#8F702E] text-[#0B0908] font-luxury-serif text-2xl font-bold flex items-center justify-center shrink-0 shadow-lg">
              {initials || 'G'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full gcg-hud-glass text-[10px] font-bold uppercase tracking-[0.18em] text-[#E8CC86]">
                  <ShieldCheck className="w-3 h-3" />
                  <span>GCG Member</span>
                </span>
                <span className="text-[11px] font-semibold text-[#FAF6F0]/70 truncate">
                  ID: {loggedInCustomer.customerId}
                </span>
              </div>
              <h1 className="font-luxury-serif text-2xl sm:text-3xl font-bold text-white mt-1 truncate">
                {loggedInCustomer.customerName}
              </h1>
              {loggedInCustomer.primaryPhone && (
                <p className="text-xs text-[#E8CC86]/85 mt-0.5">+91 {loggedInCustomer.primaryPhone}</p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            {onOpenTailoring && (
              <button
                type="button"
                onClick={() => onOpenTailoring()}
                className="gcg-shimmer-btn min-h-[42px] px-4 py-2 rounded-[10px] bg-gradient-to-r from-[#C8A252] to-[#E4C578] text-[#0B0908] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Custom Tailoring</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[42px] px-4 py-2 rounded-[10px] gcg-hud-glass hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <LogOut className="w-3.5 h-3.5 text-[#E8CC86]" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Horizontal Swipeable Tab Navigation (Mobile & Tablet Friendly, Zero Wrapping Pileup) */}
      <div className="bg-white/90 backdrop-blur-sm border border-[#E5D4A6] rounded-[14px] p-1.5 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory">
          {ACCOUNT_TABS.map((t) => {
            const meta = tabMeta[t.id];
            const Icon = meta?.icon || User;
            const isActive = activeSection === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectSection(t.id)}
                className={`snap-start shrink-0 min-h-[42px] px-3.5 sm:px-4 py-2 rounded-[10px] text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-b from-[#1A1510] to-[#0B0908] text-[#E8CC86] border border-[#D6B66B] shadow-sm'
                    : 'bg-transparent text-[#4A3E2D] border border-transparent hover:bg-[#FAF6F0] hover:text-[#0B0908]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#D6B66B]' : 'text-[#8F702E]'}`} />
                <span className="whitespace-nowrap">{t.label}</span>
                {typeof meta?.count === 'number' && meta.count > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                      isActive ? 'bg-[#D6B66B] text-[#0B0908]' : 'bg-[#F5EBD0] text-[#8F702E]'
                    }`}
                  >
                    {meta.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* PROFILE TAB ONLY: Overview KPI Cards + Personal Details (Zero Duplication) */}
      {activeSection === 'profile' && (
        <div className="space-y-5">
          {/* Quick Account Overview Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { id: 'orders', label: 'My Orders', count: totalOrdersCount, sub: 'Ready-to-wear & Atelier', icon: Package },
              { id: 'tailoring-requests', label: 'Tailoring Requests', count: tailoringRequests.length, sub: 'Quotes & live stitching', icon: Scissors },
              { id: 'addresses', label: 'Saved Addresses', count: customerAddresses.length, sub: 'Delivery locations', icon: MapPin },
              { id: 'designs', label: 'Saved Designs', count: savedDesigns.length, sub: 'Reusable custom styles', icon: Sparkles },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => selectSection(card.id)}
                  className="gcg-card-3d text-left p-4 sm:p-5 rounded-[14px] bg-white border border-[#E5D4A6] hover:border-[#D6B66B] space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-[10px] bg-[#FAF6F0] border border-[#E5D4A6] flex items-center justify-center text-[#8F702E]">
                      <Icon className="w-4 h-4" />
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#8F702E]" />
                  </div>
                  <div>
                    <p className="text-2xl font-extrabold text-[#0B0908]">{card.count}</p>
                    <p className="text-xs font-bold text-[#0B0908] mt-0.5">{card.label}</p>
                    <p className="text-[11px] text-[#5C4E3A]">{card.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#0B0908]">
                  Personal Information
                </h2>
                <p className="text-xs text-[#5C4E3A] mt-0.5">
                  Keep your profile and primary contact details up to date. Manage additional delivery addresses in the Addresses tab.
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectSection('security')}
                className="px-3.5 py-1.5 rounded-[8px] border border-[#E5D4A6] bg-[#FAF6F0] hover:border-[#0B0908] text-xs font-bold text-[#0B0908] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#8F702E]" />
                <span>Manage Security</span>
              </button>
            </div>
            {savedMsg && <p className="p-3 rounded-[10px] bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">{savedMsg}</p>}
            {error && <p className="p-3 rounded-[10px] bg-red-50 border border-red-200 text-xs font-semibold text-red-800">{error}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase text-[#4A3E2D]">Mobile Number (Verified)</label>
                  <button
                    type="button"
                    onClick={() => selectSection('security')}
                    className="text-[11px] font-semibold text-[#8F702E] hover:underline cursor-pointer"
                  >
                    Change via SMS OTP →
                  </button>
                </div>
                <input
                  type="tel"
                  readOnly
                  aria-readonly="true"
                  value={editPhone}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0] text-[#4A3E2D] text-sm cursor-not-allowed focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Door / Flat No</label>
                <input
                  type="text"
                  placeholder="e.g. 12/4A"
                  value={editDoorNo}
                  onChange={(e) => setEditDoorNo(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Street / Road</label>
                <input
                  type="text"
                  placeholder="Street / Road name"
                  value={editStreet}
                  onChange={(e) => setEditStreet(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">Area / Colony</label>
                <input
                  type="text"
                  placeholder="Area / Colony"
                  value={editArea}
                  onChange={(e) => setEditArea(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">City / Town</label>
                <input
                  type="text"
                  placeholder="Locality / Town / City"
                  value={editLocality}
                  onChange={(e) => setEditLocality(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">District / State</label>
                <input
                  type="text"
                  placeholder="District / State"
                  value={editDistrict}
                  onChange={(e) => setEditDistrict(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#4A3E2D] mb-1">PIN Code *</label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit PIN Code"
                  value={editPinCode}
                  onChange={(e) => setEditPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[#E5D4A6] bg-[#FAF6F0]/40 text-sm focus:outline-none focus:border-[#0B0908]"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleUpdateProfile}
              className="gcg-shimmer-btn min-h-[46px] px-7 py-2.5 rounded-[10px] bg-gradient-to-b from-[#1A1510] to-[#0B0908] text-[#E8CC86] border border-[#D6B66B] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer shadow-sm transition-all active:scale-[0.98]"
            >
              <Save className="w-4 h-4" />
              <span>Save Profile</span>
            </button>
          </div>
        </div>
      )}

      {/* Multi-Address Book */}
      {activeSection === 'addresses' && (
        <div className="panel-luxury rounded-[14px] border border-[#EFE8D8] p-6 space-y-5">
          <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">
            Saved Delivery Addresses ({customerAddresses.length})
          </h2>
          {addrMsg && <p className="text-xs font-semibold text-[#111111]">{addrMsg}</p>}
          {customerAddresses.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {customerAddresses.map((addr) => (
                <div key={addr.id} className="p-4 rounded-[8px] border border-[#EFE8D8] space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-[#111111]">
                      {addr.label || 'Home'} {addr.isDefault ? '· Default' : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAddressId(String(addr.id));
                          const parts = String(addr.addressLine1 || '').split(',').map((s: string) => s.trim());
                          setAddrForm({
                            label: addr.label || 'Home',
                            doorNo: parts[0] || '',
                            street: parts[1] || addr.addressLine1 || '',
                            areaLocation: parts.slice(2).join(', '),
                            city: addr.city || '',
                            district: addr.city || '',
                            state: addr.state || '',
                            pinCode: addr.pinCode || '',
                            landmark: '',
                            isDefault: Boolean(addr.isDefault),
                          });
                          setAddrMsg(`Editing "${addr.label || 'Home'}" address below.`);
                        }}
                        className="text-[11px] font-semibold text-[#8F702E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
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
                          className="text-[11px] font-semibold text-[#111111] hover:underline cursor-pointer"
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
                  <p className="text-[#080808]">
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
              const isEdit = Boolean(editingAddressId);
              const url = isEdit
                ? `/api/customer/addresses/${encodeURIComponent(editingAddressId!)}`
                : '/api/customer/addresses';
              const res = await fetch(url, {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(addrForm),
              });
              const data = await res.json();
              if (res.ok && data.ok && data.address) {
                if (isEdit) {
                  setCustomerAddresses((prev) =>
                    prev.map((a) => (String(a.id) === String(editingAddressId) ? data.address : a))
                  );
                  setEditingAddressId(null);
                  setAddrMsg('Address updated successfully.');
                } else {
                  setCustomerAddresses((prev) => [data.address, ...prev]);
                  setAddrMsg('Address saved to your account.');
                }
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
              } else {
                setAddrMsg(data.error || 'Could not save address.');
              }
            }}
            className="pt-4 border-t border-[#EFE8D8] space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase text-[#4A3E2D]">
                {editingAddressId ? 'Edit Saved Address' : 'Add New Address'}
              </p>
              {editingAddressId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddressId(null);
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
                    setAddrMsg(null);
                  }}
                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                placeholder="Label (Home / Office)"
                value={addrForm.label}
                onChange={(e) => setAddrForm((f) => ({ ...f, label: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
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
                      if (d.serviceable && (d.city || d.district || d.state || d.area)) {
                        setAddrForm((f) => ({
                          ...f,
                          city: f.city || d.city || d.area?.city || '',
                          district: f.district || d.district || d.area?.district || '',
                          state: f.state || d.state || d.area?.state || '',
                        }));
                      }
                    }
                  } else {
                    setAddrPinStatus(null);
                  }
                }}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                required
                placeholder="House / Door No *"
                value={addrForm.doorNo}
                onChange={(e) => setAddrForm((f) => ({ ...f, doorNo: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                required
                placeholder="Street *"
                value={addrForm.street}
                onChange={(e) => setAddrForm((f) => ({ ...f, street: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                placeholder="Area / Locality"
                value={addrForm.areaLocation}
                onChange={(e) => setAddrForm((f) => ({ ...f, areaLocation: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                required
                placeholder="City *"
                value={addrForm.city}
                onChange={(e) => setAddrForm((f) => ({ ...f, city: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                placeholder="District"
                value={addrForm.district}
                onChange={(e) => setAddrForm((f) => ({ ...f, district: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                required
                placeholder="State *"
                value={addrForm.state}
                onChange={(e) => setAddrForm((f) => ({ ...f, state: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
              <input
                placeholder="Landmark (optional)"
                value={addrForm.landmark}
                onChange={(e) => setAddrForm((f) => ({ ...f, landmark: e.target.value }))}
                className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
              />
            </div>
            {addrPinStatus && (
              <p className={`text-xs font-semibold ${addrPinStatus.serviceable ? 'text-[#111111]' : 'text-amber-700'}`}>
                {addrPinStatus.message}
              </p>
            )}
            <button
              type="submit"
              className="px-5 py-2 rounded-[6px] bg-[#111111] text-white text-xs font-semibold cursor-pointer"
            >
              {editingAddressId ? 'Update Delivery Address' : 'Add Delivery Address'}
            </button>
          </form>
        </div>
      )}

      {/* Account Security — STRICTLY on Security Tab (Removed Duplication from Profile) */}
      {activeSection === 'security' && (
        <>
          <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
            <h2 className="font-luxury-serif text-xl font-bold text-[#080808] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#111111]" />
              <span>Connected Sign-In Methods</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <p className="font-bold text-[#080808]">Mobile SMS OTP</p>
                <p className="text-[#4A3E2D] mt-0.5">
                  {accountMethods?.hasVerifiedMobile ? `Verified (+91 ${accountMethods.primaryPhone})` : 'Not linked yet'}
                </p>
              </div>
              <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <p className="font-bold text-[#080808]">Password Sign-In</p>
                <p className="text-[#4A3E2D] mt-0.5">
                  {accountMethods?.hasPassword ? 'Password configured' : 'No password set (Google / OTP only)'}
                </p>
              </div>
              <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#EFE8D8]">
                <p className="font-bold text-[#080808] flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5" /> Google Sign-In
                </p>
                <p className="text-[#4A3E2D] mt-0.5">
                  {accountMethods?.googleLinked ? `Linked (${accountMethods.googleEmail || 'Google'})` : 'Not linked'}
                </p>
              </div>
            </div>
            {!accountMethods?.googleLinked && (
              <div className="pt-2 space-y-2">
                <p className="text-xs text-[#4A3E2D]">Link your Google account to sign in seamlessly while keeping your existing Customer ID.</p>
                {linkMsg && <p className="text-xs font-semibold text-[#111111]">{linkMsg}</p>}
                <GoogleSignInButton
                  label="Link Google Account"
                  onCredential={async (idToken) => {
                    setLinkMsg(null);
                    const res = await fetch('/api/auth/google/link', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ idToken }),
                    });
                    const d = await res.json().catch(() => ({}));
                    if (res.ok && d.ok) {
                      setLinkMsg(d.message || 'Google account linked.');
                      setAccountMethods((prev) => (prev ? { ...prev, googleLinked: true, googleEmail: d.email || null } : prev));
                    } else {
                      setLinkMsg(d.error || 'Could not link Google account.');
                    }
                  }}
                />
              </div>
            )}
          </div>

          {accountMethods && !accountMethods.hasPassword ? (
            <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
              <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">Account Security · Set Password</h2>
              <p className="text-xs text-[#4A3E2D]">Set an account password so you can also sign in with your email and password.</p>
              {initialPwMsg && <p className="text-xs font-semibold text-[#111111]">{initialPwMsg}</p>}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setInitialPwMsg(null);
                  const res = await fetch('/api/auth/set-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(initialPwForm),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (res.ok && data.ok) {
                    setInitialPwForm({ newPassword: '', confirmPassword: '' });
                    setInitialPwMsg(data.message || 'Password set successfully.');
                    setAccountMethods((prev) => (prev ? { ...prev, hasPassword: true } : prev));
                  } else {
                    setInitialPwMsg(data.error || 'Could not set password.');
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <input
                  required
                  type="password"
                  placeholder="New Strong Password"
                  value={initialPwForm.newPassword}
                  onChange={(e) => setInitialPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                  className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
                />
                <input
                  required
                  type="password"
                  placeholder="Confirm New Password"
                  value={initialPwForm.confirmPassword}
                  onChange={(e) => setInitialPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                  className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
                />
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-[6px] bg-[#080808] hover:bg-[#111111] text-white text-xs font-semibold cursor-pointer"
                  >
                    Set Account Password
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
              <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">Account Security · Change Password</h2>
          {pwMsg && <p className="text-xs font-semibold text-[#111111]">{pwMsg}</p>}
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
              className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
            />
            <input
              required
              type="password"
              placeholder="New Strong Password"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
            />
            <input
              required
              type="password"
              placeholder="Confirm New Password"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="px-3.5 py-2 rounded-[6px] border border-[#EFE8D8] text-sm"
            />
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="px-5 py-2 rounded-[6px] bg-[#080808] hover:bg-[#111111] text-white text-xs font-semibold cursor-pointer"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
          )}
        <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">
            Change Mobile Number
          </h2>
          <p className="text-xs text-[#4A3E2D]">
            Current verified mobile: <strong>+91 {loggedInCustomer.primaryPhone}</strong>. Enter a new 10-digit mobile number and verify via SMS OTP.
          </p>
          <SmsOtpPanel
            purpose="CHANGE_MOBILE"
            onVerifiedMobileChange={(data) => {
              if (data.customer) {
                onLogin(data.customer);
              }
              setSavedMsg(data.message || 'Mobile number updated via SMS OTP.');
            }}
          />
        </div>
        <CustomerWhatsAppConsentPanel />
        <CustomerSecuritySessionsPanel onSignedOutAll={onLogout} />
        </>
      )}

      {activeSection === 'measurements' && (
        <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">Saved Measurement Profile</h2>
            {onOpenTailoring && (
              <button
                type="button"
                onClick={() => onOpenTailoring()}
                className="px-4 py-2 rounded-[6px] bg-[#111111] text-white text-xs font-semibold cursor-pointer"
              >
                Update in Measurement Studio
              </button>
            )}
          </div>
          {savedProfiles.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#EFE8D8]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                Versioned Measurement Profiles ({savedProfiles.length})
              </p>
              {savedProfiles.map((prof) => (
                <div key={prof.profileId} className="p-4 bg-[#FFFDF7] border border-[#EFE8D8] rounded-[10px] text-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#080808]">{prof.profileName} ({prof.garmentType})</p>
                      <p className="text-[#4A3E2D]">
                        Version {prof.version || 1} · Unit: {prof.unit || 'in'} · Updated: {String(prof.updatedAt || '').slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {Array.isArray(prof.versions) && prof.versions.length > 0 && (
                        <span className="text-[11px] text-[#8F702E] font-semibold">
                          {prof.versions.length} prior version(s) preserved
                        </span>
                      )}
                      {onOpenTailoring && (
                        <button
                          type="button"
                          onClick={() => onOpenTailoring(prof.garmentType)}
                          className="px-3 py-1 rounded-[6px] bg-[#080808] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Use for Order
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await fetch(`/api/public/tailoring/measurements/${encodeURIComponent(prof.profileId)}`, {
                            method: 'DELETE',
                            credentials: 'include',
                          });
                          if (r.ok) {
                            setSavedProfiles((prev) => prev.filter((p) => p.profileId !== prof.profileId));
                          }
                        }}
                        className="px-2.5 py-1 rounded-[6px] border border-[#B42335]/40 text-[#B42335] text-[11px] font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  {prof.values && typeof prof.values === 'object' && Object.keys(prof.values).length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      {Object.entries(prof.values)
                        .filter(([, v]) => v !== '' && v !== null && v !== undefined)
                        .map(([k, v]) => (
                          <div key={k} className="px-2.5 py-1.5 rounded bg-white border border-[#EFE8D8] flex justify-between gap-2">
                            <span className="text-[#4A3E2D] truncate">{k}</span>
                            <span className="font-bold text-[#080808]">{String(v)} {prof.unit === 'cm' ? 'cm' : '"'}</span>
                          </div>
                        ))}
                    </div>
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
                      <div key={k} className="p-3 bg-[#FFFDF7] border border-[#EFE8D8] rounded-[8px]">
                        <p className="text-[10px] uppercase tracking-wider text-[#4A3E2D] font-semibold">{k}</p>
                        <p className="text-sm font-bold text-[#080808] mt-0.5">{String(v)}</p>
                      </div>
                    ))}
                </div>
              );
            }
            return (
              <p className="text-sm text-[#4A3E2D]">
                No saved measurements on file yet. Submit measurements during Custom Tailoring to save them here.
              </p>
            );
          })()}
        </div>
      )}

      {activeSection === 'designs' && (
        <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">
                Saved Garment Designs ({savedDesigns.length})
              </h2>
              <p className="text-xs text-[#4A3E2D] mt-0.5">
                Reuse your saved neckline, sleeve, lining, and fabric configurations in Custom Tailoring.
              </p>
            </div>
            <div className="flex gap-2">
              {onOpenTailoring && (
                <button
                  type="button"
                  onClick={() => onOpenTailoring()}
                  className="px-4 py-2 rounded-[6px] bg-[#080808] text-[#D6B66B] text-xs font-semibold cursor-pointer"
                >
                  New Custom Design
                </button>
              )}
              {onOpenDesignStudio && (
                <button
                  type="button"
                  onClick={onOpenDesignStudio}
                  className="px-4 py-2 rounded-[6px] border border-[#EFE8D8] text-[#080808] text-xs font-semibold cursor-pointer"
                >
                  Open Visual Studio
                </button>
              )}
            </div>
          </div>
          {savedDesigns.length === 0 ? (
            <p className="text-sm text-[#4A3E2D]">
              No saved designs yet. Configure a garment in the Custom Tailoring Design Studio and click &ldquo;Save Design for Future Orders&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedDesigns.map((d) => (
                <div key={d.designId} className="p-4 rounded-[10px] bg-[#FFFDF7] border border-[#EFE8D8] space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#080808]">{d.title}</p>
                      <p className="text-[#8F702E] font-semibold">{d.garmentType}</p>
                    </div>
                    <span className="text-[10px] text-[#4A3E2D]">{String(d.createdAt || '').slice(0, 10)}</span>
                  </div>
                  <div className="text-[#4A3E2D] space-y-0.5">
                    {d.designSelection?.frontNeckName && <p>Front Neck: <strong>{d.designSelection.frontNeckCode ? `${d.designSelection.frontNeckCode} · ` : ''}{d.designSelection.frontNeckName}</strong></p>}
                    {d.designSelection?.backNeckName && <p>Back Neck: <strong>{d.designSelection.backNeckCode ? `${d.designSelection.backNeckCode} · ` : ''}{d.designSelection.backNeckName}</strong></p>}
                    {d.designSelection?.sleeveStyle && <p>Sleeve: <strong>{d.designSelection.sleeveStyle}</strong></p>}
                    {d.notes && <p className="italic">{d.notes}</p>}
                  </div>
                  <div className="pt-2 flex items-center gap-2">
                    {onOpenTailoring && (
                      <button
                        type="button"
                        onClick={() => onOpenTailoring(d.garmentType)}
                        className="px-3 py-1.5 rounded-[6px] bg-[#080808] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Reuse in Tailoring
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await fetch(`/api/public/tailoring/saved-designs/${encodeURIComponent(d.designId)}`, {
                          method: 'DELETE',
                          credentials: 'include',
                        });
                        if (r.ok) {
                          setSavedDesigns((prev) => prev.filter((item) => item.designId !== d.designId));
                        }
                      }}
                      className="px-3 py-1.5 rounded-[6px] border border-[#B42335]/40 text-[#B42335] text-[11px] font-semibold cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeSection === 'wishlist' && (
        <div className="bg-white rounded-[8px] border border-[#EFE8D8] p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl font-bold text-[#080808]">Saved Wishlist ({wishlistCount})</h2>
          <p className="text-sm text-[#4A3E2D]">
            View and manage your saved ready-to-wear and custom-fit styles.
          </p>
          {onOpenWishlist && (
            <button
              type="button"
              onClick={onOpenWishlist}
              className="px-5 py-2.5 rounded-[6px] bg-[#111111] text-white text-xs font-semibold cursor-pointer"
            >
              Open Wishlist Page
            </button>
          )}
        </div>
      )}

      {activeSection === 'payments' && (
        <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-5 sm:p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#0B0908]">Payment &amp; Balance History</h2>
          {commerceOrders.length === 0 && myOrders.length === 0 ? (
            <p className="text-sm text-[#4A3E2D]">No payment records found yet.</p>
          ) : (
            <div className="space-y-3">
              {commerceOrders.map((ord) => (
                <div key={`pay-c-${ord.orderId}`} className="p-4 rounded-[12px] bg-[#FAF6F0]/60 border border-[#E5D4A6] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0B0908]">Online Order #{ord.orderNumber || ord.orderId}</p>
                    <p className="text-xs text-[#5C4E3A]">Status: <strong>{ord.paymentStatus || 'PENDING'}</strong></p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-[#0B0908] luxury-price">
                      Total: ₹{Number(ord.totalAmount || 0).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[#5C4E3A] luxury-price">
                      Balance: ₹{Number(ord.balanceAmount || 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              ))}
              {myOrders.map((ord) => (
                <div key={`pay-e-${ord.id}`} className="p-4 rounded-[12px] bg-white border border-[#E5D4A6] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0B0908]">Atelier Order #{ord.customer.billNumber || ord.id}</p>
                    <p className="text-xs text-[#5C4E3A]">Date: {ord.customer.date}</p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-[#0B0908] luxury-price">
                      Total: ₹{Number((ord as any).pricing?.totalAmount ?? (ord as any).payment?.totalAmount ?? 0).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[#5C4E3A] luxury-price">
                      Advance Paid: ₹{Number((ord as any).pricing?.advancePaid ?? (ord as any).payment?.advancePaid ?? 0).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAILORING REQUESTS TAB ONLY (No Duplicated Orders List Below) */}
      {activeSection === 'tailoring-requests' && (
        <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#0B0908] flex items-center gap-2">
              <Scissors className="w-5 h-5 text-[#8F702E]" />
              <span>Custom Tailoring Requests ({tailoringRequests.length})</span>
            </h2>
            {onOpenTailoring && (
              <button
                type="button"
                onClick={() => onOpenTailoring()}
                className="gcg-shimmer-btn px-4 py-2 rounded-[10px] bg-gradient-to-b from-[#1A1510] to-[#0B0908] text-[#E8CC86] border border-[#D6B66B] text-xs font-extrabold uppercase tracking-wider cursor-pointer"
              >
                New Custom Order →
              </button>
            )}
          </div>
          {quoteActionMsg && (
            <p className="p-3 rounded-[10px] bg-[#FAF6F0] border border-[#D6B66B] text-xs font-semibold text-[#0B0908]">
              {quoteActionMsg}
            </p>
          )}
          {tailoringRequests.length === 0 ? (
            <div className="p-5 rounded-[12px] bg-[#FAF6F0] border border-[#E5D4A6] text-sm text-[#4A3E2D] flex flex-wrap items-center justify-between gap-3">
              <span>No custom tailoring requests submitted yet.</span>
              {onOpenTailoring && (
                <button
                  type="button"
                  onClick={() => onOpenTailoring()}
                  className="gcg-shimmer-btn px-5 py-2.5 rounded-[10px] bg-[#0B0908] text-[#E8CC86] border border-[#D6B66B] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Start Custom Tailoring →
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {tailoringRequests.map((tr) => {
                const isHighlighted = initialOrderId && tr.requestId === initialOrderId;
                const q = tr.activeQuotation;
                const stageIdx =
                  tr.status === 'SENT_TO_ERP'
                    ? 4
                    : tr.status === 'ADVANCE_PAID_READY_FOR_ERP'
                      ? 3
                      : tr.status === 'APPROVED_AWAITING_PAYMENT'
                        ? 2
                        : tr.status === 'QUOTED'
                          ? 1
                          : 0;
                return (
                  <div
                    key={tr.requestId}
                    className={`p-4 sm:p-5 rounded-[14px] border space-y-3 ${
                      isHighlighted ? 'border-[#D6B66B] bg-[#FAF6F0] ring-1 ring-[#D6B66B]' : 'border-[#E5D4A6] bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm sm:text-base text-[#0B0908]">
                          {tr.requestId} — {tr.garmentType}
                        </p>
                        <p className="text-xs text-[#4A3E2D] mt-0.5">
                          Status: <strong>{String(tr.status || '').replace(/_/g, ' ')}</strong> · Payment:{' '}
                          <strong>{String(tr.paymentStatus || 'PAYMENT_ON_HOLD').replace(/_/g, ' ')}</strong>
                          {tr.erpReference ? ` · ERP Ref: ${tr.erpReference}` : ''}
                        </p>
                        {tr.designSelection && (
                          <p className="text-[11px] text-[#5C4E3A] mt-1">
                            Front: {tr.designSelection.frontNeckName || 'Standard'} · Back: {tr.designSelection.backNeckName || 'Standard'} · Sleeve: {tr.designSelection.sleeveStyle || 'Standard'}
                          </p>
                        )}
                      </div>
                      {q && (
                        <div className="text-left sm:text-right text-xs space-y-1">
                          <p className="font-bold text-sm text-[#0B0908] luxury-price">
                            Quotation v{q.version}: ₹{Number(q.totalQuotation || 0).toLocaleString('en-IN')}
                          </p>
                          <p className="text-[11px] text-[#5C4E3A]">
                            Stitching ₹{Number(q.stitchingCharge || 0)} · Fabric ₹{Number(q.fabricCharge || 0)} · Custom ₹{Number(q.customisationCharge || 0)} · Tax ₹{Number(q.taxAmount || 0)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px]">
                      {['Submitted', 'Quoted', 'Approved', 'Advance Paid', 'In Production'].map((lbl, i) => (
                        <div
                          key={lbl}
                          className={`px-2 py-1.5 rounded-[6px] text-center font-bold ${
                            i <= stageIdx ? 'bg-[#0B0908] text-[#E8CC86]' : 'bg-[#FAF6F0] text-[#5C4E3A] border border-[#E5D4A6]'
                          }`}
                        >
                          {lbl}
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {q && tr.status === 'QUOTED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleQuotationAction(tr.requestId, 'APPROVE')}
                            className="px-4 py-2 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                          >
                            Approve Quotation
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleQuotationAction(tr.requestId, 'REQUEST_REVISION')}
                            className="px-4 py-2 rounded-[8px] border border-[#D6B66B] bg-[#FAF6F0] text-[#0B0908] text-xs font-bold cursor-pointer"
                          >
                            Request Revision
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleQuotationAction(tr.requestId, 'REJECT')}
                            className="px-4 py-2 rounded-[8px] border border-[#B42335]/40 text-[#B42335] text-xs font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {tr.status === 'APPROVED_AWAITING_PAYMENT' && (
                        <button
                          type="button"
                          disabled={payingAdvanceId === tr.requestId}
                          onClick={() => void handlePayAdvance(tr)}
                          className="gcg-shimmer-btn px-4 py-2 rounded-[8px] bg-[#0B0908] text-[#E8CC86] border border-[#D6B66B] text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {payingAdvanceId === tr.requestId ? 'Preparing Payment...' : 'Pay Advance Online'}
                        </button>
                      )}
                      {tr.commerceOrderId && (
                        <button
                          type="button"
                          onClick={() => onTrackOrder(tr.commerceOrderId)}
                          className="px-4 py-2 rounded-[8px] border border-[#E5D4A6] bg-[#FAF6F0] text-xs font-bold text-[#0B0908] cursor-pointer"
                        >
                          Track Order →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ORDERS TAB ONLY (No Duplication in Profile or Tailoring Tabs) */}
      {activeSection === 'orders' && (
        <div className="panel-luxury rounded-[16px] border border-[#E5D4A6] p-5 sm:p-6 space-y-4">
          <h2 className="font-luxury-serif text-xl sm:text-2xl font-bold text-[#0B0908] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#8F702E]" />
            <span>My Orders ({totalOrdersCount})</span>
          </h2>
          {initialOrderId && (
            <div className="p-3 rounded-[8px] bg-[#FFFDF7] border border-[#111111]/30 text-xs text-[#080808] flex items-center justify-between">
              <span>Selected Order Reference: <strong>{initialOrderId}</strong></span>
              <button
                type="button"
                onClick={() => onTrackOrder(initialOrderId)}
                className="text-xs font-semibold text-[#111111] underline cursor-pointer"
              >
                Open Live Tracking →
              </button>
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
          {orderActionMsg && (
            <div
              role="status"
              aria-live="polite"
              className={`p-3 rounded-[8px] border text-xs font-semibold ${
                orderActionMsg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {orderActionMsg.text}
            </div>
          )}
          {commerceOrders.length > 0 && (
            <div className="space-y-3 pb-3 border-b border-[#EFE8D8]">
              {commerceOrders.map((ord) => {
                const statusUpper = String(ord.status || '').toUpperCase();
                const canRetry = statusUpper !== 'CANCELLED' && String(ord.paymentStatus || '').toUpperCase() !== 'PAID';
                const canCancel = ['NEW', 'CONFIRMED', 'PAYMENT_PENDING'].includes(statusUpper);
                const canReturn = ['DELIVERED', 'COMPLETED', 'DISPATCHED'].includes(statusUpper);
                const ordNo = String(ord.orderNumber || ord.orderId || '');
                const isExpanded = Boolean(expandedOrderIds[ord.orderId]);
                return (
                  <div
                    key={ord.orderId}
                    className="p-4 rounded-[10px] border border-[#EFE8D8] bg-white space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-sm text-[#080808]">
                          Online Order #{ordNo}
                        </p>
                        <p className="text-xs text-[#4A3E2D]">
                          Status: <strong>{ord.status}</strong> · Payment: <strong>{ord.paymentStatus}</strong> · Total: ₹{Number(ord.totalAmount || 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedOrderIds((prev) => ({ ...prev, [ord.orderId]: !prev[ord.orderId] }))
                          }
                          className="px-3 py-2 rounded-[6px] border border-[#EFE8D8] bg-[#FAF6F0] text-xs font-semibold text-[#080808] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          <span>{isExpanded ? 'Hide Details' : 'Order Details'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(ord)}
                          className="px-3 py-2 rounded-[6px] border border-[#EFE8D8] bg-white hover:bg-[#FAF6F0] text-xs font-semibold text-[#080808] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>
                        {canRetry && (
                          <button
                            type="button"
                            disabled={retryingOrderNo === ordNo}
                            onClick={() => void handleRetryPayment(ord)}
                            className="px-3 py-2 rounded-[6px] bg-[#111111] hover:bg-[#333333] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                          >
                            {retryingOrderNo === ordNo ? 'Preparing...' : 'Retry Payment'}
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            disabled={cancellingOrderNo === ordNo}
                            onClick={() => void handleCancelOrder(ordNo)}
                            className="px-3 py-2 rounded-[6px] border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {cancellingOrderNo === ordNo ? 'Cancelling...' : 'Cancel Order'}
                          </button>
                        )}
                        {canReturn && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnTargetOrder((cur) => (cur === ordNo ? null : ordNo));
                              setReturnReason('');
                            }}
                            className="px-3 py-2 rounded-[6px] border border-[#D6B66B] bg-[#FAF6F0] text-[#080808] text-xs font-semibold cursor-pointer"
                          >
                            Return / Replace
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onTrackOrder(ord.orderId)}
                          className="px-3 py-2 rounded-[6px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-semibold cursor-pointer"
                        >
                          Track
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-[#EFE8D8] text-xs space-y-2 bg-[#FFFDF7] p-3 rounded-[8px]">
                        <p className="text-[#4A3E2D]">
                          <strong>Placed On:</strong> {ord.createdAt ? new Date(ord.createdAt).toLocaleString('en-IN') : '—'}
                          {ord.deliveryAddress ? ` · Delivery Address: ${ord.deliveryAddress}` : ''}
                        </p>
                        {Array.isArray(ord.items) && ord.items.length > 0 && (
                          <div className="divide-y divide-[#EFE8D8]">
                            {ord.items.map((it: any) => (
                              <div key={it.id} className="py-1.5 flex items-center justify-between gap-2">
                                <span className="font-medium text-[#080808]">
                                  {it.garmentName} × {it.quantity}
                                </span>
                                <span className="font-bold text-[#080808]">
                                  ₹{Number(it.lineTotal || 0).toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap justify-between gap-2 pt-1 font-semibold text-[#080808]">
                          <span>Paid: ₹{Number(ord.advanceAmount || 0).toLocaleString('en-IN')}</span>
                          <span>Balance Due: ₹{Number(ord.balanceAmount || 0).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    )}

                    {returnTargetOrder === ordNo && (
                      <div className="pt-3 border-t border-[#EFE8D8] bg-[#FAF6F0] p-3 rounded-[8px] space-y-2.5 text-xs">
                        <p className="font-bold text-[#080808]">Submit Return or Replacement Request for #{ordNo}</p>
                        <div className="flex gap-2">
                          {(['RETURN', 'REPLACEMENT'] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setReturnType(t)}
                              className={`px-3 py-1.5 rounded-[6px] font-semibold cursor-pointer ${
                                returnType === t ? 'bg-[#111111] text-white' : 'bg-white border border-[#EFE8D8] text-[#4A3E2D]'
                              }`}
                            >
                              {t === 'RETURN' ? 'Return & Refund' : 'Size / Piece Replacement'}
                            </button>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          value={returnReason}
                          onChange={(e) => setReturnReason(e.target.value)}
                          placeholder="Describe the issue (e.g., fitting adjustment needed, damaged packaging, wrong size)..."
                          className="w-full px-3 py-2 rounded-[6px] border border-[#EFE8D8] bg-white text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={submittingReturn}
                            onClick={() => void handleSubmitReturnRequest(ordNo)}
                            className="px-4 py-1.5 rounded-[6px] bg-[#111111] text-white font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {submittingReturn ? 'Submitting...' : 'Submit Request'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setReturnTargetOrder(null)}
                            className="px-3 py-1.5 rounded-[6px] border border-[#EFE8D8] bg-white text-[#4A3E2D] font-semibold cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {myOrders.length === 0 && commerceOrders.length === 0 ? (
            <p className="text-sm text-[#4A3E2D]">No orders found for your account yet.</p>
          ) : (
            <div className="space-y-3">
              {myOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-[8px] border border-[#EFE8D8] flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-bold text-sm text-[#080808]">
                      Order #{ord.customer.billNumber || ord.id}
                    </p>
                    <p className="text-xs text-[#4A3E2D]">
                      Date: {ord.customer.date} · Status: {ord.status.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTrackOrder(ord.id)}
                    className="px-4 py-2 rounded-[6px] bg-[#FFFDF7] border border-[#EFE8D8] text-xs font-semibold cursor-pointer"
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
