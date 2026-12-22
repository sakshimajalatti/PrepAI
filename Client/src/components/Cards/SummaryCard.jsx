import React from 'react';
import ItemCard from './ItemCard';
import { formatYears, useTranslation } from '../../i18n/useTranslation';

/** Interview-prep session card on the dashboard. */
const SummaryCard = ({ colors, role, topicsToFocus, experience, questions, description, lastUpdated, onSelect, onDelete }) => {
  const { t } = useTranslation();
  return (
    <ItemCard
      colors={colors}
      title={role}
      subtitle={topicsToFocus}
      badges={[
        { label: formatYears(t, experience) },
        { label: t('dashboard.qaBadge', { count: questions || 0 }), className: 'bg-brand-50 text-brand-700' },
      ]}
      description={description || t('dashboard.noDescription')}
      lastUpdated={lastUpdated}
      onSelect={onSelect}
      onDelete={onDelete}
      deleteLabel={t('dashboard.deleteItemAria', { noun: t('dashboard.tabs.sessions.noun'), title: role })}
    />
  );
};

export default SummaryCard;
