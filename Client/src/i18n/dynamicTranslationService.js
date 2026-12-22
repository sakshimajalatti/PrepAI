import axiosInstance from '../utils/axiosInstance';
import { API_PATHS } from '../utils/apiPath';

const CACHE_PREFIX = 'prepai_tr_cache_v1:';
const MAX_LOCAL_ENTRIES_PER_LANG = 500;
const MAX_BATCH_SIZE = 30;
const MAX_TEXT_LENGTH = 3900;

// Fast non-cryptographic hash for localStorage cache keys (server uses SHA-256).
const hashText = (str) => {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(36)}-${(h1 >>> 0).toString(36)}-${str.length}`;
};

// Per-language in-memory cache mirrors localStorage for fast synchronous reads.
const memoryCaches = new Map();
const inflightRequests = new Map(); // `${lang}:${hash}` -> Promise<string>

const getLangCache = (lang) => {
  if (memoryCaches.has(lang)) return memoryCaches.get(lang);
  const map = new Map();
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${lang}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.entries(parsed).forEach(([k, v]) => {
          if (typeof v === 'string') map.set(k, v);
        });
      }
    }
  } catch {
    // Ignore storage read/parse errors
  }
  memoryCaches.set(lang, map);
  return map;
};

const persistLangCache = (lang, map) => {
  try {
    while (map.size > MAX_LOCAL_ENTRIES_PER_LANG) {
      const oldestKey = map.keys().next().value;
      if (oldestKey === undefined) break;
      map.delete(oldestKey);
    }
    const obj = Object.fromEntries(map.entries());
    localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(obj));
  } catch {
    // Ignore quota errors (in-memory cache still works)
  }
};

export const shouldTranslateText = (text) => {
  if (typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.length < 2) return false;
  // Skip strings that are purely numbers, punctuation, or URLs.
  if (/^[\d\s.,:%/+\-–—·•()[\]{}]+$/.test(trimmed)) return false;
  if (/^https?:\/\/\S+$/i.test(trimmed)) return false;
  return true;
};

export const getCachedTranslation = (lang, text) => {
  if (!lang || lang === 'en' || !shouldTranslateText(text)) return text;
  const cache = getLangCache(lang);
  const key = hashText(text);
  return cache.has(key) ? cache.get(key) : null;
};

export const setCachedTranslation = (lang, text, translated) => {
  if (!lang || lang === 'en' || !shouldTranslateText(text) || typeof translated !== 'string') return;
  const cache = getLangCache(lang);
  const key = hashText(text);
  cache.delete(key);
  cache.set(key, translated);
  persistLangCache(lang, cache);
};

export const clearTranslationCache = (lang) => {
  if (lang) {
    memoryCaches.delete(lang);
    try {
      localStorage.removeItem(`${CACHE_PREFIX}${lang}`);
    } catch {
      // ignore
    }
    return;
  }
  memoryCaches.clear();
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
};

const fetchChunk = async (lang, chunk) => {
  const safeChunk = chunk.map((t) => (t.length > MAX_TEXT_LENGTH ? t.slice(0, MAX_TEXT_LENGTH) : t));
  const res = await axiosInstance.post(API_PATHS.AI.TRANSLATE_BATCH, {
    targetLanguage: lang,
    texts: safeChunk,
  });
  const translations = res.data?.translations;
  if (!Array.isArray(translations) || translations.length !== safeChunk.length) {
    throw new Error('Invalid translation response received.');
  }
  return translations;
};

/**
 * Translates an array of texts into `lang`, serving cached entries instantly,
 * deduplicating in-flight requests, and batching only misses to Groq.
 * Returns a Map<originalText, translatedText>.
 */
export const translateTextsBatch = async (lang, rawTexts = []) => {
  const resultMap = new Map();
  if (!lang || lang === 'en') {
    rawTexts.forEach((t) => {
      if (typeof t === 'string') resultMap.set(t, t);
    });
    return resultMap;
  }

  const uniqueTexts = Array.from(new Set(rawTexts.filter(shouldTranslateText)));
  const pendingPromises = [];
  const toFetch = [];

  uniqueTexts.forEach((text) => {
    const cached = getCachedTranslation(lang, text);
    if (cached !== null) {
      resultMap.set(text, cached);
      return;
    }

    const inflightKey = `${lang}:${hashText(text)}`;
    if (inflightRequests.has(inflightKey)) {
      pendingPromises.push(
        inflightRequests.get(inflightKey).then((val) => {
          resultMap.set(text, val);
        })
      );
      return;
    }

    toFetch.push(text);
  });

  if (toFetch.length > 0) {
    for (let i = 0; i < toFetch.length; i += MAX_BATCH_SIZE) {
      const chunk = toFetch.slice(i, i + MAX_BATCH_SIZE);
      const batchPromise = fetchChunk(lang, chunk)
        .then((translations) => {
          chunk.forEach((orig, idx) => {
            const val = typeof translations[idx] === 'string' && translations[idx].trim() ? translations[idx] : orig;
            setCachedTranslation(lang, orig, val);
            resultMap.set(orig, val);
          });
          return translations;
        });

      chunk.forEach((orig, idx) => {
        const inflightKey = `${lang}:${hashText(orig)}`;
        const itemPromise = batchPromise
          .then((translations) =>
            typeof translations[idx] === 'string' && translations[idx].trim() ? translations[idx] : orig
          )
          .finally(() => {
            inflightRequests.delete(inflightKey);
          });
        inflightRequests.set(inflightKey, itemPromise);
        pendingPromises.push(
          itemPromise.then((val) => {
            resultMap.set(orig, val);
          })
        );
      });
    }
  }

  if (pendingPromises.length > 0) {
    await Promise.all(pendingPromises);
  }

  return resultMap;
};
