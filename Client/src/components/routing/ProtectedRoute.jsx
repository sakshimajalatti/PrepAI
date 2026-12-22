import React, { useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { UserContext } from '../../context/user-context';
import { PageLoader } from '../ui/Spinner';
import { useTranslation } from '../../i18n/useTranslation';

/**
 * Guards pages that need a logged-in user.
 *  - while the session is being restored: show a loader (no flash of the login page)
 *  - not logged in: redirect to /login, remembering where the user wanted to go
 *    so they land back there after logging in
 *
 * This is UX only: the real protection is on the API, which rejects every
 * request without a valid token.
 */
const ProtectedRoute = ({ children }) => {
    const { user, loading } = useContext(UserContext);
    const { t } = useTranslation();
    const location = useLocation();

    if (loading) return <PageLoader label={t('common.restoringSession')} />;
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    return children;
};

export default ProtectedRoute;
