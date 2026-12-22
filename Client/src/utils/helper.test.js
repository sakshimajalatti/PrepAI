import { describe, expect, it } from 'vitest';
import { getInitials, validateEmail } from './helper';

describe('validateEmail', () => {
    it.each(['a@b.co', 'John.Doe@Example.COM'])('accepts %s', (email) => {
        expect(validateEmail(email)).toBe(true);
    });

    it.each(['', 'plain', 'a@b', 'a b@c.de', '@b.co'])('rejects %p', (email) => {
        expect(validateEmail(email)).toBe(false);
    });
});

describe('getInitials', () => {
    it('uses the first letters of the first two words', () => {
        expect(getInitials('frontend developer role')).toBe('FD');
    });

    it('handles empty input', () => {
        expect(getInitials('')).toBe('');
        expect(getInitials(undefined)).toBe('');
    });
});
