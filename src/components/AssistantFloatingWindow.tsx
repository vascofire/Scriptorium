import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  GripHorizontal,
  Maximize2,
  Minimize2,
  Minus,
  PanelRight,
  Sparkles,
  X,
} from 'lucide-react';
import { useUiLocale } from '../contexts/UiLocaleContext';

interface WindowLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  isMaximized: boolean;
  isMinimized: boolean;
}

const STORAGE_KEY = 'scriptorium-assistant-window-layout-v1';

const DEFAULT_LAYOUT: WindowLayout = {
  x: 80,
  y: 72,
  width: 900,
  height: 680,
  isMaximized: false,
  isMinimized: false,
};

function loadSavedLayout(): WindowLayout {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_LAYOUT;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<WindowLayout>;
    return {
      x: typeof parsed.x === 'number' ? Math.max(10, parsed.x) : DEFAULT_LAYOUT.x,
      y: typeof parsed.y === 'number' ? Math.max(50, parsed.y) : DEFAULT_LAYOUT.y,
      width: typeof parsed.width === 'number' ? Math.max(480, Math.min(parsed.width, 1400)) : DEFAULT_LAYOUT.width,
      height: typeof parsed.height === 'number' ? Math.max(420, Math.min(parsed.height, 1000)) : DEFAULT_LAYOUT.height,
      isMaximized: Boolean(parsed.isMaximized),
      isMinimized: Boolean(parsed.isMinimized),
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function saveLayout(layout: WindowLayout) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    }
  } catch {
    // Ignore quota errors
  }
}

interface AssistantFloatingWindowProps {
  open: boolean;
  onClose: () => void;
  onDockBack: () => void;
  activeTabLabel?: string;
  children: React.ReactNode;
}

export const AssistantFloatingWindow: React.FC<AssistantFloatingWindowProps> = ({
  open,
  onClose,
  onDockBack,
  activeTabLabel,
  children,
}) => {
  const { pick } = useUiLocale();
  const resolvedTabLabel = activeTabLabel ?? pick('Planeador', 'Planner');
  const [layout, setLayout] = useState<WindowLayout>(() => loadSavedLayout());
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isResizing, setIsResizing] = useState(false);
  const [resizeStart, setResizeStart] = useState<{ x: number; y: number; w: number; h: number }>({
    x: 0,
    y: 0,
    w: 900,
    h: 680,
  });

  const windowRef = useRef<HTMLDivElement>(null);

  // Sync to storage on layout change
  useEffect(() => {
    saveLayout(layout);
  }, [layout]);

  // Handle Dragging
  const startDrag = useCallback(
    (e: React.MouseEvent) => {
      if (layout.isMaximized || layout.isMinimized) return;
      // Do not drag if clicking button inside header
      if ((e.target as HTMLElement).closest('button')) return;

      setIsDragging(true);
      setDragOffset({
        x: e.clientX - layout.x,
        y: e.clientY - layout.y,
      });
      e.preventDefault();
    },
    [layout.isMaximized, layout.isMinimized, layout.x, layout.y]
  );

  // Handle Resizing
  const startResize = useCallback(
    (e: React.MouseEvent) => {
      if (layout.isMaximized || layout.isMinimized) return;
      setIsResizing(true);
      setResizeStart({
        x: e.clientX,
        y: e.clientY,
        w: layout.width,
        h: layout.height,
      });
      e.preventDefault();
      e.stopPropagation();
    },
    [layout.isMaximized, layout.isMinimized, layout.width, layout.height]
  );

  useEffect(() => {
    if (!isDragging && !isResizing) return;

    const onMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const maxX = Math.max(50, window.innerWidth - 120);
        const maxY = Math.max(50, window.innerHeight - 80);
        const nextX = Math.max(10, Math.min(e.clientX - dragOffset.x, maxX));
        const nextY = Math.max(50, Math.min(e.clientY - dragOffset.y, maxY));
        setLayout((prev) => ({ ...prev, x: nextX, y: nextY }));
      } else if (isResizing) {
        const deltaX = e.clientX - resizeStart.x;
        const deltaY = e.clientY - resizeStart.y;
        const minW = 500;
        const maxW = Math.max(minW, window.innerWidth - 40);
        const minH = 420;
        const maxH = Math.max(minH, window.innerHeight - 80);

        const nextW = Math.max(minW, Math.min(resizeStart.w + deltaX, maxW));
        const nextH = Math.max(minH, Math.min(resizeStart.h + deltaY, maxH));
        setLayout((prev) => ({ ...prev, width: nextW, height: nextH }));
      }
    };

    const onMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, isResizing, dragOffset, resizeStart]);

  if (!open) return null;

  // Minimized state: small non-blocking dock in bottom-right corner
  if (layout.isMinimized) {
    return (
      <div
        className="fixed bottom-10 right-6 z-50 flex items-center gap-2 px-3.5 py-2 rounded-lg shadow-xl border cursor-pointer select-none transition-all hover:scale-105"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--accent-ink)',
          boxShadow: '0 8px 30px rgba(0, 0, 0, 0.25)',
        }}
        onClick={() => setLayout((prev) => ({ ...prev, isMinimized: false }))}
        role="button"
        tabIndex={0}
        aria-label={pick('Restaurar janela do Assistente', 'Restore Assistant window')}
        title={pick('Clique para restaurar a janela do Assistente independente', 'Click to restore the standalone Assistant window')}
      >
        <Sparkles className="w-4 h-4 text-[var(--accent-ink)] animate-pulse" />
        <span className="text-xs font-semibold text-[var(--text-ink)]">
          {pick('Assistente', 'Assistant')} ({resolvedTabLabel})
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLayout((prev) => ({ ...prev, isMinimized: false }));
          }}
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface)]"
          title={pick('Restaurar', 'Restore')}
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--danger-ink)] hover:bg-[var(--bg-surface)]"
          title={pick('Fechar', 'Close')}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // Normal or Maximized Window
  const windowStyle: React.CSSProperties = layout.isMaximized
    ? {
        position: 'fixed',
        left: '2.5vw',
        top: '48px',
        width: '95vw',
        height: 'calc(100vh - 80px)',
        zIndex: 45,
      }
    : {
        position: 'fixed',
        left: `${layout.x}px`,
        top: `${layout.y}px`,
        width: `${layout.width}px`,
        height: `${layout.height}px`,
        zIndex: 45,
      };

  return (
    <div
      ref={windowRef}
      style={windowStyle}
      className="flex flex-col rounded-xl overflow-hidden shadow-2xl border transition-shadow pointer-events-auto"
      style-extra="assistant-floating-window"
      role="dialog"
      aria-label={pick('Assistente Independente — Modo Planeador & Redação', 'Standalone Assistant — Planner & Writing Mode')}
    >
      <div
        className="flex flex-col h-full w-full rounded-xl overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderWidth: '1px',
          boxShadow: '0 16px 48px rgba(0, 0, 0, 0.28), 0 2px 10px rgba(0, 0, 0, 0.1)',
        }}
      >
        {/* Draggable Title Header Bar */}
        <header
          onMouseDown={startDrag}
          className={`flex items-center justify-between px-3.5 py-2 select-none border-b shrink-0 ${
            layout.isMaximized ? 'cursor-default' : 'cursor-move'
          }`}
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {/* Left info & Drag indicator */}
          <div className="flex items-center gap-2 min-w-0">
            {!layout.isMaximized && (
              <GripHorizontal className="w-4 h-4 text-[var(--text-subtle)] shrink-0" />
            )}
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
              <h2 className="text-xs font-bold text-[var(--text-ink)] truncate tracking-wide">
                {pick('Assistente Independente — Planeador & Oficina de Redação', 'Standalone Assistant — Planner & Writing Studio')}
              </h2>
              <span
                className="px-1.5 py-0.5 text-[10px] font-medium rounded-full shrink-0 max-sm:hidden"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-ink)',
                }}
              >
                {pick('Janela Própria', 'Pop-out Window')}
              </span>
            </div>
          </div>

          {/* Right window action buttons */}
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <button
              type="button"
              onClick={onDockBack}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
              style={{ borderColor: 'var(--border-hairline)' }}
              title={pick('Fixar o Assistente de volta na barra lateral direita', 'Dock the Assistant back into the right sidebar')}
            >
              <PanelRight className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{pick('Fixar na Lateral', 'Dock to Sidebar')}</span>
            </button>

            <div className="h-3.5 w-px mx-0.5" style={{ backgroundColor: 'var(--border-hairline)' }} />

            <button
              type="button"
              onClick={() => setLayout((prev) => ({ ...prev, isMinimized: true }))}
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
              title={pick('Minimizar janela para o canto inferior', 'Minimize window to bottom corner')}
              aria-label={pick('Minimizar janela', 'Minimize window')}
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setLayout((prev) => ({ ...prev, isMaximized: !prev.isMaximized }))}
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-ink)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
              title={
                layout.isMaximized
                  ? pick('Restaurar tamanho da janela', 'Restore window size')
                  : pick('Maximizar janela (Espaço amplo para planear)', 'Maximize window (wide planning workspace)')
              }
              aria-label={layout.isMaximized ? pick('Restaurar janela', 'Restore window') : pick('Maximizar janela', 'Maximize window')}
            >
              {layout.isMaximized ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--danger-ink)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
              title={pick('Fechar janela do Assistente', 'Close Assistant window')}
              aria-label={pick('Fechar janela', 'Close window')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Window Content: Renders the full spacious assistant */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-surface)]">
          {children}
        </div>

        {/* Resizing Handle on Bottom-Right Corner */}
        {!layout.isMaximized && (
          <div
            onMouseDown={startResize}
            className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize flex items-center justify-center opacity-60 hover:opacity-100 z-10"
            title={pick('Arrastar para redimensionar a janela', 'Drag to resize window')}
            aria-label={pick('Redimensionar janela', 'Resize window')}
          >
            <svg viewBox="0 0 10 10" className="w-2.5 h-2.5 text-[var(--text-subtle)] fill-current">
              <path d="M9 1 L1 9 M9 5 L5 9 M9 9 L9 9" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};
