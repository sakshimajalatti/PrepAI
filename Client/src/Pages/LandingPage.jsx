import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowRight, BookOpenCheck, CheckCircle2, GraduationCap,
    ListChecks, Mic, Pin, Sparkles, Target,
} from 'lucide-react';

import { APP_FEATURES } from '../utils/data';
import Modal from '../components/Modal';
import Login from './Auth/Login';
import Signup from './Auth/Signup';
import { UserContext } from '../context/user-context';
import ProfileInfoCard from '../components/Cards/ProfileInfoCard';
import Logo from '../components/ui/Logo';
import useDocumentTitle from '../hooks/useDocumentTitle';

const FEATURE_ICONS = {
    qa: Target,
    explain: Sparkles,
    pin: Pin,
    mcq: ListChecks,
    voice: Mic,
    study: GraduationCap,
};

const STEPS = [
    { title: 'Tell us your goal', text: 'Choose your dream role, experience level and topics you want to master.' },
    { title: 'Practice your way', text: 'Explore personalised questions, mock tests and realistic voice interviews.' },
    { title: 'Grow with feedback', text: 'Understand your strengths, improve weak areas and become interview-ready.' },
];

const fadeUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
};

const ProductPreview = () => (
    <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-[#E5E1ED] bg-white shadow-2xl shadow-[#49445C]/10">
        <div className="flex items-center gap-2 border-b border-[#EEEAF3] bg-[#F8F7FA] px-5 py-4">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D6CDE9]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#D6CDE9]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#D6CDE9]" />
            <span className="ml-4 hidden rounded-full bg-white px-4 py-1.5 text-xs text-[#888397] sm:block">
                proprep.ai / interview-prep
            </span>
        </div>

        <div className="grid gap-5 bg-[#F8F7FA] p-5 md:grid-cols-5 md:p-7">
            <div className="space-y-3 md:col-span-3">
                <div className="rounded-2xl border border-[#EAE6F0] bg-white p-5">
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#9B91B4]">
                        Your practice session
                    </p>
                    <p className="mt-2 text-xl font-bold text-[#393744]">Backend Developer</p>
                    <p className="mt-1 text-sm text-[#888397]">Node.js · MongoDB · System Design</p>
                    <div className="mt-4 flex gap-2">
                        <span className="rounded-full bg-[#F1EFF7] px-3 py-1 text-xs text-[#655D7A]">2 years</span>
                        <span className="rounded-full bg-[#EAE6F4] px-3 py-1 text-xs text-[#766A9D]">10 Q&A</span>
                    </div>
                </div>

                {[
                    'How does the Node.js event loop work?',
                    'When would you choose cursor pagination?',
                    'How would you design a rate limiter?',
                ].map((q, i) => (
                    <div key={q} className="flex items-start justify-between gap-3 rounded-xl border border-[#EAE6F0] bg-white p-4 transition hover:border-[#BDB3D6]">
                        <p className="text-sm font-medium text-[#514D5E]">
                            <span className="mr-2 text-[#A69DB8]">0{i + 1}</span>{q}
                        </p>
                        <Sparkles className="h-4 w-4 shrink-0 text-[#9587BA]" />
                    </div>
                ))}
            </div>

            <div className="rounded-2xl bg-[#454451] p-6 text-white md:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-widest text-[#C9C0DF]">
                    AI concept explanation
                </span>
                <h3 className="mt-4 text-lg font-semibold">The event loop</h3>
                <p className="mt-3 text-sm leading-7 text-[#E1DEE9]">
                    Understand complex concepts with simple explanations, examples and code snippets tailored to your interview.
                </p>
                <pre className="mt-5 overflow-hidden rounded-xl bg-[#363541] p-4 text-xs leading-6 text-[#D7CDEB]">{`fs.readFile(path, (err, data) => {
  // callback runs later
});`}</pre>
                <div className="mt-5 flex items-center gap-2 text-xs text-[#D0C5E8]">
                    <Sparkles className="h-4 w-4" /> Powered by AI
                </div>
            </div>
        </div>
    </div>
);

const LandingPage = () => {
    useDocumentTitle();
    const { user } = useContext(UserContext);
    const navigate = useNavigate();
    const [authModal, setAuthModal] = useState(null);

    const handleCTA = () => (
        user ? navigate('/dashboard') : setAuthModal('signup')
    );

    return (
        <>
            <div className="relative isolate min-h-screen overflow-hidden bg-transparent text-[#454451]">
           {/* Full-page moving gradient background */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
            <div className="gradient-orb gradient-orb-one absolute left-[5%] top-[5%]" />
            <div className="gradient-orb gradient-orb-two absolute right-[5%] top-[35%]" />
    <div className="gradient-orb gradient-orb-three absolute bottom-[5%] left-[35%]" />
</div>


                {/* Navigation */}
                <header className="sticky top-0 z-40 border-b border-[#EAE7F0] bg-white/50 backdrop-blur-xl">
                    <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
                        <Logo />

                        <nav className="hidden items-center gap-10 text-sm font-medium text-[#777383] md:flex">
                            <a href="#features" className="transition hover:text-[#8B7DAE]">Features</a>
                            <a href="#how-it-works" className="transition hover:text-[#8B7DAE]">How it works</a>
                        </nav>

                        {user ? (
                            <div className="flex items-center gap-3">
                                <Link to="/dashboard" className="rounded-full bg-[#454451] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#625D70]">
                                    Dashboard
                                </Link>
                                <ProfileInfoCard />
                            </div>
                        ) : (
                            <div className="flex items-center gap-3">
                                <button onClick={() => setAuthModal('login')} className="px-3 py-2 text-sm font-medium text-[#625E6D] transition hover:text-[#9585B5]">
                                    Log in
                                </button>
                                <button onClick={() => setAuthModal('signup')} className="rounded-full bg-[#A69BBC] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#A69BBC]/20 transition hover:bg-[#8F83A9]">
                                    Get started
                                </button>
                            </div>
                        )}
                    </div>
                </header>

                <main className="relative z-10">
                    {/* Hero */}
                    <section className="relative bg-transparent">
                        <div className="pointer-events-none absolute -right-32 top-0 h-96 w-96 rounded-full bg-[#DCD5EA]/60 blur-3xl" />
                        <div className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-white/80 blur-3xl" />

                        <motion.div
                            initial="hidden"
                            animate="visible"
                            variants={{ visible: { transition: { staggerChildren: 0.12 } } }}
                            className="relative mx-auto max-w-5xl px-5 pb-12 pt-24 text-center sm:px-8 sm:pt-32"
                        >
                            <motion.span variants={fadeUp} className="inline-flex items-center gap-2 rounded-full border border-[#DDD6E9] bg-white/80 px-5 py-2 text-xs font-semibold tracking-wide text-[#81749E]">
                                <Sparkles className="h-4 w-4" />
                                YOUR AI-POWERED INTERVIEW PARTNER
                            </motion.span>

                            <motion.h1 variants={fadeUp} className="mx-auto mt-8 max-w-4xl text-5xl font-semibold leading-[1.1] tracking-tight text-[#454451] sm:text-7xl">
                                Your next big opportunity starts with
                                <span className="block font-normal italic text-[#988BB5]">being prepared.</span>
                            </motion.h1>

                            <motion.p variants={fadeUp} className="mx-auto mt-7 max-w-2xl text-base leading-8 text-[#777383] sm:text-lg">
                                Practice smarter, build confidence and walk into every interview knowing you're ready. Your personal AI interview preparation space.
                            </motion.p>

                            <motion.div variants={fadeUp} className="mt-9 flex flex-col items-center justify-center gap-4 sm:flex-row">
                                <button onClick={handleCTA} className="group inline-flex items-center gap-3 rounded-full bg-[#454451] px-8 py-4 text-sm font-semibold text-white shadow-xl shadow-[#454451]/20 transition hover:-translate-y-1 hover:bg-[#625D70]">
                                    Start practising
                                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                                </button>
                                <a href="#how-it-works" className="rounded-full border border-[#D5CFE1] bg-white/70 px-8 py-4 text-sm font-semibold text-[#625D70] transition hover:bg-white">
                                    Discover how it works
                                </a>
                            </motion.div>

                            <motion.div variants={fadeUp} className="mt-8 flex flex-wrap justify-center gap-x-7 gap-y-3 text-xs font-medium text-[#827C8F]">
                                {['Personalised questions', 'Instant AI feedback', 'Practice anywhere'].map((t) => (
                                    <span key={t} className="flex items-center gap-2">
                                        <CheckCircle2 className="h-4 w-4 text-[#9B8DBA]" /> {t}
                                    </span>
                                ))}
                            </motion.div>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 30 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, delay: 0.35 }}
                            className="relative px-5 pb-24 sm:px-8"
                        >
                            <ProductPreview />
                        </motion.div>
                    </section>

                    {/* Features */}
                    <section id="features" className="scroll-mt-20 bg-[#454451] py-24 text-white sm:py-28">
                        <div className="mx-auto max-w-7xl px-5 sm:px-8">
                            <div className="mb-16 grid gap-6 md:grid-cols-2 md:items-end">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#C8BFDC]">
                                        Everything you need
                                    </p>
                                    <h2 className="mt-5 max-w-lg text-4xl font-semibold leading-tight sm:text-5xl">
                                        Optimising talent.
                                        <span className="block font-normal italic text-[#C5B8DE]">Maximising growth.</span>
                                    </h2>
                                </div>
                                <p className="max-w-md text-sm leading-7 text-[#D0CDD8] md:justify-self-end">
                                    A smarter way to prepare for your future. Explore tools designed to help you learn, practise and perform at your best.
                                </p>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {APP_FEATURES.map((feature, index) => {
                                    const Icon = FEATURE_ICONS[feature.id] || BookOpenCheck;
                                    return (
                                        <motion.div
                                            key={feature.id}
                                            initial={{ opacity: 0, y: 18 }}
                                            whileInView={{ opacity: 1, y: 0 }}
                                            viewport={{ once: true }}
                                            transition={{ delay: index * 0.07 }}
                                            className="group rounded-2xl border border-white/10 bg-[#F4F2F8] p-7 text-[#454451] transition duration-300 hover:-translate-y-2 hover:shadow-2xl hover:shadow-black/20"
                                        >
                                            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6E0F0] text-[#84759F] transition group-hover:bg-[#DAD1EA]">
                                                <Icon className="h-5 w-5" />
                                            </span>
                                            <h3 className="mt-6 text-lg font-semibold">{feature.title}</h3>
                                            <p className="mt-3 text-sm leading-7 text-[#777383]">{feature.description}</p>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    {/* How it works */}
                    <section id="how-it-works" className="scroll-mt-20 bg-transparent py-24 sm:py-28">
                        <div className="mx-auto max-w-7xl px-5 sm:px-8">
                            <div className="grid gap-12 md:grid-cols-2 md:items-center">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#9386AE]">
                                        A simple journey
                                    </p>
                                    <h2 className="mt-5 text-4xl font-semibold leading-tight text-[#454451] sm:text-5xl">
                                        From practice
                                        <span className="block font-normal italic text-[#9C90B7]">to confidence.</span>
                                    </h2>
                                    <p className="mt-6 max-w-md text-sm leading-8 text-[#777383]">
                                        Your interview journey doesn't have to feel overwhelming. Take it one step at a time with guidance at every stage.
                                    </p>
                                </div>

                                <ol className="space-y-5">
                                    {STEPS.map((step, i) => (
                                        <li key={step.title} className="flex gap-5 rounded-2xl border border-[#E5E0ED] bg-white p-6 shadow-sm transition hover:shadow-md">
                                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EAE5F2] text-lg font-semibold text-[#887BA5]">
                                                0{i + 1}
                                            </span>
                                            <div>
                                                <h3 className="font-semibold text-[#454451]">{step.title}</h3>
                                                <p className="mt-2 text-sm leading-7 text-[#858091]">{step.text}</p>
                                            </div>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        </div>
                    </section>

                    {/* Final CTA */}
                   <section className="bg-transparent px-5 py-24 sm:px-8">
                        <div className="mx-auto max-w-6xl rounded-3xl bg-[#454451] px-7 py-16 text-center text-white sm:px-16 sm:py-20">
                            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#C8BFDC]">
                                Your future is waiting
                            </p>
                            <h2 className="mx-auto mt-5 max-w-2xl text-4xl font-semibold leading-tight sm:text-5xl">
                                Make your next interview your best one yet.
                            </h2>
                            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[#D0CDD8]">
                                Take the first step towards becoming the candidate you want to be.
                            </p>
                            <button onClick={handleCTA} className="mt-9 inline-flex items-center gap-3 rounded-full bg-[#C9C0DB] px-8 py-4 text-sm font-semibold text-[#454451] transition hover:-translate-y-1 hover:bg-white">
                                {user ? 'Go to dashboard' : 'Get started'}
                                <ArrowRight className="h-4 w-4" />
                            </button>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer className="relative z-10 border-t border-[#EAE7F0] bg-white/70">
                    <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row sm:px-8">
                        <Logo />
                        <p className="text-xs text-[#918C9D]">
                            © {new Date().getFullYear()} ProPrep AI. All rights reserved.
                        </p>
                    </div>
                </footer>
            </div>

            <Modal
                isOpen={authModal !== null}
                onClose={() => setAuthModal(null)}
                hideHeader
                title={authModal === 'signup' ? 'Create account' : 'Log in'}
            >
                {authModal === 'login' && <Login setCurrentPage={setAuthModal} />}
                {authModal === 'signup' && <Signup setCurrentPage={setAuthModal} />}
            </Modal>
        </>
    );
};

export default LandingPage;