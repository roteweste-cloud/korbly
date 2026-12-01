import { describe, expect, it } from 'vitest';
import type { ParsedItem } from '../types/shopping';
import {
  prepareRecipeItemsForShopping,
  roundRecipeItemToRetailPack,
} from '../utils/packageRounding';

function makeItem(name: string, quantity: number, unit: string, isPantryStaple = false): ParsedItem {
  return {
    name,
    quantity,
    unit,
    categoryId: 'other',
    icon: '📦',
    isPantryStaple,
  };
}

describe('packageRounding — Supermarkt-Packungsgrößen-Rundung', () => {
  it('rundet kleine Rezeptmengen auf reale deutsche Handelsgrößen', () => {
    expect(roundRecipeItemToRetailPack(makeItem('Milch', 80, 'ml'))).toMatchObject({
      quantity: 1,
      unit: 'L',
      roundedFrom: '80 ml',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Milch', 1200, 'ml'))).toMatchObject({
      quantity: 2,
      unit: 'L',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Hackfleisch', 100, 'g'))).toMatchObject({
      quantity: 500,
      unit: 'g',
      roundedFrom: '100 g',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Hackfleisch', 600, 'g'))).toMatchObject({
      quantity: 1,
      unit: 'kg',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Butter', 40, 'g'))).toMatchObject({
      quantity: 250,
      unit: 'g',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Schlagsahne', 50, 'ml'))).toMatchObject({
      quantity: 200,
      unit: 'ml',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Eier', 2, '×'))).toMatchObject({
      quantity: 6,
      unit: '×',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Eier', 8, '×'))).toMatchObject({
      quantity: 10,
      unit: '×',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Petersilie', 0.5, 'Bund'))).toMatchObject({
      quantity: 1,
      unit: 'Bund',
    });
    expect(roundRecipeItemToRetailPack(makeItem('Knoblauch', 2, 'Zehe'))).toMatchObject({
      quantity: 1,
      unit: '×',
    });
  });

  it('fasst identische Zutaten innerhalb desselben Rezepts vor dem Runden zusammen', () => {
    const items = [
      makeItem('Milch', 80, 'ml'),
      makeItem('Milch', 120, 'ml'),
      makeItem('Salz', 1, 'Prise', true),
    ];
    const prepared = prepareRecipeItemsForShopping(items, { roundToRetailPacks: true });
    expect(prepared).toHaveLength(2);
    expect(prepared[0]).toMatchObject({
      name: 'Milch',
      quantity: 1,
      unit: 'L',
      roundedFrom: '200 ml',
    });
    expect(prepared[1]).toMatchObject({
      name: 'Salz',
      quantity: 1,
      unit: 'Prise',
      isPantryStaple: true,
    });
  });
});
