import React, { useEffect, useRef, useState } from 'react';

interface GoogleSignInButtonProps {
  label?: string;
  onCredential: (idToken: string) => void;
  onError?: (msg: string) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: { client_id: string; callback: (resp: { credential?: string }) => void }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  label = 'Continue with Google',
  onCredential,
  onError,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [config, setConfig] = useState<{ googleEnabled: boolean; googleClientId: string } | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/otp/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setConfig({
          googleEnabled: Boolean(d.googleEnabled && d.googleClientId),
          googleClientId: String(d.googleClientId || ''),
        });
      })
      .catch(() => {
        if (active) setConfig({ googleEnabled: false, googleClientId: '' });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!config?.googleEnabled || !config.googleClientId) return;
    if (window.google?.accounts?.id) {
      setScriptReady(true);
      return;
    }
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => setScriptReady(true));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => onError?.('Unable to load Google Identity Services.');
    document.head.appendChild(script);
  }, [config?.googleEnabled, config?.googleClientId, onError]);

  useEffect(() => {
    if (!scriptReady || !config?.googleEnabled || !config.googleClientId || !containerRef.current) return;
    try {
      window.google?.accounts?.id?.initialize({
        client_id: config.googleClientId,
        callback: (resp) => {
          if (resp?.credential) {
            onCredential(resp.credential);
          } else {
            onError?.('Google sign-in did not return a credential.');
          }
        },
      });
      containerRef.current.innerHTML = '';
      window.google?.accounts?.id?.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'continue_with',
        shape: 'rectangular',
      });
    } catch {
      onError?.('Failed to initialize Google Sign-In button.');
    }
  }, [scriptReady, config, onCredential, onError]);

  if (config && !config.googleEnabled) {
    return (
      <div className="rounded-[8px] border border-[#D7D1C9] bg-[#F0EFEB] px-4 py-2.5 text-center text-xs text-[#706862]">
        <span className="font-semibold text-[#2B211E]">{label}</span> · Google Sign-In will activate once{' '}
        <code>GOOGLE_CLIENT_ID</code> &amp; <code>GOOGLE_AUTH_ENABLED=true</code> are configured.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div ref={containerRef} className="flex justify-center min-h-[42px]" aria-label={label} />
    </div>
  );
};
