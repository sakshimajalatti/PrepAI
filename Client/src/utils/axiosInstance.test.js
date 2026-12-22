/**
 * The silent-refresh logic is the trickiest client code: if it breaks, users
 * get logged out every 15 minutes, or worse, it loops forever. We swap the
 * HTTP layer for a fake "adapter", so no server is needed.
 */
import axios, { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axiosInstance from './axiosInstance';

// Builds the result of one fake HTTP call.
const reply = (config, status, data = {}) => {
    const response = { status, data, headers: {}, config, statusText: String(status) };
    if (status < 400) return Promise.resolve(response);
    return Promise.reject(new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, null, response));
};

let originalAdapter;
let seenTokens;

beforeEach(() => {
    originalAdapter = axiosInstance.defaults.adapter;
    seenTokens = [];
    localStorage.setItem('token', 'expired-token');
});

afterEach(() => {
    axiosInstance.defaults.adapter = originalAdapter;
});

/** Fake API: 401 for the expired token, 200 for the fresh one. */
const fakeApi = (config) => {
    const token = config.headers.Authorization;
    seenTokens.push(token);
    return token === 'Bearer fresh-token' ? reply(config, 200, { ok: true }) : reply(config, 401, { code: 'TOKEN_EXPIRED' });
};

describe('axiosInstance silent refresh', () => {
    it('attaches the stored access token to requests', async () => {
        localStorage.setItem('token', 'fresh-token');
        axiosInstance.defaults.adapter = fakeApi;
        await axiosInstance.get('/api/v1/sessions/my-sessions');
        expect(seenTokens).toEqual(['Bearer fresh-token']);
    });

    it('on 401: refreshes, stores the new token, retries the request once', async () => {
        axiosInstance.defaults.adapter = fakeApi;
        const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { token: 'fresh-token' } });

        const res = await axiosInstance.get('/api/v1/sessions/my-sessions');

        expect(res.data).toEqual({ ok: true });
        expect(refresh).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem('token')).toBe('fresh-token');
        expect(seenTokens).toEqual(['Bearer expired-token', 'Bearer fresh-token']);
    });

    it('5 requests failing at once share ONE refresh call (rotation would break with 5)', async () => {
        axiosInstance.defaults.adapter = fakeApi;
        let resolveRefresh;
        const refresh = vi
            .spyOn(axios, 'post')
            .mockImplementation(() => new Promise((resolve) => (resolveRefresh = resolve)));

        const requests = Array.from({ length: 5 }, (_, i) => axiosInstance.get(`/api/v1/sessions/${i}`));
        await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
        resolveRefresh({ data: { token: 'fresh-token' } });

        await expect(Promise.all(requests)).resolves.toHaveLength(5);
        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('if refresh fails, clears the token and gives up (no infinite loop)', async () => {
        axiosInstance.defaults.adapter = fakeApi;
        vi.spyOn(axios, 'post').mockRejectedValue(new Error('refresh expired'));

        await expect(axiosInstance.get('/api/v1/sessions/my-sessions')).rejects.toMatchObject({
            response: { status: 401 },
        });
        expect(localStorage.getItem('token')).toBeNull();
        expect(seenTokens).toHaveLength(1); // the request was NOT retried
    });

    it('does not try to refresh when the login itself returns 401 (wrong password)', async () => {
        axiosInstance.defaults.adapter = (config) => reply(config, 401, { code: 'INVALID_CREDENTIALS' });
        const refresh = vi.spyOn(axios, 'post');

        await expect(axiosInstance.post('/api/v1/auth/login', {})).rejects.toBeDefined();
        expect(refresh).not.toHaveBeenCalled();
    });
});
