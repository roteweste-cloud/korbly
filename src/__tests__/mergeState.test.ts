import { describe, expect, it } from 'vitest';
import { createDefaultCategories } from '../data/defaultCategories';
import { mergeRoomLists } from '../store/mergeState';
import type { ShoppingList } from '../types/shopping';

describe('mergeRoomLists', () => {
  it('bewahrt gleichzeitiges Abhaken verschiedener Artikel auf zwei Geräten', () => {
    const baseList: ShoppingList = {
      id: 'l1',
      name: 'Supermarkt',
      icon: '🛒',
      categories: createDefaultCategories(100),
      recentItems: [],
      updatedAt: 100,
      items: [
        {
          id: 'i1',
          name: 'Äpfel',
          quantity: 4,
          unit: '×',
          categoryId: 'produce',
          icon: '🍎',
          order: 0,
          checked: false,
          updatedAt: 100,
        },
        {
          id: 'i2',
          name: 'Milch',
          quantity: 2,
          unit: 'L',
          categoryId: 'dairy',
          icon: '🥛',
          order: 0,
          checked: false,
          updatedAt: 100,
        },
      ],
    };

    // Gerät A hakt Äpfel ab
    const deviceA: ShoppingList[] = [
      {
        ...baseList,
        updatedAt: 200,
        items: [
          { ...baseList.items[0], checked: true, checkedAt: 200, updatedAt: 200 },
          baseList.items[1],
        ],
      },
    ];

    // Gerät B hakt Milch ab
    const deviceB: ShoppingList[] = [
      {
        ...baseList,
        updatedAt: 250,
        items: [
          baseList.items[0],
          { ...baseList.items[1], checked: true, checkedAt: 250, updatedAt: 250 },
        ],
      },
    ];

    const merged = mergeRoomLists(deviceA, deviceB);
    expect(merged[0].items.find((i) => i.id === 'i1')?.checked).toBe(true);
    expect(merged[0].items.find((i) => i.id === 'i2')?.checked).toBe(true);
  });

  it('fasst offline von zwei Personen angelegte Varianten (Paprika + Paprikas) beim Sync idempotent zusammen', () => {
    const base = {
      id: 'l1',
      name: 'Edeka',
      icon: '🛒',
      categories: createDefaultCategories(100),
      recentItems: [],
      updatedAt: 200,
    };
    const personA: ShoppingList[] = [
      {
        ...base,
        items: [
          {
            id: 'a1',
            name: 'Paprika',
            quantity: 1,
            unit: '×',
            categoryId: 'produce',
            icon: '🫑',
            order: 0,
            checked: false,
            updatedAt: 150,
          },
        ],
      },
    ];
    const personB: ShoppingList[] = [
      {
        ...base,
        items: [
          {
            id: 'b1',
            name: 'Paprikas',
            quantity: 2,
            unit: '×',
            categoryId: 'produce',
            icon: '🫑',
            order: 1,
            checked: false,
            updatedAt: 180,
          },
        ],
      },
    ];

    const once = mergeRoomLists(personA, personB);
    const openOnce = once[0].items.filter((i) => !i.deletedAt);
    expect(openOnce).toHaveLength(1);
    expect(openOnce[0]).toMatchObject({ id: 'a1', name: 'Paprikas', quantity: 3, unit: '×' });

    const twice = mergeRoomLists(once, personB);
    const openTwice = twice[0].items.filter((i) => !i.deletedAt);
    expect(openTwice).toHaveLength(1);
    expect(openTwice[0].quantity).toBe(3);
  });
});
