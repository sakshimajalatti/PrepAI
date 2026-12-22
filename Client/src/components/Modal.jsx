import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from '../i18n/useTranslation';

/**
 * Accessible modal dialog:
 *  - closes on overlay click, the X button and the Escape key
 *  - locks page scrolling while open
 *  - role="dialog" + aria-modal so screen readers treat it as a dialog
 */
const Modal = ({ children, isOpen, onClose, title, hideHeader, size = 'md' }) => {
    const { t } = useTranslation();
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => e.key === 'Escape' && onClose?.();
        document.addEventListener('keydown', onKey);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const widths = { md: 'max-w-md', lg: 'max-w-xl', xl: 'max-w-4xl' };

    return (
        <div
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={title}
                className={`animate-scale-up relative flex max-h-[90vh] w-full ${widths[size] || widths.md} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl`}
                onClick={(e) => e.stopPropagation()}
            >
                {!hideHeader && (
                    <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                        <button type="button" className="btn-ghost p-1.5" onClick={onClose} aria-label={t('common.closeDialog')}>
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                )}

                {hideHeader && (
                    <button
                        type="button"
                        className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                        onClick={onClose}
                        aria-label={t('common.closeDialog')}
                    >
                        <X className="h-4 w-4" />
                    </button>
                )}

                <div className="flex-1 overflow-y-auto">{children}</div>
            </div>
        </div>
    );
};

export default Modal;
