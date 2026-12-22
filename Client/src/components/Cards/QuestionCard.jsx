import React, { useEffect, useState, useRef, useId } from 'react';
import { ChevronDown, Pin, PinOff, Sparkles } from 'lucide-react';
import AIResponsePreview from '../../Pages/InterviewPrep/components/AIResponsePreview';
import { useTranslation } from '../../i18n/useTranslation';

/**
 * One interview question. Click to expand the model answer; pin it to keep it
 * at the top; "Explain" opens an AI deep-dive in the side panel.
 */
const QuestionCard = ({ index, question, answer, onLearnMore, isPinned, onTogglePin }) => {
    const { t } = useTranslation();
    const [isExpanded, setIsExpanded] = useState(false);
    const [height, setHeight] = useState(0);
    const contentRef = useRef(null);
    const answerId = useId();

    // Animate open/close by measuring the real content height.
    useEffect(() => {
        setHeight(isExpanded && contentRef.current ? contentRef.current.scrollHeight + 20 : 0);
    }, [isExpanded, answer]);

    const toggleExpand = () => setIsExpanded((v) => !v);

    return (
        <div className={`group border-b border-[#DED8E9]/80 px-2 py-5 transition-colors sm:px-3 ${isPinned ? 'border-l-2 border-l-[#82779F] bg-[#EAE5F4]/35 pl-4' : 'hover:bg-white/40'}`}>
            <div className="flex items-start justify-between gap-3">
                <button
                    type="button"
                    onClick={toggleExpand}
                    aria-expanded={isExpanded}
                    aria-controls={answerId}
                    className="flex flex-1 items-start gap-3.5 text-left"
                >
                    <span className="mt-0.5 shrink-0 text-sm font-bold text-[#82779F] tabular-nums">
                        {index !== undefined ? `Q${index + 1}` : 'Q'}
                    </span>
                    <h3 className="text-sm font-semibold leading-relaxed text-[#454451] md:text-base">{question}</h3>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                    {isPinned && <span className="badge mr-1 bg-brand-100 text-brand-700">{t('session.pinned')}</span>}
                    <button
                        type="button"
                        title={isPinned ? t('session.unpinQuestion') : t('session.pinToTop')}
                        aria-label={isPinned ? t('session.unpinQuestion') : t('session.pinAria')}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-brand-600"
                        onClick={onTogglePin}
                    >
                        {isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                    <button
                        type="button"
                        className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50 sm:flex"
                        onClick={() => { setIsExpanded(true); onLearnMore(); }}
                    >
                        <Sparkles className="h-4 w-4" aria-hidden="true" /> {t('session.explain')}
                    </button>
                    <button
                        type="button"
                        aria-label={isExpanded ? t('session.hideAnswer') : t('session.showAnswer')}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                        onClick={toggleExpand}
                    >
                        <ChevronDown className={`h-5 w-5 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
                    </button>
                </div>
            </div>

            <div
                id={answerId}
                className="overflow-hidden transition-all duration-300 ease-in-out"
                style={{ maxHeight: `${height}px` }}
                aria-hidden={!isExpanded}
            >
                <div ref={contentRef} className="pt-4">
                    <div className="border-t border-slate-100 pt-4">
                        <AIResponsePreview content={answer} />
                    </div>
                    <button
                        type="button"
                        className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline sm:hidden"
                        onClick={onLearnMore}
                    >
                        <Sparkles className="h-4 w-4" aria-hidden="true" /> {t('session.explainConcept')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default QuestionCard;
