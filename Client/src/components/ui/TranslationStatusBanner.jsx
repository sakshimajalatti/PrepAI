import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import Spinner from './Spinner';

/**
 * Compact inline banner shown while dynamic AI content is translating
 * into the selected website language, or when translation fails.
 */
const TranslationStatusBanner = ({ isTranslating, error, onRetry, className = '' }) => {
  const { t, currentLanguage, language } = useTranslation();

  if (language === 'en' || (!isTranslating && !error)) return null;

  if (isTranslating) {
    return (
      <div
        role="status"
        className={`flex items-center gap-2 rounded-xl border border-[#DCD8EB] bg-[#F5F2FA] px-3.5 py-2 text-xs font-medium text-[#62577F] ${className}`}
      >
        <Spinner className="h-3.5 w-3.5 shrink-0 text-[#82779F]" />
        <span>{t('language.translatingContent', { name: currentLanguage.nativeName })}</span>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 ${className}`}
    >
      <div className="flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {t('language.translationFailed', { name: currentLanguage.nativeName })}
          {error ? ` (${error})` : ''}
        </span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          {t('common.retry')}
        </button>
      )}
    </div>
  );
};

export default TranslationStatusBanner;
