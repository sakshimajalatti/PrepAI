import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';

/** "← Back to dashboard" link shown at the top of detail pages. */
const BackLink = ({ to = '/dashboard', label }) => {
    const { t } = useTranslation();
    return (
        <Link
            to={to}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
        >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {label || t('common.backToDashboard')}
        </Link>
    );
};

export default BackLink;
