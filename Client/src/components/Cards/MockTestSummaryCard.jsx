import React from 'react';
import ItemCard from './ItemCard';
import { yearsLabel } from '../../utils/helper';

/** MCQ mock test card on the dashboard. */
const MockTestSummaryCard = ({ colors, role, experience, topicsToFocus, questionCount, note, lastUpdated, onSelect, onDelete }) => (
    <ItemCard
        colors={colors}
        title={role}
        subtitle={topicsToFocus}
        badges={[
            { label: yearsLabel(experience) },
            { label: `${questionCount || 0} MCQs`, className: 'bg-emerald-50 text-emerald-700' },
        ]}
        description={note || 'No additional note provided.'}
        lastUpdated={lastUpdated}
        onSelect={onSelect}
        onDelete={onDelete}
        deleteLabel={`Delete mock test ${role}`}
    />
);

export default MockTestSummaryCard;
