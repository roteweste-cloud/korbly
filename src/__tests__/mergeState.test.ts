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
});
