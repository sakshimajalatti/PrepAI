import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { useTranslation } from "../../i18n/useTranslation";

/**
 * Yes/no dialog. tone="danger" (default) for destructive actions like delete,
 * tone="primary" for normal confirmations (e.g. "submit with unanswered questions?").
 */
const ConfirmationModal = ({
    isOpen,
    message,
    onConfirm,
    onCancel,
    title,
    confirmLabel,
    tone = "danger",
}) => {
    const { t } = useTranslation();
    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => e.key === "Escape" && onCancel?.();
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [isOpen, onCancel]);

    const danger = tone === "danger";
    const Icon = danger ? AlertTriangle : HelpCircle;

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
                    onClick={onCancel}
                >
                    <motion.div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="confirm-title"
                        initial={{ scale: 0.96, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.96, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex gap-4">
                            <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                                    danger ? "bg-rose-100 text-rose-600" : "bg-brand-100 text-brand-600"
                                }`}
                            >
                                <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                                <h3 id="confirm-title" className="text-base font-semibold text-slate-900">{title || t('common.errorBoundaryTitle')}</h3>
                                <p className="mt-1 text-sm text-slate-500">{message}</p>
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={onCancel} className="btn-secondary">
                                {t('common.cancel')}
                            </button>
                            <button type="button" onClick={onConfirm} className={danger ? "btn-danger" : "btn-primary"} autoFocus>
                                {confirmLabel || t('common.delete')}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default ConfirmationModal;
