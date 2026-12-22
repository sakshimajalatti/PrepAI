/**
 * The route guard: logged-out users are sent to /login (remembering where they
 * were going), logged-in users see the page, and nothing flashes while the
 * session is being restored.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ProtectedRoute from './ProtectedRoute';
import { UserContext } from '../../context/user-context';

const LoginProbe = () => {
    const location = useLocation();
    return <p>login page (from: {location.state?.from})</p>;
};

const renderAt = (contextValue) =>
    render(
        <UserContext.Provider value={{ updateUser: () => {}, clearUser: () => {}, ...contextValue }}>
            <MemoryRouter initialEntries={['/dashboard']}>
                <Routes>
                    <Route path="/login" element={<LoginProbe />} />
                    <Route path="/dashboard" element={<ProtectedRoute><p>secret dashboard</p></ProtectedRoute>} />
                </Routes>
            </MemoryRouter>
        </UserContext.Provider>
    );

describe('ProtectedRoute', () => {
    it('shows a loader while the session is being restored', () => {
        renderAt({ user: null, loading: true });
        expect(screen.getByRole('status')).toHaveTextContent(/restoring your session/i);
        expect(screen.queryByText('secret dashboard')).not.toBeInTheDocument();
    });

    it('redirects logged-out users to /login and remembers the target page', () => {
        renderAt({ user: null, loading: false });
        expect(screen.getByText('login page (from: /dashboard)')).toBeInTheDocument();
    });

    it('renders the page for a logged-in user', () => {
        renderAt({ user: { name: 'Jane' }, loading: false });
        expect(screen.getByText('secret dashboard')).toBeInTheDocument();
    });
});
