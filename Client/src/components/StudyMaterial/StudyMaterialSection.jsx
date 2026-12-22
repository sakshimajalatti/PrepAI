import React from 'react';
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

const RESOURCE_STYLES = {
    youtube: { label: 'YouTube', Icon: Youtube, badge: 'bg-rose-100 text-rose-700', icon: 'text-rose-600 bg-rose-50' },
    article: { label: 'Article', Icon: Globe, badge: 'bg-sky-100 text-sky-700', icon: 'text-sky-600 bg-sky-50' },
    documentation: { label: 'Docs', Icon: BookOpen, badge: 'bg-violet-100 text-violet-700', icon: 'text-violet-600 bg-violet-50' },
    practice: { label: 'Practice', Icon: Code2, badge: 'bg-amber-100 text-amber-700', icon: 'text-amber-600 bg-amber-50' },
};

const ResourceCard = ({ resource }) => {
    const style = RESOURCE_STYLES[resource.type] || RESOURCE_STYLES.article;
    const { Icon } = style;
    const isSearch = !resource.isDirectLink;

    return (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-brand-200 hover:shadow-md">
            <div className="flex items-start gap-3">
                <span className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${style.icon}`}>
                    <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                    <span className={`inline-block text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${style.badge}`}>
                        {style.label}
                    </span>
                    <p className="text-sm font-semibold text-slate-800 mt-1 break-words">{resource.title}</p>
                    {resource.description && (
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">{resource.description}</p>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-800"
                >
                    {resource.type === 'youtube' ? 'Watch on YouTube' : isSearch ? 'Search resource' : 'Open resource'}
                    <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {resource.isDirectLink && resource.searchUrl && (
                    <a
                        href={resource.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-slate-400 hover:text-slate-600 underline"
                    >
                        Link broken? Search instead
                    </a>
                )}
            </div>
        </div>
    );
};

/**
 * Personalized study material panel shown after a mock test or mock interview.
 * Props:
 *  - studyMaterial: saved/generated material object (or null)
 *  - isLoading: whether generation is in progress
 *  - errorMsg: error to display
 *  - onGenerate: callback to (re)generate material
 *  - description: short intro text shown before material is generated
 */
const StudyMaterialSection = ({ studyMaterial, isLoading, errorMsg, onGenerate, description }) => {
    const focusAreas = Array.isArray(studyMaterial?.focusAreas) ? studyMaterial.focusAreas : [];
    const hasMaterial = focusAreas.length > 0;

    return (
        <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="card mt-8 p-6 sm:p-8"
        >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                        <GraduationCap className="w-5 h-5" />
                    </span>
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Personalised study material</h2>
                        <p className="text-sm text-slate-500 mt-0.5">
                            {hasMaterial
                                ? `Generated ${moment(studyMaterial.generatedAt).fromNow()}${studyMaterial.performanceSummary ? ` · ${studyMaterial.performanceSummary}` : ''}`
                                : description || 'Get videos, articles and practice links tailored to your performance.'}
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
                            <Loader2 className="w-4 h-4 animate-spin" /> Curating material...
                        </>
                    ) : hasMaterial ? (
                        <>
                            <RefreshCw className="w-4 h-4" /> Regenerate
                        </>
                    ) : (
                        <>
                            <Sparkles className="w-4 h-4" /> Get study material
                        </>
                    )}
                </button>
            </div>

            {errorMsg && (
                <p className="mt-4 text-sm text-rose-700 font-medium bg-rose-50 border border-rose-200 rounded-lg px-4 py-2">{errorMsg}</p>
            )}

            {hasMaterial && (
                <div className="mt-6 space-y-6">
                    {studyMaterial.summary && (
                        <p className="rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm leading-relaxed text-slate-700">
                            {studyMaterial.summary}
                        </p>
                    )}

                    {focusAreas.map((area, areaIndex) => (
                        <div key={`${area.topic}-${areaIndex}`}>
                            <h3 className="text-base font-semibold text-slate-900">
                                {areaIndex + 1}. {area.topic}
                            </h3>
                            {area.reason && <p className="text-xs text-slate-500 mt-1">{area.reason}</p>}

                            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(area.resources || []).map((resource, resourceIndex) => (
                                    <ResourceCard key={`${resource.title}-${resourceIndex}`} resource={resource} />
                                ))}
                            </div>
                        </div>
                    ))}

                    <p className="text-[11px] text-slate-400">
                        Resources are AI-recommended. Search links always open fresh results; direct links point to external sites.
                    </p>
                </div>
            )}
        </motion.div>
    );
};

export default StudyMaterialSection;
