/**
 * Dashboard with a fake API: renders the user's lists, switches tabs, shows
 * empty states, and rolls back an optimistic delete when the API fails.
 */
import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import axiosInstance from '../../utils/axiosInstance';
import { UserContext } from '../../context/user-context';
import Dashboard from './Dashboard';

const reply = (config, status, data = {}) => {
    const response = { status, data, headers: {}, config, statusText: String(status) };
    if (status < 400) return Promise.resolve(response);
    return Promise.reject(new AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, null, response));
};

const session = { _id: 's1', role: 'Backend Developer', topicsToFocus: 'Node.js', experience: '2', questionCount: 10, updatedAt: '2026-12-01T00:00:00Z' };

let originalAdapter;
let deleteStatus;

beforeEach(() => {
    originalAdapter = axiosInstance.defaults.adapter;
    deleteStatus = 200;
    axiosInstance.defaults.adapter = (config) => {
        if (config.method === 'delete') return reply(config, deleteStatus);
        if (config.url.includes('my-sessions')) return reply(config, 200, { sessions: [session], pageInfo: { hasMore: false } });
        if (config.url.includes('my-tests')) return reply(config, 200, { tests: [], pageInfo: { hasMore: false } });
        return reply(config, 200, { interviews: [], pageInfo: { hasMore: false } });
    };
});

afterEach(() => {
    axiosInstance.defaults.adapter = originalAdapter;
});

const renderDashboard = () =>
    render(
        <UserContext.Provider value={{ user: { name: 'Jane Doe' }, loading: false, updateUser: () => {}, clearUser: () => {} }}>
            <MemoryRouter initialEntries={['/dashboard']}>
                <Dashboard />
            </MemoryRouter>
        </UserContext.Provider>
    );

describe('Dashboard', () => {
    it('greets the user and lists their sessions', async () => {
        renderDashboard();
        expect(screen.getByRole('heading', { name: /welcome back, jane/i })).toBeInTheDocument();
        expect(await screen.findByText('Backend Developer')).toBeInTheDocument();
        expect(screen.getByText('10 Q&A')).toBeInTheDocument();
        expect(screen.getByText('2 years')).toBeInTheDocument();
    });

    it('shows an empty state with a call to action on an empty tab', async () => {
        renderDashboard();
        await screen.findByText('Backend Developer');
        await userEvent.click(screen.getByRole('tab', { name: /mock tests/i }));
        expect(screen.getByText('No mock tests yet')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /new mock test/i }).length).toBeGreaterThan(0);
    });

    it('puts the card back if the delete request fails (optimistic rollback)', async () => {
        deleteStatus = 500;
        renderDashboard();
        await screen.findByText('Backend Developer');

        await userEvent.click(screen.getByRole('button', { name: /delete session backend developer/i }));
        const dialog = screen.getByRole('alertdialog');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

        await waitFor(() => expect(screen.getByText('Backend Developer')).toBeInTheDocument());
    });
});
