let razorpayLoadPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof (window as any).Razorpay === 'function') return Promise.resolve(true);
  if (razorpayLoadPromise) return razorpayLoadPromise;

  razorpayLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(typeof (window as any).Razorpay === 'function'), { once: true });
      existing.addEventListener('error', () => {
        razorpayLoadPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(typeof (window as any).Razorpay === 'function');
    script.onerror = () => {
      razorpayLoadPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return razorpayLoadPromise;
}
