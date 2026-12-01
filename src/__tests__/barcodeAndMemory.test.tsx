import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemTile } from '../components/ItemTile';
import { lookupBarcodeProduct, parseOffQuantity } from '../services/barcode/openFoodFacts';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ProductMemory, ShoppingItem } from '../types/shopping';

describe('Feature #12: Merk-Foto, Lieblingsmarke & EAN-Barcode-Scan', () => {
  beforeEach(() => {
    useShoppingStore.getState().resetDemoData();
    vi.restoreAllMocks();
  });

  it('parst typische OpenFoodFacts-Mengenangaben sauber auf Korbly-Einheiten', () => {
    expect(parseOffQuantity('500 g')).toEqual({ quantity: 500, unit: 'g' });
    expect(parseOffQuantity('1,5 L')).toEqual({ quantity: 1.5, unit: 'L' });
    expect(parseOffQuantity('250ml')).toEqual({ quantity: 250, unit: 'ml' });
    expect(parseOffQuantity('6 x 1,5 l')).toEqual({ quantity: 9, unit: 'L' });
    expect(parseOffQuantity(undefined)).toEqual({ quantity: 1, unit: '×' });
  });

  it('findet bekannte EANs sofort lokal offline ohne Netzwerkaufruf', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const memories: Record<string, ProductMemory> = {
      hafermilch: {
        canonicalKey: 'hafermilch',
        displayName: 'Hafermilch',
        preferredBrand: 'Oatly Barista',
        ean: '7394376616501',
        defaultQuantity: 2,
        defaultUnit: 'L',
        updatedAt: 1000,
      },
    };

    const result = await lookupBarcodeProduct('7394376616501', memories);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      found: true,
      source: 'local',
      name: 'Hafermilch',
      brand: 'Oatly Barista',
      quantity: 2,
      unit: 'L',
    });
  });

  it('fragt unbekannte EANs bei OpenFoodFacts ab und mappt Produktdaten', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 1,
          product: {
            product_name_de: 'Bio Passierte Tomaten',
            brands: 'Alnatura, Bio',
            quantity: '500 g',
            categories_tags: ['en:plant-based-foods', 'en:canned-foods'],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await lookupBarcodeProduct('4104420012345', {});
    expect(result.found).toBe(true);
    expect(result.source).toBe('openfoodfacts');
    expect(result.name).toBe('Bio Passierte Tomaten');
    expect(result.brand).toBe('Alnatura');
    expect(result.quantity).toBe(500);
    expect(result.unit).toBe('g');
  });

  it('Store-Integration: setProductMemory übernimmt Lieblingsmarke automatisch beim nächsten addItem', () => {
    const store = useShoppingStore.getState();
    store.setProductMemory('Frischkäse', {
      preferredBrand: 'Philadelphia Doppelrahm',
      ean: '7622210123456',
    });

    store.addItem({ name: 'Frischkäse', quantity: 1, unit: 'Becher' });
    const list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === store.activeListId)!;
    const item = list.items.find((i) => !i.deletedAt && i.name === 'Frischkäse')!;
    expect(item.note).toBe('Philadelphia Doppelrahm');
  });

  it('ItemTile rendert Merk-Foto-Button ohne verschachtelte Buttons und öffnet Foto getrennt vom Abhaken', () => {
    const onCheck = vi.fn();
    const onInspectMemory = vi.fn();
    const item: ShoppingItem = {
      id: 'it_1',
      name: 'Hafermilch',
      quantity: 2,
      unit: 'L',
      categoryId: 'dairy',
      icon: '🥛',
      order: 0,
      checked: false,
      updatedAt: 1,
    };
    const memory: ProductMemory = {
      canonicalKey: 'hafermilch',
      displayName: 'Hafermilch',
      photoDataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
      updatedAt: 1,
    };

    const { container } = render(
      <ItemTile
        item={item}
        categoryColor="#0284c7"
        layout="grid-3"
        memory={memory}
        onCheck={onCheck}
        onInspectMemory={onInspectMemory}
      />,
    );

    // Sicherstellen, dass kein <button> innerhalb eines anderen <button> verschachtelt ist
    expect(container.querySelectorAll('button button')).toHaveLength(0);

    const photoBtn = screen.getByRole('button', { name: /Merk-Foto von Hafermilch ansehen/i });
    fireEvent.click(photoBtn);
    expect(onInspectMemory).toHaveBeenCalledTimes(1);
    expect(onCheck).not.toHaveBeenCalled();

    const checkBtn = screen.getByRole('button', { name: /Hafermilch .* abhaken/i });
    fireEvent.click(checkBtn);
    expect(onCheck).toHaveBeenCalledWith('it_1');
  });
});
