import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { printHtmlDocument } from '../src/utils/printHtmlDocument';

describe('printHtmlDocument', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as any).window = originalWindow;
    (globalThis as any).document = originalDocument;
  });

  function setupMockDom(images: Array<{ complete: boolean; addEventListener: ReturnType<typeof vi.fn> }> = []) {
    const mockWin = {
      focus: vi.fn(),
      print: vi.fn(),
      onafterprint: null as null | (() => void),
    };

    const mockDoc = {
      open: vi.fn(),
      write: vi.fn(),
      close: vi.fn(),
      images,
    };

    const mockIframe: any = {
      id: '',
      style: {} as Record<string, string>,
      setAttribute: vi.fn(),
      contentWindow: mockWin,
      contentDocument: mockDoc,
      parentNode: null as any,
    };

    const mockBody = {
      appendChild: vi.fn((el: any) => {
        el.parentNode = mockBody;
      }),
      removeChild: vi.fn((el: any) => {
        el.parentNode = null;
      }),
    };

    (globalThis as any).document = {
      getElementById: vi.fn(() => null),
      createElement: vi.fn((tag: string) => {
        if (tag === 'iframe') return mockIframe;
        return {};
      }),
      body: mockBody,
    };

    const windowOpenSpy = vi.fn();
    (globalThis as any).window = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      open: windowOpenSpy,
    };

    return { mockIframe, mockWin, mockDoc, mockBody, windowOpenSpy };
  }

  it('does not call window.open and prints directly via an in-viewport 1x1 invisible iframe', () => {
    const { mockIframe, mockWin, mockDoc, windowOpenSpy } = setupMockDom([]);

    const result = printHtmlDocument('<html><body><h1>Receipt</h1></body></html>', {
      frameId: 'test-print-frame',
    });

    expect(result).toBe(true);
    expect(windowOpenSpy).not.toHaveBeenCalled();
    expect(mockIframe.id).toBe('test-print-frame');
    expect(mockIframe.style.position).toBe('fixed');
    expect(mockIframe.style.width).toBe('1px');
    expect(mockIframe.style.height).toBe('1px');
    expect(mockIframe.style.opacity).toBe('0.01');
    expect(mockIframe.style.zIndex).toBe('-1');
    expect(mockDoc.open).toHaveBeenCalledTimes(1);
    expect(mockDoc.write).toHaveBeenCalledWith('<html><body><h1>Receipt</h1></body></html>');
    expect(mockDoc.close).toHaveBeenCalledTimes(1);

    expect(mockWin.print).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(mockWin.focus).toHaveBeenCalledTimes(1);
    expect(mockWin.print).toHaveBeenCalledTimes(1);
  });

  it('waits for pending images and still triggers print once via 1500ms safety timeout if an image stalls', () => {
    const stalledImage = {
      complete: false,
      addEventListener: vi.fn(),
    };
    const { mockWin, windowOpenSpy } = setupMockDom([stalledImage]);

    const result = printHtmlDocument('<html><body><img src="/slow.png" /></body></html>');
    expect(result).toBe(true);
    expect(windowOpenSpy).not.toHaveBeenCalled();
    expect(stalledImage.addEventListener).toHaveBeenCalledWith('load', expect.any(Function), { once: true });
    expect(stalledImage.addEventListener).toHaveBeenCalledWith('error', expect.any(Function), { once: true });

    vi.advanceTimersByTime(1499);
    expect(mockWin.print).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(mockWin.focus).toHaveBeenCalledTimes(1);
    expect(mockWin.print).toHaveBeenCalledTimes(1);
  });
});
