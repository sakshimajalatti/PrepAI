import React from 'react';
import { Link } from 'react-router-dom';

/** Brand mark + wordmark. Same SVG as public/favicon.svg. */
const Logo = ({ to = '/', className = '' }) => (
    <Link to={to} className={`flex items-center gap-2.5 ${className}`} aria-label="ProPrep AI home">
        <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="#4f46e5" />
            <path d="M10 22V10h6.5a4 4 0 0 1 0 8H10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="22.5" cy="21.5" r="2" fill="#a5b4fc" />
        </svg>
        <span className="text-lg font-bold tracking-tight text-slate-900">
            ProPrep <span className="text-brand-600">AI</span>
        </span>
    </Link>
);

export default Logo;
