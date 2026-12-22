import en from './locales/en';
import hi from './locales/hi';
import kn from './locales/kn';
import mr from './locales/mr';
import ta from './locales/ta';
import te from './locales/te';

export const TRANSLATIONS = {
  en,
  hi,
  kn,
  mr,
  ta,
  te,
};

const getByPath = (obj, path) => {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
};

export const interpolate = (template, vars = {}) => {
  if (typeof template !== 'string') return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''
  );
};

export const translate = (language, key, vars) => {
  const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
  const value = getByPath(dict, key);
  if (value !== undefined) return interpolate(value, vars);

  // Fallback to English if missing in selected language
  const fallback = getByPath(TRANSLATIONS.en, key);
  if (fallback !== undefined) return interpolate(fallback, vars);

  return key;
};
