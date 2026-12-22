import React from 'react';
import { ArrowRight, Trash2 } from 'lucide-react';
import { getInitials } from '../../utils/helper';
import { useTranslation } from '../../i18n/useTranslation';

/**
 * One card design for every list on the dashboard (sessions, mock tests,
 * mock interviews), so they look and behave the same.
 *
 * The whole card opens the item (mouse, Enter or Space). The delete button
 * stops the click from also opening the card.
 */
const ItemCard = ({ colors, title, subtitle, badges = [], description, lastUpdated, onSelect, onDelete, deleteLabel }) => {
    const { t } = useTranslation();
    const onKeyDown = (e) => {
        if (e.target !== e.currentTarget) return; // keys pressed on the delete button
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
        }
    };

    return (
        <div
            role="button"
            tabIndex={0}
            onClick={onSelect}
            onKeyDown={onKeyDown}
            aria-label={t('dashboard.openItemAria', { title })}
            className="group glass-panel relative flex h-full cursor-pointer flex-col overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-[#B9ADD6] hover:bg-white/90 hover:shadow-[0_16px_38px_-16px_rgba(98,87,127,0.28)]"
        >
            <div className="flex items-start gap-4 p-5">
                <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-slate-800 shadow-2xs ring-1 ring-black/5 transition-transform duration-200 group-hover:scale-105"
                    style={{ background: colors?.bgcolor }}
                    aria-hidden="true"
                >
                    {getInitials(title)}
                </div>
                <div className="min-w-0 flex-1 pr-8">
                    <h3 className="truncate text-base font-semibold text-slate-900">{title}</h3>
                    {subtitle && <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">{subtitle}</p>}
                </div>
                <button
                    type="button"
                    aria-label={deleteLabel || t('dashboard.deleteItemAria', { noun: '', title }).trim()}
                    title={t('dashboard.deleteTitleAttr')}
                    className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 transition-all hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete();
                    }}
                >
                    <Trash2 className="h-4 w-4" />
                </button>
            </div>

            <div className="flex flex-1 flex-col px-5 pb-4">
                {badges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {badges.map((badge) => (
                            <span key={badge.label} className={`badge ${badge.className || 'bg-slate-100/80 text-slate-600'}`}>
                                {badge.label}
                            </span>
                        ))}
                    </div>
                )}
                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-500">{description}</p>
            </div>

            <div className="mt-auto flex items-center justify-between border-t border-slate-200/50 px-5 py-3 text-xs text-slate-400">
                <span>{t('common.updated', { date: lastUpdated })}</span>
                <span className="flex items-center gap-1 font-semibold text-brand-600 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100">
                    {t('common.open')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
            </div>
        </div>
    );
};

export default ItemCard;
