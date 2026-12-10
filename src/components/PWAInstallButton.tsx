import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { UiLocale } from '../types/editor';
import { t } from '../utils/i18n';

interface PWAInstallButtonProps {
  uiLocale?: UiLocale;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ uiLocale = 'pt' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  return (
    <div className="relative flex items-center">
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else if (isIOS) {
            setShowIOSHint((v) => !v);
          }
        }}
        title={t(uiLocale, 'pwa.installTitle')}
        className="flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer whitespace-nowrap hover:bg-[var(--bg-elevated)] transition-colors"
        style={{
          borderColor: 'var(--border-hairline)',
          color: 'var(--accent-ink)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{t(uiLocale, 'pwa.install')}</span>
      </button>

      {showIOSHint && (
        <div
          className="fixed sm:absolute right-2 sm:right-0 top-10 z-50 w-64 p-3 rounded-lg border shadow-xl text-[11.5px] space-y-1.5"
          style={{
            backgroundColor: 'var(--bg-paper)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-ink)',
          }}
        >
          <div className="flex items-center justify-between font-semibold">
            <span>{t(uiLocale, 'pwa.iosTitle')}</span>
            <button
              type="button"
              onClick={() => setShowIOSHint(false)}
              className="p-0.5 text-[var(--text-subtle)] hover:text-[var(--text-ink)] cursor-pointer"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[var(--text-muted)] leading-snug flex items-start gap-1.5">
            <Share className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t(uiLocale, 'pwa.iosHint')}</span>
          </p>
        </div>
      )}
    </div>
  );
};
