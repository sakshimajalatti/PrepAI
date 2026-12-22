import React from 'react';
import Input from './Input';
import Spinner from '../ui/Spinner';
import { useTranslation } from '../../i18n/useTranslation';

/**
 * The shared form behind "New session", "New mock test" and "New AI interview":
 * role + experience + topics + one optional free-text field. Each Create*Form
 * keeps its own state and API calls and only uses this for the layout.
 */
const PracticeSetupForm = ({
    icon: Icon,
    title,
    description,
    formData,
    onChange,
    onSubmit,
    isLoading,
    error,
    submitLabel,
    loadingLabel,
    extraField, // { key, label, placeholder }
    hints,
}) => {
    const { t } = useTranslation();
    return (
    <div className="p-6 sm:p-8">
        <div className="flex items-start gap-4 pr-6">
            {Icon && (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
            )}
            <div>
                <h3 className="text-xl font-bold tracking-tight text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-500">{description}</p>
            </div>
        </div>

        <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
            <Input
                value={formData.role}
                onChange={({ target }) => onChange('role', target.value)}
                label={t('forms.targetRole')}
                placeholder={hints?.role || t('forms.targetRolePlaceholder')}
                type="text"
                maxLength={100}
            />
            <Input
                value={formData.experience}
                onChange={({ target }) => onChange('experience', target.value)}
                label={t('forms.yearsExperience')}
                placeholder={t('forms.yearsPlaceholder')}
                type="number"
                min={0}
                max={50}
            />
            <Input
                value={formData.topicsToFocus}
                onChange={({ target }) => onChange('topicsToFocus', target.value)}
                label={t('forms.topicsLabel')}
                placeholder={hints?.topics || t('forms.topicsPlaceholder')}
                type="text"
                maxLength={300}
            />
            {extraField && (
                <Input
                    value={formData[extraField.key]}
                    onChange={({ target }) => onChange(extraField.key, target.value)}
                    label={extraField.label}
                    placeholder={extraField.placeholder}
                    isTextarea
                    maxLength={1000}
                />
            )}

            {error && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {error}
                </p>
            )}

            <button type="submit" className="btn-primary w-full py-3" disabled={isLoading}>
                {isLoading ? (
                    <>
                        <Spinner />
                        <span>{loadingLabel}</span>
                    </>
                ) : (
                    submitLabel
                )}
            </button>
            {isLoading && (
                <p className="text-center text-xs text-slate-400">{t('forms.aiWaitHint')}</p>
            )}
        </form>
    </div>
    );
};

export default PracticeSetupForm;
