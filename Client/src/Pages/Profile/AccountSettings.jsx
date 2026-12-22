
import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowLeft,
    UserRound,
    Mail,
    ShieldCheck,
    LockKeyhole,
    ChevronRight,
} from 'lucide-react';

import { UserContext } from '../../context/user-context';
import DashboardLayout from '../../components/Layouts/DashboardLayout';
import useDocumentTitle from '../../hooks/useDocumentTitle';

const AccountSettings = () => {
    useDocumentTitle('Account Settings');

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
                        Manage your account
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-[#454451]">
                        Account Settings
                    </h1>
                    <p className="mt-2 text-sm text-[#777482]">
                        View your account details and security information.
                    </p>
                </div>

                <div className="space-y-5">

                    {/* Account Information */}
                    <section className="rounded-2xl border border-[#E5E0EF] bg-white p-6 shadow-sm sm:p-8">
                        <div className="mb-6 flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1EDF7] text-[#62577F]">
                                <UserRound className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="font-bold text-[#454451]">
                                    Account Information
                                </h2>
                                <p className="text-xs text-[#777482]">
                                    Your registered account details
                                </p>
                            </div>
                        </div>

                        <div className="divide-y divide-[#EDE9F3]">
                            <div className="flex items-center justify-between gap-4 py-4">
                                <div>
                                    <p className="text-xs text-[#82779F]">Full Name</p>
                                    <p className="mt-1 text-sm font-semibold text-[#454451]">
                                        {user.name || 'Not provided'}
                                    </p>
                                </div>
                                <UserRound className="h-5 w-5 text-[#A69BBB]" />
                            </div>

                            <div className="flex items-center justify-between gap-4 py-4">
                                <div className="min-w-0">
                                    <p className="text-xs text-[#82779F]">Email Address</p>
                                    <p className="mt-1 break-all text-sm font-semibold text-[#454451]">
                                        {user.email || 'Not provided'}
                                    </p>
                                </div>
                                <Mail className="h-5 w-5 shrink-0 text-[#A69BBB]" />
                            </div>
                        </div>

                        <Link
                            to="/my-profile"
                            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#62577F] hover:text-[#454451]"
                        >
                            View My Profile
                            <ChevronRight className="h-4 w-4" />
                        </Link>
                    </section>

                    {/* Security Information */}
                    <section className="rounded-2xl border border-[#E5E0EF] bg-white p-6 shadow-sm sm:p-8">
                        <div className="mb-5 flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1EDF7] text-[#62577F]">
                                <ShieldCheck className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="font-bold text-[#454451]">
                                    Security & Privacy
                                </h2>
                                <p className="text-xs text-[#777482]">
                                    Information about your account security
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 rounded-xl bg-[#F8F6FC] p-4">
                            <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-[#82779F]" />
                            <div>
                                <p className="text-sm font-semibold text-[#454451]">
                                    Account Authentication
                                </p>
                                <p className="mt-1 text-xs leading-5 text-[#777482]">
                                    Your PrepAI account uses the existing authentication
                                    system to manage your login session.
                                </p>
                            </div>
                        </div>

                        <p className="mt-4 text-xs leading-5 text-[#898592]">
                            Password changes and other security controls are not
                            available on this page yet.
                        </p>
                    </section>

                </div>
            </div>
        </DashboardLayout>
    );
};

export default AccountSettings;
