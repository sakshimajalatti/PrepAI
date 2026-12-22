import React from 'react';
import { useTranslation } from '../../i18n/useTranslation';

/** Small loading spinner; inherits the text colour. */
const Spinner = ({ className = 'h-4 w-4' }) => (
    <svg className={`animate-spin ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
);

/** Full-area loader for pages and lazy-loaded routes. */
export const PageLoader = ({ label }) => {
    const { t } = useTranslation();
    return (
        <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-500">
            <Spinner className="h-6 w-6 text-brand-600" />
            <span className="text-sm">{label || t('common.loading')}</span>
        </div>
    );
};

export default Spinner;
