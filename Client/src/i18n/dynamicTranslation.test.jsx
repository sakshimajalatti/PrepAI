import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import axiosInstance from '../utils/axiosInstance';
import { LanguageProvider } from './LanguageContext';
import { WEBSITE_LANGUAGE_STORAGE_KEY } from './languages';
import { clearTranslationCache, shouldTranslateText } from './dynamicTranslationService';
import { useDynamicTranslation } from './useDynamicTranslation';
import TranslationStatusBanner from '../components/ui/TranslationStatusBanner';

const reply = (config, status, data = {}) => {
  const response = { status, data, headers: {}, config, statusText: String(status) };
  if (status < 400) return Promise.resolve(response);
  return Promise.reject(new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, null, response));
};

const TEXTS = ['Strong communication skills.', 'Improve system design depth.'];

const Probe = () => {
  const { tr, isTranslating, translationError, retry } = useDynamicTranslation(TEXTS);
  return (
    <div>
      <TranslationStatusBanner isTranslating={isTranslating} error={translationError} onRetry={retry} />
      <p data-testid="s1">{tr(TEXTS[0])}</p>
      <p data-testid="s2">{tr(TEXTS[1])}</p>
    </div>
  );
};

let originalAdapter;
let apiCalls;
let shouldFail;

beforeEach(() => {
  localStorage.clear();
  clearTranslationCache();
  apiCalls = 0;
  shouldFail = false;
  originalAdapter = axiosInstance.defaults.adapter;
  axiosInstance.defaults.adapter = (config) => {
    if (config.url?.includes('/ai/translate-batch')) {
      apiCalls += 1;
      if (shouldFail) {
        return reply(config, 502, { message: 'AI translation temporarily unavailable' });
      }
      const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
      const translations = body.texts.map((txt) => `[${body.targetLanguage}] ${txt}`);
      return reply(config, 200, { targetLanguage: body.targetLanguage, translations });
    }
    return reply(config, 200, {});
  };
});

afterEach(() => {
  axiosInstance.defaults.adapter = originalAdapter;
});

describe('useDynamicTranslation', () => {
  it('skips pure numbers, punctuation, and URLs', () => {
    expect(shouldTranslateText('7.5/10')).toBe(false);
    expect(shouldTranslateText('100%')).toBe(false);
    expect(shouldTranslateText('https://example.com')).toBe(false);
    expect(shouldTranslateText('Strong Node.js fundamentals.')).toBe(true);
  });

  it('makes zero API calls when website language is English', async () => {
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('s1')).toHaveTextContent(TEXTS[0]);
    expect(screen.getByTestId('s2')).toHaveTextContent(TEXTS[1]);
    expect(apiCalls).toBe(0);
  });

  it('batches translations in Hindi, caches in localStorage, and avoids repeat API calls', async () => {
    localStorage.setItem(WEBSITE_LANGUAGE_STORAGE_KEY, 'hi');

    const { unmount } = render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('s1')).toHaveTextContent(`[hi] ${TEXTS[0]}`);
      expect(screen.getByTestId('s2')).toHaveTextContent(`[hi] ${TEXTS[1]}`);
    });
    expect(apiCalls).toBe(1);

    // Re-mounting should serve instantly from localStorage cache with zero new API calls
    unmount();
    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );

    expect(screen.getByTestId('s1')).toHaveTextContent(`[hi] ${TEXTS[0]}`);
    expect(screen.getByTestId('s2')).toHaveTextContent(`[hi] ${TEXTS[1]}`);
    expect(apiCalls).toBe(1);
  });

  it('shows localized error banner and supports retrying when translation fails', async () => {
    localStorage.setItem(WEBSITE_LANGUAGE_STORAGE_KEY, 'hi');
    shouldFail = true;

    render(
      <LanguageProvider>
        <Probe />
      </LanguageProvider>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/अनुवाद नहीं हो सका/);
    expect(screen.getByTestId('s1')).toHaveTextContent(TEXTS[0]);

    shouldFail = false;
    await userEvent.click(screen.getByRole('button', { name: /पुनः प्रयास करें/ }));

    await waitFor(() => {
      expect(screen.getByTestId('s1')).toHaveTextContent(`[hi] ${TEXTS[0]}`);
    });
    expect(apiCalls).toBe(2);
  });
});
