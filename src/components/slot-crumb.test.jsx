import { describe, test, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import SlotCrumb from './slot-crumb';

// Couleur des puces de la vue ligne (cf. docs/line-view-spec.md) : toute puce dépliée a le bleu du créneau filtré.
afterEach(() => cleanup());

const colorOf = (props) => {
    render(<SlotCrumb id="x" label="x" count={0} {...props} />);
    return [...screen.getByTestId('around-crumb-x').classList].find(c => /^bg-(blue|gray)-\d+$/.test(c));
};

describe('SlotCrumb — couleur', () => {
    test('créneau filtré, puce dépliée, puce neutre (toujours dépliée) : même bleu', () => {
        const filtered = colorOf({ filtered: true });
        cleanup();
        const open = colorOf({ open: true });
        cleanup();
        const neutral = colorOf({ collapsible: false });
        expect(filtered).toBe('bg-blue-200');
        expect(open).toBe(filtered);
        expect(neutral).toBe(filtered);
    });

    test('puce repliée : grise', () => {
        expect(colorOf({ open: false })).toBe('bg-gray-100');
    });
});
