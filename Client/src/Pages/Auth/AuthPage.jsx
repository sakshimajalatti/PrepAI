import React, { useContext } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { UserContext } from '../../context/user-context';
import Logo from '../../components/ui/Logo';
import { PageLoader } from '../../components/ui/Spinner';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import Login from './Login';
import Signup from './Signup';

/**
 * Standalone /login and /signup pages (the landing page also opens the same
 * forms in a modal). Already logged in -> go straight to the dashboard.
 */
const AuthPage = ({ mode }) => {
    const { user, loading } = useContext(UserContext);
    const navigate = useNavigate();
    useDocumentTitle(mode === 'signup' ? 'Create account' : 'Log in');

    if (loading) return <PageLoader />;
    if (user) return <Navigate to="/dashboard" replace />;

    // The forms switch between each other with setCurrentPage('login' | 'signup').
    const switchTo = (page) => navigate(`/${page}`);

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
            <Logo className="mb-8" />
            <div className="card w-full max-w-md">
                {mode === 'signup' ? <Signup setCurrentPage={switchTo} /> : <Login setCurrentPage={switchTo} />}
            </div>
            <p className="mt-8 text-xs text-slate-400">© {new Date().getFullYear()} ProPrep AI</p>
        </div>
    );
};

export default AuthPage;
