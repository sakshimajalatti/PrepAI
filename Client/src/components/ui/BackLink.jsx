import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

/** "← Back to dashboard" link shown at the top of detail pages. */
const BackLink = ({ to = '/dashboard', label = 'Back to dashboard' }) => (
    <Link
        to={to}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
    >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {label}
    </Link>
);

export default BackLink;
