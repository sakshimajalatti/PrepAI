import React from 'react';
import ItemCard from './ItemCard';
import { formatYears, useTranslation } from '../../i18n/useTranslation';

/** MCQ mock test card on the dashboard. */
const MockTestSummaryCard = ({ colors, role, experience, topicsToFocus, questionCount, note, lastUpdated, onSelect, onDelete }) => {
    const { t } = useTranslation();
    return (
        <ItemCard
            colors={colors}
            title={role}
            subtitle={topicsToFocus}
            badges={[
                { label: formatYears(t, experience) },
                { label: t('dashboard.mcqBadge', { count: questionCount || 0 }), className: 'bg-emerald-50 text-emerald-700' },
            ]}
            description={note || t('dashboard.noNote')}
            lastUpdated={lastUpdated}
            onSelect={onSelect}
            onDelete={onDelete}
            deleteLabel={t('dashboard.deleteItemAria', { noun: t('dashboard.tabs.tests.noun'), title: role })}
        />
    );
};

export default MockTestSummaryCard;
