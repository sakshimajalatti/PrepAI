
import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, UserRound, ShieldCheck } from 'lucide-react';
import { UserContext } from '../../context/user-context';
import DashboardLayout from '../../components/Layouts/DashboardLayout';
import Avatar from '../../components/ui/Avatar';
import useDocumentTitle from '../../hooks/useDocumentTitle';

const MyProfile = () => {
    useDocumentTitle('My Profile');

    const { user } = useContext(UserContext);

    if (!user) return null;

    return (
        <DashboardLayout>
            <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
                <Link
                    to="/dashboard"
                    className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#82779F] hover:text-[#62577F]"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Dashboard
                </Link>

                <div className="mb-7">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#82779F]">
                        Your account
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-[#454451]">
                        My Profile
                    </h1>
                    <p className="mt-2 text-sm text-[#777482]">
                        View your personal information and account details.
                    </p>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#E5E0EF] bg-white shadow-sm">
                    <div className="bg-[#F1EDF7] px-6 py-8 sm:px-8">
                        <div className="flex flex-col items-center gap-4 sm:flex-row">
                            <Avatar
                                src={user.profileImageUrl}
                                name={user.name}
                            />
                            <div className="text-center sm:text-left">
                                <h2 className="text-xl font-bold text-[#454451]">
                                    {user.name || 'PrepAI User'}
                                </h2>
                                <p className="mt-1 text-sm text-[#777482]">
                                    PrepAI Account
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="p-6 sm:p-8">
                        <h3 className="mb-5 text-lg font-bold text-[#454451]">
                            Personal Information
                        </h3>

                        <div className="grid gap-5 sm:grid-cols-2">
                            <div className="rounded-xl border border-[#E5E0EF] p-4">
                                <div className="mb-3 flex items-center gap-2 text-[#82779F]">
                                    <UserRound className="h-4 w-4" />
                                    <span className="text-xs font-semibold uppercase tracking-wide">
                                        Full Name
                                    </span>
                                </div>
                                <p className="font-semibold text-[#454451]">
                                    {user.name || 'Not provided'}
                                </p>
                            </div>

                            <div className="rounded-xl border border-[#E5E0EF] p-4">
                                <div className="mb-3 flex items-center gap-2 text-[#82779F]">
                                    <Mail className="h-4 w-4" />
                                    <span className="text-xs font-semibold uppercase tracking-wide">
                                        Email Address
                                    </span>
                                </div>
                                <p className="break-all font-semibold text-[#454451]">
                                    {user.email || 'Not provided'}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 flex items-start gap-3 rounded-xl bg-[#F8F6FC] p-4">
                            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#82779F]" />
                            <div>
                                <p className="text-sm font-semibold text-[#454451]">
                                    Your account information
                                </p>
                                <p className="mt-1 text-xs leading-5 text-[#777482]">
                                    These details are retrieved from your existing PrepAI account.
                                </p>
                            </div>
                        </div>

                        <div className="mt-6">
                            <Link
                                to="/account-settings"
                                className="inline-flex items-center justify-center rounded-xl bg-[#454451] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#625D75]"
                            >
                                Account Settings
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default MyProfile;
