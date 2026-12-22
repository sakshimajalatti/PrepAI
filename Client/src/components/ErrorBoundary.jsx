import React from 'react';

/**
 * ERROR BOUNDARY
 * Without it, ONE render error anywhere (e.g. `data.questions.map` on
 * undefined) unmounts the WHOLE React tree, and the user sees a blank white
 * page with no way out. An error boundary catches render errors below it and
 * shows a fallback UI instead.
 *
 * It has to be a class component: React exposes getDerivedStateFromError /
 * componentDidCatch only to classes. (Error boundaries do NOT catch errors in
 * event handlers or async code; those still need try/catch.)
 */
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        // In production you'd send this to an error tracker (e.g. self-hosted Sentry or GlitchTip).
        console.error('UI crashed:', error, info?.componentStack);
    }

    render() {
        if (!this.state.hasError) return this.props.children;

        return (
            <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-xl font-bold text-rose-600" aria-hidden="true">!</span>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Something went wrong</h1>
                <p className="max-w-md text-slate-500">An unexpected error occurred. Please reload the page. If it keeps happening, try again later.</p>
                <div className="mt-2 flex gap-3">
                    <button className="btn-secondary" onClick={() => window.location.reload()}>
                        Reload page
                    </button>
                    <button className="btn-primary" onClick={() => window.location.assign('/')}>
                        Back to home
                    </button>
                </div>
            </div>
        );
    }
}

export default ErrorBoundary;
