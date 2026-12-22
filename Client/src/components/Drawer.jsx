import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';

/**
 * Side panel below the navbar (top-16 = the navbar's h-16).
 * When closed it is also `invisible`, so keyboard users can't tab into
 * off-screen content. Escape closes it.
 */
const Drawer = ({ isOpen, onClose, title, children }) => {
    const { t } = useTranslation();
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => e.key === 'Escape' && onClose?.();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    return (
        <aside
            role="dialog"
            aria-labelledby="drawer-title"
            aria-hidden={!isOpen}
            className={`fixed right-0 top-16 z-30 h-[calc(100dvh-4rem)] w-full overflow-y-auto border-l border-slate-200 bg-white shadow-2xl transition-transform duration-300 md:w-[42vw] lg:w-[36vw] ${
                isOpen ? 'visible translate-x-0' : 'invisible translate-x-full'
            }`}
        >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur">
                <h2 id="drawer-title" className="pr-4 text-base font-semibold text-slate-900">
                    {title}
                </h2>
                <button type="button" onClick={onClose} className="btn-ghost p-1.5" aria-label={t('common.closePanel')}>
                    <X className="h-5 w-5" />
                </button>
            </div>
            <div className="px-6 py-5">{children}</div>
        </aside>
    );
};

export default Drawer;
