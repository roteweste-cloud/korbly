import { beforeEach, describe, expect, it } from 'vitest';
import { useShoppingStore } from '../store/useShoppingStore';

describe('useShoppingStore', () => {
  beforeEach(() => {
    useShoppingStore.getState().resetDemoData();
  });

  it('speichert umgeordnete Kategorien und verschiebt Artikel innerhalb und zwischen Kategorien', () => {
    const store = useShoppingStore.getState();
    store.reorderCategories('meat', 'produce');

    const activeAfterReorder = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    const sortedCats = [...activeAfterReorder.categories].sort((a, b) => a.order - b.order);
    expect(sortedCats[0].id).toBe('meat');

    // Artikel aus Vorrat ("Spaghetti") in "dairy" verschieben
    const spaghetti = activeAfterReorder.items.find((i) => i.name === 'Spaghetti')!;
    expect(spaghetti.categoryId).toBe('pantry');
    useShoppingStore.getState().moveItem(spaghetti.id, 'dairy');

    const afterMove = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    expect(afterMove.items.find((i) => i.id === spaghetti.id)?.categoryId).toBe('dairy');
  });

  it('addiert gleiche offene Artikel intelligent auf statt Duplikate anzulegen', () => {
    const store = useShoppingStore.getState();
    store.addItem({ name: 'Bananen', quantity: 3, unit: '×', categoryId: 'produce' });
    store.addItem({ name: 'Bananen', quantity: 2, unit: '×', categoryId: 'produce' });

    const list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    const bananas = list.items.filter((i) => !i.deletedAt && i.name === 'Bananen');
    expect(bananas).toHaveLength(1);
    expect(bananas[0].quantity).toBe(5);
  });

  it('unterstützt 1-Tap-Abhaken mit Undo sowie getrennte Listen', () => {
    const store = useShoppingStore.getState();
    const list1Id = store.activeListId;
    const apple = store.lists[0].items.find((i) => i.name === 'Äpfel')!;

    store.toggleCheckItem(apple.id);
    let current = useShoppingStore.getState().lists.find((l) => l.id === list1Id)!;
    expect(current.items.find((i) => i.id === apple.id)?.checked).toBe(true);

    useShoppingStore.getState().undoLastAction();
    current = useShoppingStore.getState().lists.find((l) => l.id === list1Id)!;
    expect(current.items.find((i) => i.id === apple.id)?.checked).toBe(false);

    // Zweite Liste mit kopiertem Laufweg erstellen
    useShoppingStore.getState().reorderCategories('meat', 'produce');
    const list2Id = useShoppingStore.getState().createList('Aldi', '🛒', list1Id);
    const list2 = useShoppingStore.getState().lists.find((l) => l.id === list2Id)!;
    expect(list2.items).toHaveLength(0);
    expect([...list2.categories].sort((a, b) => a.order - b.order)[0].id).toBe('meat');
  });
});
