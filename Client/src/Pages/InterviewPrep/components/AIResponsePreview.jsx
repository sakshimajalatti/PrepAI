import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import c from 'react-syntax-highlighter/dist/esm/languages/prism/c';
import cpp from 'react-syntax-highlighter/dist/esm/languages/prism/cpp';
import csharp from 'react-syntax-highlighter/dist/esm/languages/prism/csharp';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import docker from 'react-syntax-highlighter/dist/esm/languages/prism/docker';
import go from 'react-syntax-highlighter/dist/esm/languages/prism/go';
import java from 'react-syntax-highlighter/dist/esm/languages/prism/java';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx';
import kotlin from 'react-syntax-highlighter/dist/esm/languages/prism/kotlin';
import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup';
import php from 'react-syntax-highlighter/dist/esm/languages/prism/php';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import ruby from 'react-syntax-highlighter/dist/esm/languages/prism/ruby';
import rust from 'react-syntax-highlighter/dist/esm/languages/prism/rust';
import sql from 'react-syntax-highlighter/dist/esm/languages/prism/sql';
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import { useTranslation } from '../../../i18n/useTranslation';

/*
 * BUNDLE SIZE: the full Prism build ships ~300 languages (~800 kB). The
 * "light" build ships none, and we register only the languages interview
 * answers actually use. Unknown languages still render, just without colours.
 */
const LANGUAGES = {
    bash, sh: bash, shell: bash, c, cpp, csharp, cs: csharp, css, docker, dockerfile: docker, go, java,
    javascript, js: javascript, json, jsx, kotlin, markup, html: markup, xml: markup, php, python, py: python,
    ruby, rust, sql, tsx, typescript, ts: typescript, yaml, yml: yaml,
};
Object.entries(LANGUAGES).forEach(([name, grammar]) => SyntaxHighlighter.registerLanguage(name, grammar));

// --- Self-contained SVG Icons (replaces react-icons) ---
const CopyIcon = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
    </svg>
);
const CheckIcon = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <polyline points="20 6 9 17 4 12"></polyline>
    </svg>
);
const CodeIcon = (props) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
        <polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline>
    </svg>
);

const AIResponsePreview = ({ content }) => {
    if (!content) return null;

    return (
        <div className='prose prose-slate prose-sm max-w-none sm:prose-base prose-p:leading-relaxed prose-headings:font-semibold prose-headings:text-slate-900 prose-a:text-brand-600 prose-code:before:content-none prose-code:after:content-none prose-pre:bg-transparent prose-pre:p-0'>
            <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                    code({ className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || "");
                        const language = match ? match[1] : "";
                        return match ? (
                            <CodeBlock code={String(children).replace(/\n$/, '')} language={language} />
                        ) : (
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] font-medium text-slate-800" {...props}>{children}</code>
                        );
                    },
                    // FIX: Corrected `ref` to `href` in anchor tag
                    a({ children, href }) {
                        return <a href={href} className='text-brand-600 hover:underline' target="_blank" rel="noopener noreferrer">{children}</a>
                    },
                    // FIX: `td` was incorrectly rendering a `thead` tag
                    td({children}) {
                        return <td className='px-3 py-2 whitespace-nowrap text-sm'>{children}</td>
                    },
                    // FIX: `table` was rendering `className` instead of `children`
                    table({children}) {
                        return (
                            <div className='overflow-x-auto my-4 border border-gray-200 rounded-lg'>
                                <table className='min-w-full divide-y divide-gray-200'>{children}</table>
                            </div>
                        );
                    }
                }}
            >
                {content}
            </ReactMarkdown>
        </div>
    );
};

function CodeBlock({ code, language }) {
    const [copied, setCopied] = useState(false);
    const { t } = useTranslation();

    const copyCode = () => {
        navigator.clipboard?.writeText(code).catch(() => {});
        setCopied(true);
        // FIX: Increased timeout for better UX
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className='not-prose relative my-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-sm'>
            <div className='flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-1.5'>
                <div className='flex items-center gap-2'>
                    <CodeIcon className='text-gray-500' />
                    <span className='text-xs font-semibold text-gray-600 uppercase'>{language || 'Code'}</span>
                </div>
                <button type="button" onClick={copyCode} className='text-slate-500 hover:text-slate-800' aria-label={copied ? t('session.copied') : t('session.copyCode')}>
                    {copied ? <CheckIcon className="text-green-600" /> : <CopyIcon />}
                </button>
            </div>
            <SyntaxHighlighter
                language={language}
                style={oneLight}
                customStyle={{ fontSize: '13px', margin: 0, padding: '1rem', backgroundColor: 'transparent' }}
                wrapLines={true}
                wrapLongLines={true}
            >
                {code}
            </SyntaxHighlighter>
        </div>
    );
}

export default AIResponsePreview;