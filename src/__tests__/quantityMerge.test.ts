import { describe, expect, it } from 'vitest';
import type { ShoppingItem } from '../types/shopping';
import {
  combineQuantities,
  findMergeableOpenItemIndex,
  getCanonicalProductKey,
  normalizeUnitCanonical,
} from '../utils/quantityMerge';

describe('quantityMerge — Intelligentes Addieren', () => {
  it('normalisiert Einheiten-Schreibweisen kanonisch', () => {
    expect(normalizeUnitCanonical('liter')).toBe('L');
    expect(normalizeUnitCanonical('l')).toBe('L');
    expect(normalizeUnitCanonical('gr')).toBe('g');
    expect(normalizeUnitCanonical('Kilo')).toBe('kg');
    expect(normalizeUnitCanonical('stk')).toBe('×');
    expect(normalizeUnitCanonical('')).toBe('×');
  });

  it('addiert gleiche und konvertierbare Einheiten intelligent (L/ml, kg/g, ×/Container)', () => {
    expect(combineQuantities(2, 'L', 1, 'L', 'Milch')).toEqual({ quantity: 3, unit: 'L' });
    expect(combineQuantities(1, 'L', 500, 'ml', 'Milch')).toEqual({ quantity: 1.5, unit: 'L' });
    expect(combineQuantities(500, 'ml', 500, 'ml', 'Milch')).toEqual({ quantity: 1, unit: 'L' });
    expect(combineQuantities(500, 'g', 500, 'g', 'Hackfleisch')).toEqual({
      quantity: 1,
      unit: 'kg',
    });
    expect(combineQuantities(1, 'kg', 500, 'g', 'Kartoffeln')).toEqual({
      quantity: 1.5,
      unit: 'kg',
    });
    expect(combineQuantities(2, 'L', 1, '×', 'Milch')).toEqual({ quantity: 3, unit: 'L' });
    expect(combineQuantities(1, 'Dose', 1, '×', 'Mais')).toEqual({ quantity: 2, unit: 'Dose' });
    expect(combineQuantities(500, 'g', 2, '×', 'Äpfel')).toBeNull();
  });

  it('erkennt sichere Singular/Plural-Paare und schützt verschiedene Sorten', () => {
    expect(getCanonicalProductKey('Apfel')).toBe(getCanonicalProductKey('Äpfel'));
    expect(getCanonicalProductKey('Zwiebel')).toBe(getCanonicalProductKey('Zwiebeln'));
    expect(getCanonicalProductKey('Vollmilch')).toBe(getCanonicalProductKey('Milch'));
    expect(getCanonicalProductKey('Rinderhack')).toBe(getCanonicalProductKey('Rinderhackfleisch'));

    expect(getCanonicalProductKey('Hafermilch')).not.toBe(getCanonicalProductKey('Milch'));
    expect(getCanonicalProductKey('Rote Zwiebeln')).not.toBe(getCanonicalProductKey('Zwiebeln'));
    expect(getCanonicalProductKey('Süßkartoffeln')).not.toBe(getCanonicalProductKey('Kartoffeln'));
    expect(getCanonicalProductKey('Kirschtomaten')).not.toBe(getCanonicalProductKey('Tomaten'));
  });

  it('findet offene passende Artikel und ignoriert bereits abgehakte', () => {
    const items: ShoppingItem[] = [
      {
        id: '1',
        name: 'Milch',
        quantity: 2,
        unit: 'L',
        categoryId: 'dairy',
        icon: '🥛',
        order: 0,
        checked: true,
        updatedAt: 1,
      },
      {
        id: '2',
        name: 'Vollmilch',
        quantity: 2,
        unit: 'L',
        categoryId: 'dairy',
        icon: '🥛',
        order: 1,
        checked: false,
        updatedAt: 1,
      },
    ];
    const match = findMergeableOpenItemIndex(items, {
      name: 'Milch',
      quantity: 1,
      unit: 'L',
    });
    expect(match).toEqual({ index: 1, merged: { quantity: 3, unit: 'L' } });
  });
});
