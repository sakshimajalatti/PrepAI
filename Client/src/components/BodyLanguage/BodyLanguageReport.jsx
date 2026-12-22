import React from 'react';
import { Activity, Eye, MessageSquare, Sparkles } from 'lucide-react';

const formatDuration = (sec) => {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

const METRIC_LABELS = [
    { key: 'slouching', label: 'Slouching' },
    { key: 'shoulder_misalignment', label: 'Uneven shoulders' },
    { key: 'head_tilt', label: 'Head tilt' },
    { key: 'leaning_forward', label: 'Leaning forward' },
    { key: 'leaning_backward', label: 'Leaning backward' },
    { key: 'excessive_hand_movement', label: 'Excessive hand movement' },
    { key: 'face_touching', label: 'Face touching' },
    { key: 'hair_touching', label: 'Hair touching' },
];

/**
 * Combined presentation & body-language report section rendered on the
 * Mock Interview feedback screen alongside Groq answer evaluation.
 */
const BodyLanguageReport = ({ feedback, bodyLanguageSummary }) => {
    const commFeedback = feedback?.communicationFeedback;
    const blFeedback = feedback?.bodyLanguageFeedback;
    const presentationSuggestions =
        Array.isArray(feedback?.presentationSuggestions) && feedback.presentationSuggestions.length > 0
            ? feedback.presentationSuggestions
            : Array.isArray(blFeedback?.presentationSuggestions)
              ? blFeedback.presentationSuggestions
              : [];

    const hasSummary =
        bodyLanguageSummary &&
        typeof bodyLanguageSummary === 'object' &&
        Number(bodyLanguageSummary.frames_processed) > 0;

    if (!commFeedback && !blFeedback && !hasSummary && presentationSuggestions.length === 0) {
        return null;
    }

    const behaviors = hasSummary ? bodyLanguageSummary.behaviors || {} : {};
    const avgEngagement = bodyLanguageSummary?.avg_camera_engagement_score;

    return (
        <div className="space-y-5">
            {commFeedback && (
                <div className="card p-6">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                        <MessageSquare className="h-5 w-5 text-brand-600" aria-hidden="true" />
                        Communication feedback
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{commFeedback}</p>
                </div>
            )}

            {(blFeedback || hasSummary) && (
                <div className="card p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                <Activity className="h-5 w-5 text-brand-600" aria-hidden="true" />
                                Body language & posture observations
                            </h2>
                            {blFeedback?.summary && (
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{blFeedback.summary}</p>
                            )}
                        </div>

                        {hasSummary && (
                            <div className="flex items-center gap-3">
                                <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-center">
                                    <p className="flex items-center justify-center gap-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                                        <Eye className="h-3 w-3" aria-hidden="true" /> Engagement
                                    </p>
                                    <p className="mt-0.5 text-xl font-bold text-slate-900">
                                        {typeof avgEngagement === 'number' ? `${Math.round(avgEngagement)}%` : '–'}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-center">
                                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Tracked</p>
                                    <p className="mt-0.5 text-xl font-bold text-slate-900">
                                        {formatDuration(bodyLanguageSummary.duration_sec)}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {hasSummary && (
                        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {METRIC_LABELS.map(({ key, label }) => {
                                const stat = behaviors[key];
                                if (!stat) return null;
                                const count = Number(stat.event_count) || 0;
                                const pct = Number(stat.percentage_of_observed) || 0;
                                return (
                                    <div key={key} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <p className="text-xs font-medium text-slate-600">{label}</p>
                                        <p className="mt-1 text-base font-semibold text-slate-900">
                                            {count} {count === 1 ? 'event' : 'events'}
                                        </p>
                                        <p className="text-[11px] text-slate-500">{pct.toFixed(1)}% of tracked time</p>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {Array.isArray(blFeedback?.observations) && blFeedback.observations.length > 0 && (
                        <div className="mt-5">
                            <h3 className="text-sm font-semibold text-slate-800">Key observations</h3>
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                                {blFeedback.observations.map((item, idx) => (
                                    <li key={`obs-${idx}`}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {hasSummary && Array.isArray(bodyLanguageSummary.notes) && bodyLanguageSummary.notes.length > 0 && (
                        <div className="mt-4 rounded-lg bg-amber-50/70 p-3">
                            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-900">
                                {bodyLanguageSummary.notes.map((note, idx) => (
                                    <li key={`bln-${idx}`}>{note}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {presentationSuggestions.length > 0 && (
                <div className="card p-6">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                        <Sparkles className="h-5 w-5 text-brand-600" aria-hidden="true" />
                        Actionable presentation suggestions
                    </h2>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                        {presentationSuggestions.map((item, idx) => (
                            <li key={`ps-${idx}`}>{item}</li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default BodyLanguageReport;
