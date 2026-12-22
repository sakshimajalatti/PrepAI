
import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, UserRound, Settings, LogOut } from 'lucide-react';

import { UserContext } from '../../context/user-context';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import Avatar from '../ui/Avatar';
import { useTranslation } from '../../i18n/useTranslation';

const ProfileInfoCard = () => {
    const { user, clearUser } = useContext(UserContext);
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === 'Escape') setIsOpen(false);
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    const handleLogout = async () => {
        try {
            await axiosInstance.post(API_PATHS.AUTH.LOGOUT);
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            localStorage.removeItem('token');
            clearUser();
            navigate('/');
        }
    };

    if (!user) return null;

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition hover:bg-[#F1EDF7]"
                aria-expanded={isOpen}
                aria-label={t('nav.openProfileMenu')}
            >
                <Avatar
                    imageUrl={user.profileImageUrl}
                    name={user.name}
                    size="sm"
                />
                <span className="hidden text-sm font-semibold text-[#454451] sm:block">
                    {user.name}
                </span>
                <ChevronDown
                    size={16}
                    className={`text-[#777482] transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
            </button>

            {isOpen && (
                <div className="absolute right-0 top-full z-50 mt-3 w-64 overflow-hidden rounded-2xl border border-[#E5E0EF] bg-white shadow-xl">
                    <div className="border-b border-[#EAE5F0] bg-[#F8F6FB] p-4">
                        <p className="truncate text-sm font-semibold text-[#454451]">
                            {user.name}
                        </p>
                        <p className="mt-1 truncate text-xs text-[#777482]">
                            {user.email}
                        </p>
                    </div>

                    <div className="p-2">
                        <Link
                            to="/my-profile"
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#454451] transition hover:bg-[#F1EDF7]"
                        >
                            <UserRound size={18} className="text-[#82779F]" />
                            {t('nav.myProfile')}
                        </Link>

                        <Link
                            to="/account-settings"
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#454451] transition hover:bg-[#F1EDF7]"
                        >
                            <Settings size={18} className="text-[#82779F]" />
                            {t('nav.accountSettings')}
                        </Link>

                        <div className="my-2 border-t border-[#EAE5F0]" />

                        <button
                            type="button"
                            onClick={handleLogout}
                            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-600 transition hover:bg-red-50"
                        >
                            <LogOut size={18} />
                            {t('nav.logout')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProfileInfoCard;
