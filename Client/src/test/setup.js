// Adds DOM matchers such as expect(el).toBeInTheDocument().
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
    cleanup(); // unmount rendered components between tests
    localStorage.clear();
});

// jsdom has no IntersectionObserver; framer-motion's `whileInView` needs one.
if (!globalThis.IntersectionObserver) {
    globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() { return []; }
    };
}
