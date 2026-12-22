import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowRight, BookOpenCheck, CheckCircle2, GraduationCap, ListChecks, Mic, Pin, Sparkles, Target,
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
    qa: Target, explain: Sparkles, pin: Pin, mcq: ListChecks, voice: Mic, study: GraduationCap,
};

const STEPS = [
    { title: 'Tell us the role', text: 'Target role, years of experience and the topics you want to focus on.' },
    { title: 'Practise your way', text: 'Q&A sessions, MCQ mock tests or a spoken mock interview: all generated for you.' },
    { title: 'Improve with feedback', text: 'Scores, explanations, ideal answers and a study plan for your weak spots.' },
];

const fadeUp = { hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } };

/** Static, illustrative preview of a session page (not live data). */
const ProductPreview = () => (
    <div className="mx-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10" aria-hidden="true">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <span className="h-3 w-3 rounded-full bg-slate-300" />
            <span className="h-3 w-3 rounded-full bg-slate-300" />
            <span className="h-3 w-3 rounded-full bg-slate-300" />
            <span className="ml-4 hidden rounded-md bg-white px-3 py-1 text-xs text-slate-400 ring-1 ring-slate-200 sm:block">/interview-prep/backend-developer</span>
        </div>
        <div className="grid gap-6 p-6 md:grid-cols-5 md:p-8">
            <div className="md:col-span-3">
                <div className="rounded-xl border border-slate-200 p-5">
                    <p className="text-lg font-bold text-slate-900">Backend Developer</p>
                    <p className="mt-1 text-sm text-slate-500">Node.js, MongoDB, System Design</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <span className="badge bg-slate-100 text-slate-700">2 years</span>
                        <span className="badge bg-brand-50 text-brand-700">10 Q&A</span>
                    </div>
                </div>
                {[
                    'How does the Node.js event loop handle I/O without blocking?',
                    'When would you choose cursor pagination over offset pagination?',
                    'Explain how you would design a rate limiter shared across servers.',
                ].map((q, i) => (
                    <div key={q} className={`mt-3 flex items-start justify-between gap-3 rounded-xl border p-4 ${i === 0 ? 'border-brand-200 bg-brand-50/40' : 'border-slate-200'}`}>
                        <p className="text-sm font-medium text-slate-800"><span className="mr-2 text-slate-400">Q{i + 1}</span>{q}</p>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-700"><Sparkles className="h-3.5 w-3.5" /> Explain</span>
                    </div>
                ))}
            </div>
            <div className="rounded-xl bg-slate-900 p-5 text-slate-100 md:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-300">Concept explanation</p>
                <p className="mt-2 font-semibold">The event loop</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Node runs your JavaScript on one thread. Slow work like disk and network I/O is handed to the operating system, and its callback is queued when it finishes...
                </p>
                <pre className="mt-4 overflow-hidden rounded-lg bg-slate-800 p-3 text-xs text-slate-300">{`fs.readFile(path, (err, data) => {
  // runs later, off the
  // critical path
});`}</pre>
            </div>
        </div>
    </div>
);

const LandingPage = () => {
    useDocumentTitle();
    const { user } = useContext(UserContext);
    const navigate = useNavigate();
    const [authModal, setAuthModal] = useState(null); // 'login' | 'signup' | null

    const handleCTA = () => (user ? navigate('/dashboard') : setAuthModal('signup'));

    return (
        <>
            <div className="min-h-screen bg-white">
                {/* Header */}
                <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
                        <Logo />
                        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
                            <a href="#features" className="hover:text-slate-900">Features</a>
                            <a href="#how-it-works" className="hover:text-slate-900">How it works</a>
                        </nav>
                        {user ? (
                            <div className="flex items-center gap-3">
                                <Link to="/dashboard" className="btn-primary hidden sm:inline-flex">Dashboard</Link>
                                <ProfileInfoCard />
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <button onClick={() => setAuthModal('login')} className="btn-ghost">Log in</button>
                                <button onClick={() => setAuthModal('signup')} className="btn-primary">Get started</button>
                            </div>
                        )}
                    </div>
                </header>

                <main>
                    {/* Hero */}
                    <section className="relative overflow-hidden">
                        <div className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-gradient-to-b from-brand-50 to-white" aria-hidden="true" />
                        <motion.div
                            initial="hidden"
                            animate="visible"
                            variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
                            className="mx-auto max-w-4xl px-4 pb-16 pt-20 text-center sm:px-6 sm:pt-24"
                        >
                            <motion.span variants={fadeUp} className="badge bg-white px-3 py-1 text-brand-700 shadow-sm ring-1 ring-brand-100">
                                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> AI-powered interview preparation
                            </motion.span>
                            <motion.h1 variants={fadeUp} className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
                                Walk into your next interview <span className="text-brand-600">prepared</span>
                            </motion.h1>
                            <motion.p variants={fadeUp} className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
                                Questions tailored to your role, MCQ mock tests and spoken mock interviews, with AI feedback that tells you exactly what to improve.
                            </motion.p>
                            <motion.div variants={fadeUp} className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                                <button onClick={handleCTA} className="btn-primary px-6 py-3 text-base">
                                    {user ? 'Go to dashboard' : 'Start practising'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <a href="#how-it-works" className="btn-secondary px-6 py-3 text-base">See how it works</a>
                            </motion.div>
                            <motion.ul variants={fadeUp} className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-500">
                                {['Tailored to your role', 'Instant AI feedback', 'Works in your browser'].map((t) => (
                                    <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />{t}</li>
                                ))}
                            </motion.ul>
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, y: 24 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.3 }}
                            className="px-4 pb-24 sm:px-6"
                        >
                            <ProductPreview />
                        </motion.div>
                    </section>

                    {/* Features */}
                    <section id="features" className="scroll-mt-16 border-t border-slate-100 bg-slate-50 py-24">
                        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                            <div className="mx-auto max-w-2xl text-center">
                                <p className="text-sm font-semibold text-brand-600">Everything in one place</p>
                                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Three ways to practise, one goal</h2>
                                <p className="mt-4 text-slate-600">Read, test and speak: the three skills every interview checks.</p>
                            </div>
                            {/* Always visible: content must never depend on a scroll-triggered animation firing. */}
                            <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {APP_FEATURES.map((feature) => {
                                    const Icon = FEATURE_ICONS[feature.id] || BookOpenCheck;
                                    return (
                                        <div key={feature.id} className="card p-6 transition-shadow hover:shadow-md">
                                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                                                <Icon className="h-5 w-5" aria-hidden="true" />
                                            </span>
                                            <h3 className="mt-5 text-base font-semibold text-slate-900">{feature.title}</h3>
                                            <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.description}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    {/* How it works */}
                    <section id="how-it-works" className="scroll-mt-16 py-24">
                        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
                            <div className="mx-auto max-w-2xl text-center">
                                <p className="text-sm font-semibold text-brand-600">How it works</p>
                                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">From zero to interview-ready in three steps</h2>
                            </div>
                            <ol className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
                                {STEPS.map((step, i) => (
                                    <li key={step.title} className="relative">
                                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                                        <h3 className="mt-5 text-base font-semibold text-slate-900">{step.title}</h3>
                                        <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
                                    </li>
                                ))}
                            </ol>
                        </div>
                    </section>

                    {/* CTA */}
                    <section className="px-4 pb-24 sm:px-6">
                        <div className="mx-auto max-w-5xl rounded-3xl bg-slate-900 px-6 py-16 text-center sm:px-12">
                            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Ready for your next interview?</h2>
                            <p className="mx-auto mt-4 max-w-xl text-slate-300">Create your first practice session in under a minute.</p>
                            <button onClick={handleCTA} className="mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-base font-semibold text-slate-900 transition-colors hover:bg-slate-100">
                                {user ? 'Go to dashboard' : 'Get started'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </section>
                </main>

                <footer className="border-t border-slate-200">
                    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
                        <Logo />
                        <p className="text-sm text-slate-500">© {new Date().getFullYear()} ProPrep AI. All rights reserved.</p>
                    </div>
                </footer>
            </div>

            <Modal isOpen={authModal !== null} onClose={() => setAuthModal(null)} hideHeader title={authModal === 'signup' ? 'Create account' : 'Log in'}>
                {authModal === 'login' && <Login setCurrentPage={setAuthModal} />}
                {authModal === 'signup' && <Signup setCurrentPage={setAuthModal} />}
            </Modal>
        </>
    );
};

export default LandingPage;
