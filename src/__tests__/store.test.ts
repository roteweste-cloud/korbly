import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultCategories } from '../data/defaultCategories';
import { useShoppingStore } from '../store/useShoppingStore';
import type { ShoppingList } from '../types/shopping';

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

    const spaghetti = activeAfterReorder.items.find((i) => i.name === 'Spaghetti')!;
    expect(spaghetti.categoryId).toBe('pantry');
    useShoppingStore.getState().moveItem(spaghetti.id, 'dairy');

    const afterMove = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    expect(afterMove.items.find((i) => i.id === spaghetti.id)?.categoryId).toBe('dairy');
  });

  it('merkt sich neu zugeteilte Kategorien dauerhaft (inkl. eigener Kategorien)', () => {
    const store = useShoppingStore.getState();
    const customCatId = store.addCustomCategory('Bio-Markt', '🌱', '#16a34a');

    store.addItem({ name: 'Tofu', quantity: 1, unit: 'Pkg' });
    let list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    const tofu = list.items.find((i) => i.name === 'Tofu')!;
    expect(tofu.categoryId).toBe('dairy');

    // Kategorie auf die neue eigene Kategorie umstellen
    useShoppingStore.getState().updateItem(tofu.id, { categoryId: customCatId });
    useShoppingStore.getState().deleteItem(tofu.id);

    // Beim erneuten Hinzufügen (auch ohne explizite Kategorie) muss Tofu in "Bio-Markt" landen!
    useShoppingStore.getState().addItem({ name: 'Tofu', quantity: 2, unit: 'Pkg' });
    list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    const readdedTofu = list.items.find((i) => !i.deletedAt && i.name === 'Tofu')!;
    expect(readdedTofu.categoryId).toBe(customCatId);

    // Kategorie umbenennen & löschen verschiebt Artikel sauber nach "other"
    useShoppingStore.getState().renameCategory(customCatId, 'Spezialitäten');
    list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    expect(list.categories.find((c) => c.id === customCatId)?.name).toBe('Spezialitäten');

    useShoppingStore.getState().deleteCategory(customCatId);
    list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;
    expect(list.items.find((i) => i.id === readdedTofu.id)?.categoryId).toBe('other');
  });

  it('ersetzt unberührte Demodaten beim Sync-Beitritt durch echte Remote-Listen', () => {
    const remoteList: ShoppingList = {
      id: 'remote_list_1',
      name: 'Familien-Einkauf',
      icon: '🏡',
      categories: createDefaultCategories(500),
      items: [
        {
          id: 'rem_1',
          name: 'Kaffeebohnen',
          quantity: 1,
          unit: 'Pkg',
          categoryId: 'drinks',
          icon: '☕',
          order: 0,
          checked: false,
          updatedAt: 500,
        },
      ],
      recentItems: [],
      updatedAt: 500,
    };

    useShoppingStore.getState().replaceWithRemoteLists([remoteList], 3);
    const state = useShoppingStore.getState();
    expect(state.lists.filter((l) => !l.deletedAt)).toHaveLength(1);
    expect(state.lists[0].id).toBe('remote_list_1');
    expect(state.activeListId).toBe('remote_list_1');
  });

  it('addiert gleiche offene Artikel intelligent auf (inkl. Einheitenumrechnung & Singular/Plural)', () => {
    const store = useShoppingStore.getState();
    store.addItem({ name: 'Bananen', quantity: 3, unit: '×', categoryId: 'produce' });
    store.addItem({ name: 'Banane', quantity: 2, unit: '×', categoryId: 'produce' });
    store.addItem({ name: 'Milch', quantity: 2, unit: 'L', categoryId: 'dairy' });
    store.addItem({ name: 'Vollmilch', quantity: 1, unit: 'L', categoryId: 'dairy' });
    store.addItem({ name: 'Hackfleisch', quantity: 500, unit: 'g', categoryId: 'meat' });
    store.addItem({ name: 'Hackfleisch', quantity: 500, unit: 'g', categoryId: 'meat' });

    const list = useShoppingStore
      .getState()
      .lists.find((l) => l.id === useShoppingStore.getState().activeListId)!;

    const bananas = list.items.filter((i) => !i.deletedAt && i.name === 'Bananen');
    expect(bananas).toHaveLength(1);
    expect(bananas[0].quantity).toBe(5);

    const milk = list.items.filter((i) => !i.deletedAt && i.name === 'Milch');
    expect(milk).toHaveLength(1);
    expect(milk[0]).toMatchObject({ quantity: 3, unit: 'L' });

    const meat = list.items.filter((i) => !i.deletedAt && i.name === 'Hackfleisch');
    expect(meat).toHaveLength(1);
    expect(meat[0]).toMatchObject({ quantity: 1, unit: 'kg' });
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

    useShoppingStore.getState().reorderCategories('meat', 'produce');
    const list2Id = useShoppingStore.getState().createList('Aldi', '🛒', list1Id);
    const list2 = useShoppingStore.getState().lists.find((l) => l.id === list2Id)!;
    expect(list2.items).toHaveLength(0);
    expect([...list2.categories].sort((a, b) => a.order - b.order)[0].id).toBe('meat');
  });
});
