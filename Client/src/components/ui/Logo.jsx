
import React from 'react';
import { Link } from 'react-router-dom';

const Logo = ({ to = '/', className = '' }) => (
    <Link
        to={to}
        className={`flex items-center gap-2.5 ${className}`}
        aria-label="PrepAI home"
    >
        <img
            src="/prepai-logo.webp"
            alt="PrepAI"
            className="h-8 w-auto object-contain"
        />

        <span className="text-lg font-bold tracking-tight text-slate-900">
            PrepAI
        </span>
    </Link>
);

export default Logo;
