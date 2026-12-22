import { useContext } from 'react';
import { LanguageContext } from './language-context';
import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
} from './languages';
import { translate } from './translator';

const FALLBACK_CTX = {
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  t: (key, vars) => translate(DEFAULT_LANGUAGE, key, vars),
  languages: SUPPORTED_LANGUAGES,
  currentLanguage: getLanguageMeta(DEFAULT_LANGUAGE),
};

export const formatYears = (t, experience) => {
  const n = Number(experience);
  if (experience === '' || experience === null || experience === undefined || Number.isNaN(n)) {
    return t('common.experienceNotSet');
  }
  return n === 1 ? t('common.yearSingular', { count: n }) : t('common.yearPlural', { count: n });
};

export const useTranslation = () => {
  const ctx = useContext(LanguageContext);
  return ctx || FALLBACK_CTX;
};
