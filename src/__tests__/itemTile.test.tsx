import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ItemTile } from '../components/ItemTile';
import type { ShopLayout, ShoppingItem } from '../types/shopping';

function makeItem(quantity: number, unit: string, name = 'Baguette'): ShoppingItem {
  return {
    id: 't1',
    name,
    quantity,
    unit,
    categoryId: 'bakery',
    icon: '🥖',
    order: 0,
    checked: false,
    updatedAt: 1,
  };
}

describe('ItemTile — Mengen-Badge Hervorhebung (inkl. 1×)', () => {
  it.each<ShopLayout>(['grid-3', 'grid-2', 'compact-list'])(
    'stellt auch 1× im Layout %s mit kräftig farbigem Emerald-Hintergrund und niemals hellgrau dar',
    (layout) => {
      render(
        <ItemTile
          item={makeItem(1, '×', 'Baguette')}
          categoryColor="#d97706"
          layout={layout}
          onCheck={vi.fn()}
        />,
      );

      const badge = screen.getByText('1×');
      expect(badge.className).toContain('bg-emerald-600');
      expect(badge.className).toContain('text-white');
      expect(badge.className).not.toContain('bg-slate-100');
    },
  );

  it('stellt mehrfache Mengenangaben wie 3 L ebenfalls kontrastreich dar', () => {
    render(
      <ItemTile
        item={makeItem(3, 'L', 'Milch')}
        categoryColor="#0284c7"
        layout="grid-3"
        onCheck={vi.fn()}
      />,
    );

    const badge = screen.getByText('3 L');
    expect(badge.className).toContain('bg-emerald-600');
    expect(badge.className).toContain('text-white');
  });
});
