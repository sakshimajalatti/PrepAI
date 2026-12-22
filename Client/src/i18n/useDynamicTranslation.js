import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from './useTranslation';
import {
  getCachedTranslation,
  shouldTranslateText,
  translateTextsBatch,
} from './dynamicTranslationService';

/**
 * Translates dynamic / AI-generated strings into the active website language.
 * - Zero network requests when website language is English ('en').
 * - Cached strings return synchronously (no flash).
 * - Uncached strings are batched into a single cached backend Groq request.
 * - Never mutates original stored data.
 */
export const useDynamicTranslation = (texts = []) => {
  const { language, currentLanguage } = useTranslation();
  const [translationVersion, setTranslationVersion] = useState(0);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState('');
  const [retryTick, setRetryTick] = useState(0);
  const activeSignatureRef = useRef('');

  // Stable key representing the exact set of translatable strings
  const uniqueTexts = useMemo(() => {
    const seen = new Set();
    const out = [];
    (Array.isArray(texts) ? texts : []).forEach((item) => {
      if (typeof item !== 'string' || !shouldTranslateText(item)) return;
      if (seen.has(item)) return;
      seen.add(item);
      out.push(item);
    });
    return out;
  }, [texts]);

  const signature = useMemo(
    () => `${language}::${retryTick}::${uniqueTexts.join('\u0001')}`,
    [language, retryTick, uniqueTexts]
  );

  useEffect(() => {
    if (language === 'en' || uniqueTexts.length === 0) {
      setIsTranslating(false);
      setTranslationError('');
      return undefined;
    }

    const uncached = uniqueTexts.filter((txt) => getCachedTranslation(language, txt) === null);
    if (uncached.length === 0) {
      setIsTranslating(false);
      setTranslationError('');
      return undefined;
    }

    let cancelled = false;
    activeSignatureRef.current = signature;
    setIsTranslating(true);
    setTranslationError('');

    translateTextsBatch(language, uncached)
      .then(() => {
        if (!cancelled && activeSignatureRef.current === signature) {
          setTranslationVersion((v) => v + 1);
          setTranslationError('');
        }
      })
      .catch((err) => {
        if (!cancelled && activeSignatureRef.current === signature) {
          setTranslationError(
            err?.response?.data?.message ||
              err?.message ||
              'Failed to translate dynamic content.'
          );
        }
      })
      .finally(() => {
        if (!cancelled && activeSignatureRef.current === signature) {
          setIsTranslating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [language, signature, uniqueTexts]);

  // Helper to read the translated version (or original while loading / on fallback).
  const tr = useCallback(
    (original) => {
      if (typeof original !== 'string' || !original.trim() || language === 'en') return original;
      const cached = getCachedTranslation(language, original);
      return cached !== null ? cached : original;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, translationVersion]
  );

  const retry = useCallback(() => {
    setRetryTick((n) => n + 1);
  }, []);

  return {
    tr,
    language,
    targetLanguageName: currentLanguage.nativeName,
    isTranslating: language !== 'en' && isTranslating,
    translationError: language !== 'en' ? translationError : '',
    retry,
  };
};
