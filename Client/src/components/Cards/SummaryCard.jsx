import React from 'react';
import ItemCard from './ItemCard';
import { yearsLabel } from '../../utils/helper';

/** Interview-prep session card on the dashboard. */
const SummaryCard = ({ colors, role, topicsToFocus, experience, questions, description, lastUpdated, onSelect, onDelete }) => (
  <ItemCard
    colors={colors}
    title={role}
    subtitle={topicsToFocus}
    badges={[
      { label: yearsLabel(experience) },
      { label: `${questions || 0} Q&A`, className: 'bg-brand-50 text-brand-700' },
    ]}
    description={description || 'No description provided.'}
    lastUpdated={lastUpdated}
    onSelect={onSelect}
    onDelete={onDelete}
    deleteLabel={`Delete session ${role}`}
  />
);

export default SummaryCard;
