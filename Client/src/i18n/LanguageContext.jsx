import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LanguageContext } from './language-context';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  WEBSITE_LANGUAGE_STORAGE_KEY,
  getLanguageMeta,
  isSupportedLanguage,
} from './languages';
import { translate } from './translator';

const readStoredLanguage = () => {
  try {
    const saved = localStorage.getItem(WEBSITE_LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(readStoredLanguage);

  const setLanguage = useCallback((nextCode) => {
    const safeCode = isSupportedLanguage(nextCode) ? nextCode : DEFAULT_LANGUAGE;
    setLanguageState(safeCode);
    try {
      localStorage.setItem(WEBSITE_LANGUAGE_STORAGE_KEY, safeCode);
    } catch {
      // Ignore storage errors (private mode / quota exceeded)
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const t = useCallback((key, vars) => translate(language, key, vars), [language]);

  const currentLanguage = useMemo(() => getLanguageMeta(language), [language]);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      languages: SUPPORTED_LANGUAGES,
      currentLanguage,
    }),
    [language, setLanguage, t, currentLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};
