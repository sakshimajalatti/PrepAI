import React from 'react';
import ItemCard from './ItemCard';
import { formatYears, useTranslation } from '../../i18n/useTranslation';

/** Voice AI mock interview card on the dashboard. */
const MockInterviewSummaryCard = ({ colors, role, experience, topicsToFocus, questionCount, note, status, lastUpdated, onSelect, onDelete }) => {
    const { t } = useTranslation();
    const statusStyle =
        status === 'completed'
            ? { label: t('dashboard.statusCompleted'), className: 'bg-emerald-50 text-emerald-700' }
            : status === 'in-progress'
              ? { label: t('dashboard.statusInProgress'), className: 'bg-amber-50 text-amber-700' }
              : { label: status || t('dashboard.statusInProgress'), className: 'bg-slate-100 text-slate-700' };

    return (
        <ItemCard
            colors={colors}
            title={role}
            subtitle={topicsToFocus}
            badges={[
                statusStyle,
                { label: formatYears(t, experience) },
                { label: t('dashboard.questionsBadge', { count: questionCount || 0 }), className: 'bg-orange-50 text-orange-700' },
            ]}
            description={note || t('dashboard.noNote')}
            lastUpdated={lastUpdated}
            onSelect={onSelect}
            onDelete={onDelete}
            deleteLabel={t('dashboard.deleteItemAria', { noun: t('dashboard.tabs.interviews.noun'), title: role })}
        />
    );
};

export default MockInterviewSummaryCard;
