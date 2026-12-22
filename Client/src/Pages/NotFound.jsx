import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/ui/Logo';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useTranslation } from '../i18n/useTranslation';

const NotFound = () => {
    const { t } = useTranslation();
    useDocumentTitle(t('common.notFoundTitle'));

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
            <Logo className="mb-10" />
            <p className="text-sm font-semibold text-brand-600">404</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{t('common.notFoundTitle')}</h1>
            <p className="mt-3 max-w-md text-slate-500">
                {t('common.notFoundMessage')}
            </p>
            <div className="mt-8 flex gap-3">
                <Link to="/" className="btn-secondary">{t('common.home')}</Link>
                <Link to="/dashboard" className="btn-primary">{t('common.goToDashboard')}</Link>
            </div>
        </div>
    );
};

export default NotFound;
