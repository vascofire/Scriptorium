import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { UiLocale } from '../types/editor';
import { t } from '../utils/i18n';

interface OfflineIndicatorProps {
  uiLocale?: UiLocale;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ uiLocale = 'pt' }) => {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-medium whitespace-nowrap"
      style={{
        borderColor: 'var(--warn-ink)',
        color: 'var(--warn-ink)',
        backgroundColor: 'var(--bg-elevated)',
      }}
      title={t(uiLocale, 'pwa.offlineTitle')}
    >
      <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{t(uiLocale, 'pwa.offline')}</span>
    </span>
  );
};
