import React from 'react';

/** Friendly placeholder for empty lists, with an optional call to action. */
const EmptyState = ({ icon: Icon, title, description, action }) => (
    <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
        {Icon && (
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
        )}
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
        {action && <div className="mt-5">{action}</div>}
    </div>
);

export default EmptyState;
