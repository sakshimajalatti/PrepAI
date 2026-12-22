import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, FileText, LayoutDashboard, LogOut } from 'lucide-react';
import { UserContext } from '../../context/user-context';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPath';
import Avatar from '../ui/Avatar';

/** Avatar button that opens an account menu (dashboard link + log out). */
const ProfileInfoCard = () => {
    const { user, clearUser } = useContext(UserContext);
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const menuRef = useRef(null);

    // Close on outside click or Escape.
    useEffect(() => {
        if (!open) return undefined;
        const onClick = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const handleLogout = async () => {
        try {
            // Revoke the refresh token server-side and clear the httpOnly cookie
            // (JavaScript can't delete an httpOnly cookie itself).
            await axiosInstance.post(API_PATHS.AUTH.LOGOUT);
        } catch {
            // Log out locally even if the server call fails.
        }
        localStorage.clear();
        clearUser();
        navigate('/');
    };

    if (!user) return null;

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-slate-100"
            >
                <Avatar src={user.profileImageUrl} name={user.name} />
                <span className="hidden max-w-[10rem] truncate text-sm font-medium text-slate-700 sm:block">{user.name}</span>
                <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {open && (
                <div
                    role="menu"
                    className="animate-scale-up absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
                >
                    <div className="border-b border-slate-100 px-4 py-3">
                        <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                        {user.email && <p className="truncate text-xs text-slate-500">{user.email}</p>}
                    </div>
                    <div className="p-1">
                        <Link
                            to="/dashboard"
                            role="menuitem"
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                            <LayoutDashboard className="h-4 w-4 text-slate-400" aria-hidden="true" /> Dashboard
                        </Link>
                        <Link
                            to="/resume-prep"
                            role="menuitem"
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                            <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" /> Resume Prep
                        </Link>
                        <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
                        >
                            <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ProfileInfoCard;
