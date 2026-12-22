import React, { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, User } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';

/** Optional profile photo picker with a live preview. */
const ProfilePhotoSelector = ({ image, setImage, preview, setPreview }) => {
    const { t } = useTranslation();
    const inputRef = useRef(null);
    const [previewUrl, setPreviewUrl] = useState(null);

    // Free the object URL when it is replaced or the component unmounts (avoids a memory leak).
    useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

    const handleImageChange = (event) => {
        const file = event.target.files[0];
        if (!file) return;
        setImage(file);
        const filePreview = URL.createObjectURL(file);
        setPreview?.(filePreview);
        setPreviewUrl(filePreview);
    };

    const handleRemoveImage = () => {
        setImage(null);
        setPreviewUrl(null);
        setPreview?.(null);
        if (inputRef.current) inputRef.current.value = "";
    };

    return (
        <div className="flex items-center gap-4">
            <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                ref={inputRef}
                onChange={handleImageChange}
                className="hidden"
                aria-label={t('auth.photoUploadAria')}
            />

            {!image ? (
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <User className="h-8 w-8" aria-hidden="true" />
                </span>
            ) : (
                <img src={preview || previewUrl} alt={t('auth.photoPreviewAlt')} className="h-16 w-16 rounded-full object-cover ring-2 ring-white shadow" />
            )}

            <div className="flex flex-col gap-1">
                <div className="flex gap-2">
                    <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => inputRef.current?.click()}>
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" /> {image ? t('auth.changePhoto') : t('auth.uploadPhoto')}
                    </button>
                    {image && (
                        <button type="button" className="btn-ghost px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={handleRemoveImage}>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> {t('auth.removePhoto')}
                        </button>
                    )}
                </div>
                <span className="text-xs text-slate-400">{t('auth.photoHint')}</span>
            </div>
        </div>
    );
};

export default ProfilePhotoSelector;
