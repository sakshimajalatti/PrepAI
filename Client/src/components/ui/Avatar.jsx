import React, { useState } from 'react';
import { getInitials } from '../../utils/helper';

/**
 * Profile picture with an initials fallback: used when the user has no photo
 * OR the image fails to load (deleted file, offline), so there is never a
 * broken-image icon.
 */
const Avatar = ({ src, name, size = 'md' }) => {
    const [failed, setFailed] = useState(false);
    const sizes = { sm: 'h-8 w-8 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-12 w-12 text-base' };

    if (src && !failed) {
        return (
            <img
                src={src}
                alt={name || 'Profile'}
                onError={() => setFailed(true)}
                className={`${sizes[size]} shrink-0 rounded-full object-cover ring-2 ring-white`}
            />
        );
    }

    return (
        <span
            aria-hidden="true"
            className={`${sizes[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700 ring-2 ring-white`}
        >
            {getInitials(name) || '?'}
        </span>
    );
};

export default Avatar;
