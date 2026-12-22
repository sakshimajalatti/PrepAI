import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/ui/Logo';
import useDocumentTitle from '../hooks/useDocumentTitle';

const NotFound = () => {
    useDocumentTitle('Page not found');

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
            <Logo className="mb-10" />
            <p className="text-sm font-semibold text-brand-600">404</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
            <p className="mt-3 max-w-md text-slate-500">
                The page you are looking for doesn't exist or has been moved.
            </p>
            <div className="mt-8 flex gap-3">
                <Link to="/" className="btn-secondary">Home</Link>
                <Link to="/dashboard" className="btn-primary">Go to dashboard</Link>
            </div>
        </div>
    );
};

export default NotFound;
