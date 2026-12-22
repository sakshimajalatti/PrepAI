import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ErrorBoundary from './ErrorBoundary';

const Boom = () => {
    throw new Error('render failed');
};

describe('ErrorBoundary', () => {
    it('renders its children when nothing fails', () => {
        render(
            <ErrorBoundary>
                <p>all good</p>
            </ErrorBoundary>
        );
        expect(screen.getByText('all good')).toBeInTheDocument();
    });

    it('shows a fallback instead of a blank page when a child crashes', () => {
        // React logs caught render errors to console.error; silence it for this test.
        vi.spyOn(console, 'error').mockImplementation(() => {});

        render(
            <ErrorBoundary>
                <Boom />
            </ErrorBoundary>
        );

        expect(screen.getByText('Something went wrong')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /back to home/i })).toBeInTheDocument();
    });
});
