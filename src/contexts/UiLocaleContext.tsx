import React, { createContext, useContext, useMemo } from 'react';
import type { UiLocale } from '../types/editor';
import { pickLocale, t as translateKey, type UiStringKey } from '../utils/i18n';

interface UiLocaleContextValue {
  uiLocale: UiLocale;
  isEn: boolean;
  pick: <T>(pt: T, en: T) => T;
  t: (key: UiStringKey) => string;
}

const UiLocaleContext = createContext<UiLocaleContextValue>({
  uiLocale: 'pt',
  isEn: false,
  pick: (pt) => pt,
  t: (key) => translateKey('pt', key),
});

export const UiLocaleProvider: React.FC<{
  uiLocale: UiLocale;
  children: React.ReactNode;
}> = ({ uiLocale, children }) => {
  const value = useMemo<UiLocaleContextValue>(
    () => ({
      uiLocale,
      isEn: uiLocale === 'en',
      pick: <T,>(pt: T, en: T) => pickLocale(uiLocale, pt, en),
      t: (key: UiStringKey) => translateKey(uiLocale, key),
    }),
    [uiLocale]
  );

  return <UiLocaleContext.Provider value={value}>{children}</UiLocaleContext.Provider>;
};

export function useUiLocale(): UiLocaleContextValue {
  return useContext(UiLocaleContext);
}
