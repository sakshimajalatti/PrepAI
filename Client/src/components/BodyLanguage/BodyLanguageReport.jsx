import React, { useMemo } from 'react';
import { Activity, Eye, MessageSquare, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { useDynamicTranslation } from '../../i18n/useDynamicTranslation';
import TranslationStatusBanner from '../ui/TranslationStatusBanner';

const formatDuration = (sec) => {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

const METRIC_KEYS = [
    'slouching',
    'shoulder_misalignment',
    'head_tilt',
    'leaning_forward',
    'leaning_backward',
    'excessive_hand_movement',
    'face_touching',
    'hair_touching',
];

/**
 * Combined presentation & body-language report section rendered on the
 * Mock Interview feedback screen alongside Groq answer evaluation.
 */
const BodyLanguageReport = ({ feedback, bodyLanguageSummary }) => {
    const { t } = useTranslation();
    const commFeedback = feedback?.communicationFeedback;
    const blFeedback = feedback?.bodyLanguageFeedback;
    const presentationSuggestions = useMemo(
        () =>
            Array.isArray(feedback?.presentationSuggestions) && feedback.presentationSuggestions.length > 0
                ? feedback.presentationSuggestions
                : Array.isArray(blFeedback?.presentationSuggestions)
                  ? blFeedback.presentationSuggestions
                  : [],
        [feedback?.presentationSuggestions, blFeedback?.presentationSuggestions]
    );

    const hasSummary =
        bodyLanguageSummary &&
        typeof bodyLanguageSummary === 'object' &&
        Number(bodyLanguageSummary.frames_processed) > 0;

    const translatableTexts = useMemo(() => {
        const list = [];
        if (commFeedback) list.push(commFeedback);
        if (blFeedback?.summary) list.push(blFeedback.summary);
        if (Array.isArray(blFeedback?.observations)) list.push(...blFeedback.observations);
        if (hasSummary && Array.isArray(bodyLanguageSummary.notes)) list.push(...bodyLanguageSummary.notes);
        if (presentationSuggestions.length > 0) list.push(...presentationSuggestions);
        return list;
    }, [commFeedback, blFeedback?.summary, blFeedback?.observations, hasSummary, bodyLanguageSummary?.notes, presentationSuggestions]);

    const { tr, isTranslating, translationError, retry } = useDynamicTranslation(translatableTexts);

    if (!commFeedback && !blFeedback && !hasSummary && presentationSuggestions.length === 0) {
        return null;
    }

    const behaviors = hasSummary ? bodyLanguageSummary.behaviors || {} : {};
    const avgEngagement = bodyLanguageSummary?.avg_camera_engagement_score;

    return (
        <div className="space-y-8 border-t border-slate-200/70 pt-8">
            <TranslationStatusBanner
                isTranslating={isTranslating}
                error={translationError}
                onRetry={retry}
            />
            {commFeedback && (
                <section>
                    <h2 className="flex items-center gap-2.5 text-lg font-bold text-[#454451]">
                        <MessageSquare className="h-5 w-5 text-[#82779F]" aria-hidden="true" />
                        {t('bodyLanguage.commFeedback')}
                    </h2>
                    <p className="mt-2.5 max-w-3xl text-sm leading-7 text-[#777482]">{tr(commFeedback)}</p>
                </section>
            )}

            {(blFeedback || hasSummary) && (
                <section className={commFeedback ? 'border-t border-[#DED8E9]/80 pt-8' : ''}>
                    <div className="flex flex-wrap items-start justify-between gap-6">
                        <div className="max-w-2xl">
                            <h2 className="flex items-center gap-2.5 text-lg font-bold text-[#454451]">
                                <Activity className="h-5 w-5 text-[#82779F]" aria-hidden="true" />
                                {t('bodyLanguage.reportTitle')}
                            </h2>
                            {blFeedback?.summary && (
                                <p className="mt-2.5 text-sm leading-7 text-[#777482]">{tr(blFeedback.summary)}</p>
                            )}
                        </div>

                        {hasSummary && (
                            <div className="flex items-center gap-8">
                                <div>
                                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#A09BAA]">
                                        <Eye className="h-3.5 w-3.5 text-[#82779F]" aria-hidden="true" /> {t('bodyLanguage.engagement')}
                                    </p>
                                    <p className="mt-1 text-3xl font-bold tracking-tight text-gradient tabular-nums">
                                        {typeof avgEngagement === 'number' ? `${Math.round(avgEngagement)}%` : '–'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A09BAA]">{t('bodyLanguage.tracked')}</p>
                                    <p className="mt-1 text-3xl font-bold tracking-tight text-[#454451] tabular-nums">
                                        {formatDuration(bodyLanguageSummary.duration_sec)}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    {hasSummary && (
                        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-slate-200/60 py-5 sm:grid-cols-4">
                            {METRIC_KEYS.map((key) => {
                                const stat = behaviors[key];
                                if (!stat) return null;
                                const count = Number(stat.event_count) || 0;
                                const pct = Number(stat.percentage_of_observed) || 0;
                                return (
                                    <div key={key}>
                                        <p className="text-xs font-medium text-slate-500">{t(`bodyLanguage.metrics.${key}`)}</p>
                                        <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                                            {count === 1
                                                ? t('bodyLanguage.eventSingular', { count })
                                                : t('bodyLanguage.eventPlural', { count })}
                                        </p>
                                        <p className="text-[11px] text-slate-400">{t('bodyLanguage.pctTracked', { pct: pct.toFixed(1) })}</p>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {Array.isArray(blFeedback?.observations) && blFeedback.observations.length > 0 && (
                        <div className="mt-6">
                            <h3 className="text-sm font-semibold text-[#454451]">{t('bodyLanguage.keyObservations')}</h3>
                            <ul className="mt-2.5 space-y-2 text-sm leading-6 text-[#777482]">
                                {blFeedback.observations.map((item, idx) => (
                                    <li key={`obs-${idx}`} className="flex gap-2.5">
                                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#82779F]" aria-hidden="true" />
                                        <span>{tr(item)}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {hasSummary && Array.isArray(bodyLanguageSummary.notes) && bodyLanguageSummary.notes.length > 0 && (
                        <div className="mt-5 border-l-2 border-amber-400/80 pl-4">
                            <ul className="space-y-1 text-xs leading-5 text-amber-900/80">
                                {bodyLanguageSummary.notes.map((note, idx) => (
                                    <li key={`bln-${idx}`}>{tr(note)}</li>
                                ))}
                            </ul>
                        </div>
                    )}
                </section>
            )}

            {presentationSuggestions.length > 0 && (
                <section className="border-t border-[#DED8E9]/80 pt-8">
                    <h2 className="flex items-center gap-2.5 text-lg font-bold text-[#454451]">
                        <Sparkles className="h-5 w-5 text-[#82779F]" aria-hidden="true" />
                        {t('bodyLanguage.suggestions')}
                    </h2>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-[#454451]">
                        {presentationSuggestions.map((item, idx) => (
                            <li key={`ps-${idx}`} className="flex gap-2.5">
                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#82779F]" aria-hidden="true" />
                                <span>{tr(item)}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
};

export default BodyLanguageReport;
