import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from '../../i18n/useTranslation';

/**
 * Clean dropdown for switching the WEBSITE interface language only.
 * Kept completely independent from any AI interview language setting.
 *
 * Variants:
 * - "navbar": compact pill button with globe icon + native script name
 * - "settings": full-width control with label & independence notice
 */
const WebsiteLanguageSelector = ({ variant = 'navbar', showToast = true }) => {
  const { language, setLanguage, languages, currentLanguage, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSelect = (lang) => {
    if (lang.code !== language) {
      setLanguage(lang.code);
      if (showToast) {
        toast.success(t('language.updatedToast', { name: lang.nativeName }));
      }
    }
    setOpen(false);
  };

  if (variant === 'settings') {
    return (
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label
              htmlFor="settings-website-language"
              className="text-sm font-semibold text-[#454451]"
            >
              {t('language.websiteLanguage')}
            </label>
            <p className="mt-0.5 text-xs leading-5 text-[#777482]">
              {t('language.description')}
            </p>
          </div>

          <div className="relative shrink-0" ref={containerRef}>
            <select
              id="settings-website-language"
              value={language}
              onChange={(e) => {
                const picked = languages.find((l) => l.code === e.target.value);
                if (picked) handleSelect(picked);
              }}
              aria-label={t('language.selectLanguage')}
              className="w-full min-w-[190px] cursor-pointer rounded-xl border border-[#DCD5EA] bg-[#FAF9FC] px-4 py-2.5 text-sm font-medium text-[#454451] outline-none transition focus:border-[#82779F] focus:ring-2 focus:ring-[#EAE5F4] sm:w-auto"
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName}
                  {lang.code !== 'en' ? ` (${lang.name})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="rounded-xl border border-[#E5E0EF] bg-[#F8F6FC] px-3.5 py-2.5 text-xs leading-5 text-[#62577F]">
          {t('language.independentNote')}
        </p>
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('language.selectLanguage')}
        title={t('language.websiteLanguage')}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#E5E0EF] bg-white/90 px-2.5 py-1.5 text-xs font-medium text-[#454451] shadow-xs transition hover:border-[#C9BEDF] hover:bg-[#F1EDF7] sm:px-3 sm:text-sm"
      >
        <Globe className="h-4 w-4 shrink-0 text-[#82779F]" aria-hidden="true" />
        <span className="max-w-[5.5rem] truncate sm:max-w-none">{currentLanguage.nativeName}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#777482] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('language.websiteLanguage')}
          className="animate-scale-up absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-2xl border border-[#E5E0EF] bg-white p-1.5 shadow-xl"
        >
          <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#82779F]">
            {t('language.websiteLanguage')}
          </p>
          {languages.map((lang) => {
            const active = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleSelect(lang)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                  active
                    ? 'bg-[#EAE5F4] font-semibold text-[#454451]'
                    : 'text-[#625F6B] hover:bg-[#F8F6FC] hover:text-[#454451]'
                }`}
              >
                <span className="flex flex-col">
                  <span>{lang.nativeName}</span>
                  {lang.code !== 'en' && (
                    <span className="text-[11px] font-normal text-[#898594]">{lang.name}</span>
                  )}
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-[#62577F]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WebsiteLanguageSelector;
