import React from 'react';
import ItemCard from './ItemCard';
import { yearsLabel } from '../../utils/helper';

const STATUS_STYLES = {
    completed: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700' },
    'in-progress': { label: 'In progress', className: 'bg-amber-50 text-amber-700' },
};

/** Voice AI mock interview card on the dashboard. */
const MockInterviewSummaryCard = ({ colors, role, experience, topicsToFocus, questionCount, note, status, lastUpdated, onSelect, onDelete }) => {
    const statusStyle = STATUS_STYLES[status] || { label: status || 'In progress', className: 'bg-slate-100 text-slate-700' };

    return (
        <ItemCard
            colors={colors}
            title={role}
            subtitle={topicsToFocus}
            badges={[
                statusStyle,
                { label: yearsLabel(experience) },
                { label: `${questionCount || 0} questions`, className: 'bg-orange-50 text-orange-700' },
            ]}
            description={note || 'No additional note provided.'}
            lastUpdated={lastUpdated}
            onSelect={onSelect}
            onDelete={onDelete}
            deleteLabel={`Delete mock interview ${role}`}
        />
    );
};

export default MockInterviewSummaryCard;
