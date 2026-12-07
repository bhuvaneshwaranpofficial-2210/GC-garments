import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface UseResizableSidebarOptions {
  storageKey: string;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  isCollapsed?: boolean;
  onExpandFromDrag?: () => void;
}

export function clampSidebarWidth(value: number, minWidth: number, maxWidth: number): number {
  if (!Number.isFinite(value)) return minWidth;
  return Math.min(maxWidth, Math.max(minWidth, Math.round(value)));
}

export function readPersistedSidebarWidth(
  storageKey: string,
  defaultWidth: number,
  minWidth: number,
  maxWidth: number
): number {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return clampSidebarWidth(parsed, minWidth, maxWidth);
      }
    }
  } catch {}
  return clampSidebarWidth(defaultWidth, minWidth, maxWidth);
}

export function useResizableSidebar({
  storageKey,
  defaultWidth = 240,
  minWidth = 190,
  maxWidth = 420,
  isCollapsed = false,
  onExpandFromDrag,
}: UseResizableSidebarOptions) {
  const [width, setWidthState] = useState<number>(() =>
    readPersistedSidebarWidth(storageKey, defaultWidth, minWidth, maxWidth)
  );
  const [isResizing, setIsResizing] = useState(false);

  const widthRef = useRef(width);
  widthRef.current = width;
  const isCollapsedRef = useRef(isCollapsed);
  isCollapsedRef.current = isCollapsed;
  const onExpandRef = useRef(onExpandFromDrag);
  onExpandRef.current = onExpandFromDrag;

  const setWidth = useCallback(
    (next: number) => {
      const clamped = clampSidebarWidth(next, minWidth, maxWidth);
      setWidthState(clamped);
      try {
        localStorage.setItem(storageKey, String(clamped));
      } catch {}
    },
    [storageKey, minWidth, maxWidth]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      setIsResizing(true);
      const prevCursor = document.body.style.cursor;
      const prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const onPointerMove = (moveEvt: PointerEvent) => {
        const pointerX = moveEvt.clientX;
        if (isCollapsedRef.current && pointerX >= minWidth - 30) {
          onExpandRef.current?.();
        }
        const clamped = clampSidebarWidth(pointerX, minWidth, maxWidth);
        widthRef.current = clamped;
        setWidthState(clamped);
      };

      const onPointerUp = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        setIsResizing(false);
        try {
          localStorage.setItem(storageKey, String(widthRef.current));
        } catch {}
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    },
    [storageKey, minWidth, maxWidth]
  );

  const handleDoubleClick = useCallback(() => {
    if (isCollapsedRef.current) {
      onExpandRef.current?.();
    }
    setWidth(defaultWidth);
  }, [defaultWidth, setWidth]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  return {
    width,
    setWidth,
    isResizing,
    handlePointerDown,
    handleDoubleClick,
  };
}
