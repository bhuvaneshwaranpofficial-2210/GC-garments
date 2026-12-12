/**
 * Direct hidden-iframe HTML document printer for GCG ERP printouts.
 *
 * Prints directly from an in-viewport 1x1 invisible iframe so no extra
 * `about:blank` browser tab or popup window is opened.
 */
export interface PrintHtmlOptions {
  frameId?: string;
  windowFeatures?: string;
}

export function printHtmlDocument(html: string, options?: PrintHtmlOptions): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const frameId = options?.frameId || 'gcg-print-frame';

  try {
    const existingFrame = document.getElementById(frameId);
    if (existingFrame && existingFrame.parentNode) {
      existingFrame.parentNode.removeChild(existingFrame);
    }

    const iframe = document.createElement('iframe');
    iframe.id = frameId;
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.border = '0';
    iframe.style.opacity = '0.01';
    iframe.style.pointerEvents = 'none';
    iframe.style.zIndex = '-1';

    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = iframe.contentDocument || win?.document;
    if (!win || !doc) {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
      return false;
    }

    doc.open();
    doc.write(html);
    doc.close();

    let printed = false;
    let cleaned = false;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 500);
    };

    try {
      win.onafterprint = cleanup;
    } catch {
      // Ignore if onafterprint cannot be assigned
    }

    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        win.focus();
        win.print();
      } catch {
        cleanup();
      }
    };

    const imgs = doc.images ? Array.from(doc.images) : [];
    const pending = imgs.filter((img) => !img.complete);

    if (pending.length === 0) {
      window.setTimeout(triggerPrint, 100);
    } else {
      let remaining = pending.length;
      const onSettled = () => {
        remaining -= 1;
        if (remaining <= 0) {
          triggerPrint();
        }
      };
      pending.forEach((img) => {
        img.addEventListener('load', onSettled, { once: true });
        img.addEventListener('error', onSettled, { once: true });
      });
      window.setTimeout(triggerPrint, 1500);
    }

    window.setTimeout(cleanup, 120000);
    return true;
  } catch {
    return false;
  }
}
