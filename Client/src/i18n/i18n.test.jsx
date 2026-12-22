import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from './LanguageContext';
import { SUPPORTED_LANGUAGES, WEBSITE_LANGUAGE_STORAGE_KEY } from './languages';
import { TRANSLATIONS, translate } from './translator';
import { useTranslation } from './useTranslation';
import WebsiteLanguageSelector from '../components/ui/WebsiteLanguageSelector';

const flattenKeys = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return flattenKeys(v, key);
    }
    return [key];
  });

const TestProbe = () => {
  const { language, t } = useTranslation();
  return (
    <div>
      <span data-testid="lang-code">{language}</span>
      <span data-testid="nav-dashboard">{t('nav.dashboard')}</span>
      <span data-testid="welcome-name">{t('dashboard.welcomeName', { name: 'Asha' })}</span>
      <WebsiteLanguageSelector variant="navbar" showToast={false} />
    </div>
  );
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'en';
});

describe('i18n translation system', () => {
  it('supports all 6 required languages with native script names', () => {
    const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(['en', 'hi', 'kn', 'mr', 'ta', 'te']);
    expect(SUPPORTED_LANGUAGES.map((l) => l.nativeName)).toEqual([
      'English',
      'हिन्दी',
      'ಕನ್ನಡ',
      'मराठी',
      'தமிழ்',
      'తెలుగు',
    ]);
  });

  it('has complete key parity across all 6 locales', () => {
    const englishKeys = flattenKeys(TRANSLATIONS.en).sort();
    for (const code of ['hi', 'kn', 'mr', 'ta', 'te']) {
      const localeKeys = flattenKeys(TRANSLATIONS[code]).sort();
      const missing = englishKeys.filter((k) => !localeKeys.includes(k));
      expect(missing, `Missing keys in ${code}`).toEqual([]);
    }
  });

  it('interpolates variables and falls back to English for missing keys', () => {
    expect(translate('hi', 'dashboard.welcomeName', { name: 'रोहित' })).toContain('रोहित');
    expect(translate('kn', 'non.existent.key')).toBe('non.existent.key');
  });

  it('defaults to English, switches immediately, persists in localStorage, and leaves interview language keys untouched', async () => {
    localStorage.setItem('prepai_interview_language', 'kn');

    const { unmount } = render(
      <LanguageProvider>
        <TestProbe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang-code')).toHaveTextContent('en');
    expect(screen.getByTestId('nav-dashboard')).toHaveTextContent('Dashboard');

    await userEvent.click(screen.getByRole('button', { name: /select website language/i }));
    await userEvent.click(screen.getByRole('option', { name: /हिन्दी/i }));

    expect(screen.getByTestId('lang-code')).toHaveTextContent('hi');
    expect(screen.getByTestId('nav-dashboard')).toHaveTextContent('डैशबोर्ड');
    expect(document.documentElement.lang).toBe('hi');
    expect(localStorage.getItem(WEBSITE_LANGUAGE_STORAGE_KEY)).toBe('hi');
    // Interview language key must remain completely untouched
    expect(localStorage.getItem('prepai_interview_language')).toBe('kn');

    // Simulate reload: re-mount provider and confirm saved language is restored
    unmount();
    render(
      <LanguageProvider>
        <TestProbe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('lang-code')).toHaveTextContent('hi');
    expect(screen.getByTestId('nav-dashboard')).toHaveTextContent('डैशबोर्ड');
  });
});
