import React, { useMemo } from 'react';
import moment from 'moment';
import { motion } from 'framer-motion';
import {
    BookOpen,
    ExternalLink,
    Globe,
    GraduationCap,
    Loader2,
    RefreshCw,
    Sparkles,
    Youtube,
    Code2,
} from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { useDynamicTranslation } from '../../i18n/useDynamicTranslation';
import TranslationStatusBanner from '../ui/TranslationStatusBanner';

const RESOURCE_STYLES = {
    youtube: { labelKey: 'study.types.youtube', Icon: Youtube, badge: 'bg-rose-100 text-rose-700', icon: 'text-rose-600 bg-rose-50' },
    article: { labelKey: 'study.types.article', Icon: Globe, badge: 'bg-sky-100 text-sky-700', icon: 'text-sky-600 bg-sky-50' },
    documentation: { labelKey: 'study.types.documentation', Icon: BookOpen, badge: 'bg-violet-100 text-violet-700', icon: 'text-violet-600 bg-violet-50' },
    practice: { labelKey: 'study.types.practice', Icon: Code2, badge: 'bg-amber-100 text-amber-700', icon: 'text-amber-600 bg-amber-50' },
};

const ResourceCard = ({ resource, t, tr }) => {
    const style = RESOURCE_STYLES[resource.type] || RESOURCE_STYLES.article;
    const { Icon } = style;
    const isSearch = !resource.isDirectLink;

    return (
        <div className="group flex flex-col justify-between gap-3 rounded-2xl border border-[#E5E0EF] bg-white/70 p-4 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B9ADD6] hover:bg-white/90 hover:shadow-[0_12px_28px_-14px_rgba(98,87,127,0.2)]">
            <div className="flex items-start gap-3">
                <span className={`shrink-0 w-9 h-9 rounded-xl flex items-center justify-center ${style.icon}`}>
                    <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                    <span className={`inline-block text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${style.badge}`}>
                        {t(style.labelKey)}
                    </span>
                    <p className="text-sm font-semibold text-slate-800 mt-1 break-words">{tr(resource.title)}</p>
                    {resource.description && (
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">{tr(resource.description)}</p>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pl-12">
                <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-800"
                >
                    {resource.type === 'youtube' ? t('study.watchYoutube') : isSearch ? t('study.searchResource') : t('study.openResource')}
                    <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {resource.isDirectLink && resource.searchUrl && (
                    <a
                        href={resource.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-slate-400 hover:text-slate-600 underline"
                    >
                        {t('study.linkBroken')}
                    </a>
                )}
            </div>
        </div>
    );
};

const StudyMaterialSection = ({ studyMaterial, isLoading, errorMsg, onGenerate, description }) => {
    const { t } = useTranslation();
    const focusAreas = useMemo(
        () => (Array.isArray(studyMaterial?.focusAreas) ? studyMaterial.focusAreas : []),
        [studyMaterial?.focusAreas]
    );
    const hasMaterial = focusAreas.length > 0;

    const translatableTexts = useMemo(() => {
        if (!hasMaterial) return [];
        const list = [];
        if (studyMaterial?.summary) list.push(studyMaterial.summary);
        if (studyMaterial?.performanceSummary) list.push(studyMaterial.performanceSummary);
        focusAreas.forEach((area) => {
            if (area?.topic) list.push(area.topic);
            if (area?.reason) list.push(area.reason);
            (area?.resources || []).forEach((res) => {
                if (res?.title) list.push(res.title);
                if (res?.description) list.push(res.description);
            });
        });
        return list;
    }, [hasMaterial, studyMaterial?.summary, studyMaterial?.performanceSummary, focusAreas]);

    const { tr, isTranslating, translationError, retry } = useDynamicTranslation(translatableTexts);

    return (
        <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-10 border-t border-slate-200/70 pt-8"
        >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAE5F4] text-[#62577F]">
                        <GraduationCap className="w-5 h-5" />
                    </span>
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-[#454451]">{t('study.title')}</h2>
                        <p className="text-sm text-slate-500 mt-0.5">
                            {hasMaterial
                                ? `${t('study.generatedAt', { when: moment(studyMaterial.generatedAt).fromNow() })}${studyMaterial.performanceSummary ? ` · ${tr(studyMaterial.performanceSummary)}` : ''}`
                                : description || t('study.defaultDesc')}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onGenerate}
                    disabled={isLoading}
                    className={`shrink-0 ${hasMaterial ? 'btn-secondary' : 'btn-primary'}`}
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" /> {t('study.curating')}
                        </>
                    ) : hasMaterial ? (
                        <>
                            <RefreshCw className="w-4 h-4" /> {t('study.regenerate')}
                        </>
                    ) : (
                        <>
                            <Sparkles className="w-4 h-4" /> {t('study.getMaterial')}
                        </>
                    )}
                </button>
            </div>

            {errorMsg && (
                <p className="mt-4 text-sm text-rose-700 font-medium bg-rose-50/90 border border-rose-200 rounded-xl px-4 py-2.5">{errorMsg}</p>
            )}

            {hasMaterial && (
                <div className="mt-7 space-y-7">
                    <TranslationStatusBanner
                        isTranslating={isTranslating}
                        error={translationError}
                        onRetry={retry}
                    />
                    {studyMaterial.summary && (
                        <p className="max-w-3xl border-l-2 border-[#B9ADD6] pl-4 text-sm leading-7 text-[#454451]">
                            {tr(studyMaterial.summary)}
                        </p>
                    )}

                    {focusAreas.map((area, areaIndex) => (
                        <div key={`${area.topic}-${areaIndex}`}>
                            <h3 className="text-base font-bold text-[#454451]">
                                <span className="mr-2 text-[#82779F] tabular-nums">{String(areaIndex + 1).padStart(2, '0')}</span>
                                {tr(area.topic)}
                            </h3>
                            {area.reason && <p className="text-xs text-slate-500 mt-1 sm:pl-7">{tr(area.reason)}</p>}

                            <div className="mt-3.5 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                {(area.resources || []).map((resource, resourceIndex) => (
                                    <ResourceCard key={`${resource.title}-${resourceIndex}`} resource={resource} t={t} tr={tr} />
                                ))}
                            </div>
                        </div>
                    ))}

                    <p className="text-[11px] text-slate-400">
                        {t('study.disclaimer')}
                    </p>
                </div>
            )}
        </motion.section>
    );
};

export default StudyMaterialSection;
