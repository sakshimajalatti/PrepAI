import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';

/**
 * Labelled form field. The <label> is linked to the input (htmlFor/id), so
 * clicking the label focuses the field and screen readers announce it.
 * isTextarea renders a multi-line field; type="password" gets a show/hide toggle.
 */
const Input = ({ value, onChange, label, placeholder, type = 'text', isTextarea = false, autoComplete, maxLength, min, max }) => {
    const [showPassword, setShowPassword] = useState(false);
    const { t } = useTranslation();
    const id = useId();
    const inputClass = 'w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400';

    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-medium text-slate-700">
                {label}
            </label>
            <div className="field">
                {isTextarea ? (
                    <textarea
                        id={id}
                        rows={3}
                        placeholder={placeholder}
                        className={`${inputClass} resize-none`}
                        value={value}
                        onChange={onChange}
                        maxLength={maxLength}
                    />
                ) : (
                    <input
                        id={id}
                        type={type === 'password' ? (showPassword ? 'text' : 'password') : type}
                        placeholder={placeholder}
                        className={inputClass}
                        value={value}
                        onChange={onChange}
                        autoComplete={autoComplete}
                        maxLength={maxLength}
                        min={min}
                        max={max}
                    />
                )}
                {type === 'password' && !isTextarea && (
                    <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="ml-2 shrink-0 text-slate-400 transition-colors hover:text-slate-600"
                        aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}
                    >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                )}
            </div>
        </div>
    );
};

export default Input;
