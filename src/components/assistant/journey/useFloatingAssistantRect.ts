import { useEffect, useRef, useState } from 'react';
import type React from 'react';

const FLOAT_WIN_STORAGE_KEY = 'scriptorium-assistant-float-v1';

export interface FloatingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function getDefaultFloatingRect(): FloatingRect {
  if (typeof window === 'undefined') {
    return { x: 260, y: 84, width: 760, height: 560 };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(440, Math.min(820, Math.round(vw * 0.56)));
  const height = Math.max(380, Math.min(680, Math.round(vh - 140)));
  const x = Math.max(16, vw - width - 24);
  const y = Math.max(56, Math.round((vh - height) / 2));
  return { x, y, width, height };
}

function clampFloatingRect(rect: FloatingRect): FloatingRect {
  if (typeof window === 'undefined') return rect;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.max(380, Math.min(vw - 24, rect.width));
  const height = Math.max(320, Math.min(vh - 64, rect.height));
  const x = Math.max(12, Math.min(vw - width - 12, rect.x));
  const y = Math.max(44, Math.min(vh - 56, rect.y));
  return { x, y, width, height };
}

export function useFloatingAssistantRect(expanded: boolean) {
  const [floatRect, setFloatRect] = useState<FloatingRect>(() => {
    try {
      const raw = localStorage.getItem(FLOAT_WIN_STORAGE_KEY);
      if (raw) return clampFloatingRect(JSON.parse(raw) as FloatingRect);
    } catch {
      // ignore storage errors
    }
    return getDefaultFloatingRect();
  });

  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (!expanded) return;
    try {
      localStorage.setItem(FLOAT_WIN_STORAGE_KEY, JSON.stringify(floatRect));
    } catch {
      // ignore storage errors
    }
  }, [expanded, floatRect]);

  const handleStartHeaderDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!expanded) return;
    e.preventDefault();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: floatRect.x,
      origY: floatRect.y,
    };
    const onMove = (ev: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      setFloatRect((prev) =>
        clampFloatingRect({
          ...prev,
          x: ds.origX + (ev.clientX - ds.startX),
          y: ds.origY + (ev.clientY - ds.startY),
        })
      );
    };
    const onUp = () => {
      dragStateRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return { floatRect, handleStartHeaderDrag };
}
