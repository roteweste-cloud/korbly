import { del, get, set } from 'idb-keyval';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { APP_CONFIG } from '../config/app';
import { createDefaultCategories } from '../data/defaultCategories';
import { normalizeItemName, resolveItemIcon } from '../data/itemIcons';
import { guessCategoryForItem } from '../data/productCatalog';
import { findMergeableOpenItemIndex, normalizeUnitCanonical } from '../utils/quantityMerge';
import type {
  AppMode,
  Category,
  GeminiConfig,
  ParsedItem,
  RecentItem,
  ShopLayout,
  ShoppingItem,
  ShoppingList,
  SyncConfig,
  ThemeMode,
  UndoEntry,
} from '../types/shopping';
import { mergeRoomLists } from './mergeState';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

// IndexedDB Storage mit automatischem Memory-Fallback für Tests / eingeschränkte Umgebungen
const memoryFallback = new Map<string, string>();
const hasIndexedDb = typeof indexedDB !== 'undefined';

const idbStorage: StateStorage = {
  getItem: async (name) => {
    if (!hasIndexedDb) return memoryFallback.get(name) ?? null;
    try {
      const value = await get<string>(name);
      return value ?? null;
    } catch {
      return memoryFallback.get(name) ?? null;
    }
  },
  setItem: async (name, value) => {
    memoryFallback.set(name, value);
    if (!hasIndexedDb) return;
    try {
      await set(name, value);
    } catch {
      // ignore storage quota errors gracefully
    }
  },
  removeItem: async (name) => {
    memoryFallback.delete(name);
    if (!hasIndexedDb) return;
    try {
      await del(name);
    } catch {
      // ignore
    }
  },
};

const STARTER_TIMESTAMP = 1;

function createStarterList(): ShoppingList {
  const categories = createDefaultCategories(STARTER_TIMESTAMP);
  const starterSpecs: Array<{
    name: string;
    quantity: number;
    unit: string;
    categoryId: string;
    note?: string;
  }> = [
    { name: 'Äpfel', quantity: 6, unit: '×', categoryId: 'produce', note: 'Elstar' },
    { name: 'Kartoffeln', quantity: 2, unit: 'kg', categoryId: 'produce', note: 'festkochend' },
    { name: 'Kirschtomaten', quantity: 500, unit: 'g', categoryId: 'produce' },
    { name: 'Baguette', quantity: 1, unit: '×', categoryId: 'bakery' },
    { name: 'Hafermilch', quantity: 2, unit: 'L', categoryId: 'dairy', note: 'Barista' },
    { name: 'Gouda', quantity: 250, unit: 'g', categoryId: 'dairy' },
    { name: 'Eier', quantity: 10, unit: '×', categoryId: 'dairy', note: 'Freiland' },
    { name: 'Hähnchenbrust', quantity: 400, unit: 'g', categoryId: 'meat' },
    { name: 'Spaghetti', quantity: 2, unit: 'Pkg', categoryId: 'pantry' },
  ];

  const items: ShoppingItem[] = starterSpecs.map((spec, idx) => {
    const cat = categories.find((c) => c.id === spec.categoryId);
    return {
      id: `starter_${idx + 1}`,
      name: spec.name,
      quantity: spec.quantity,
      unit: spec.unit,
      note: spec.note,
      categoryId: spec.categoryId,
      icon: resolveItemIcon(spec.name, cat?.icon ?? '📦'),
      order: idx,
      checked: false,
      updatedAt: STARTER_TIMESTAMP,
    };
  });

  return {
    id: 'list_default',
    name: APP_CONFIG.defaultListName,
    icon: APP_CONFIG.defaultListIcon,
    categories,
    items,
    recentItems: starterSpecs.slice(0, 5).map((s) => ({
      name: s.name,
      categoryId: s.categoryId,
      icon: resolveItemIcon(s.name, '📦'),
      defaultUnit: s.unit,
      useCount: 2,
      lastUsedAt: STARTER_TIMESTAMP,
    })),
    updatedAt: STARTER_TIMESTAMP,
  };
}

function isUntouchedStarterState(lists: ShoppingList[]): boolean {
  const active = lists.filter((l) => !l.deletedAt);
  return (
    active.length === 1 &&
    active[0].id === 'list_default' &&
    active[0].updatedAt <= STARTER_TIMESTAMP
  );
}

export interface AddItemInput {
  name: string;
  quantity?: number;
  unit?: string;
  note?: string;
  categoryId?: string;
  icon?: string;
  listId?: string;
}

export interface ShoppingState {
  lists: ShoppingList[];
  activeListId: string;
  mode: AppMode;
  shopLayout: ShopLayout;
  theme: ThemeMode;
  wakeLockEnabled: boolean;
  autoUpdateEnabled: boolean;
  customIcons: Record<string, string>;
  customCategories: Record<string, string>;
  customPantryStaples: string[];
  geminiConfig: GeminiConfig;
  syncConfig: SyncConfig;
  undoEntry: UndoEntry | null;
  hasHydrated: boolean;

  setHasHydrated: (val: boolean) => void;
  setMode: (mode: AppMode) => void;
  setShopLayout: (layout: ShopLayout) => void;
  setTheme: (theme: ThemeMode) => void;
  setWakeLockEnabled: (enabled: boolean) => void;
  setAutoUpdateEnabled: (enabled: boolean) => void;
  setGeminiConfig: (patch: Partial<GeminiConfig>) => void;
  setSyncConfig: (patch: Partial<SyncConfig>) => void;

  // Listen-Verwaltung
  setActiveList: (listId: string) => void;
  createList: (name: string, icon?: string, copyOrderFromListId?: string) => string;
  renameList: (listId: string, name: string, icon?: string) => void;
  deleteList: (listId: string) => void;
  copyCategoryOrder: (fromListId: string, toListId: string) => void;

  // Artikel-Verwaltung
  addItem: (input: AddItemInput) => void;
  addItemsBatch: (items: ParsedItem[], targetListId?: string) => number;
  updateItem: (itemId: string, patch: Partial<ShoppingItem>) => void;
  toggleCheckItem: (itemId: string) => void;
  deleteItem: (itemId: string) => void;
  clearCheckedItems: () => void;
  uncheckAllItems: () => void;
  undoLastAction: () => void;
  clearUndo: () => void;

  // Drag & Drop (Kategorien & Artikel)
  reorderCategories: (activeCatId: string, overCatId: string) => void;
  moveCategoryStep: (categoryId: string, direction: 'up' | 'down') => void;
  moveItem: (itemId: string, targetCategoryId: string, overItemId?: string) => void;
  addCustomCategory: (name: string, icon: string, color: string) => string;
  renameCategory: (categoryId: string, name: string, icon?: string, color?: string) => void;
  deleteCategory: (categoryId: string) => void;

  // Eigene Symbole, gelernte Kategorien & Vorrat
  setCustomIconOverride: (itemName: string, icon: string) => void;
  setCustomCategoryOverride: (itemName: string, categoryId: string) => void;
  addCustomPantryStaple: (name: string) => void;
  removeCustomPantryStaple: (name: string) => void;

  // Sync & Backup
  applyRemoteLists: (remoteLists: ShoppingList[], version?: number) => void;
  replaceWithRemoteLists: (remoteLists: ShoppingList[], version?: number) => void;
  exportBackupJson: () => string;
  importBackupJson: (jsonStr: string) => boolean;
  resetDemoData: () => void;
}

function updateActiveList(
  lists: ShoppingList[],
  targetListId: string,
  updater: (list: ShoppingList, now: number) => ShoppingList,
): ShoppingList[] {
  const now = Date.now();
  return lists.map((list) => (list.id === targetListId ? updater(list, now) : list));
}

function upsertRecent(recent: RecentItem[], item: { name: string; categoryId: string; icon: string; unit: string }, now: number): RecentItem[] {
  const norm = item.name.toLowerCase();
  const idx = recent.findIndex((r) => r.name.toLowerCase() === norm);
  const next = [...recent];
  if (idx >= 0) {
    next[idx] = {
      ...next[idx],
      categoryId: item.categoryId,
      icon: item.icon,
      defaultUnit: item.unit,
      useCount: next[idx].useCount + 1,
      lastUsedAt: now,
    };
  } else {
    next.unshift({
      name: item.name,
      categoryId: item.categoryId,
      icon: item.icon,
      defaultUnit: item.unit,
      useCount: 1,
      lastUsedAt: now,
    });
  }
  return next.sort((a, b) => b.lastUsedAt - a.lastUsedAt).slice(0, 50);
}

const initialStarter = createStarterList();

export const useShoppingStore = create<ShoppingState>()(
  persist(
    (setState, getState) => ({
      lists: [initialStarter],
      activeListId: initialStarter.id,
      mode: 'shop',
      shopLayout: 'grid-3',
      theme: 'system',
      wakeLockEnabled: true,
      autoUpdateEnabled: true,
      customIcons: {},
      customCategories: {},
      customPantryStaples: [],
      geminiConfig: {
        apiKey: '',
        model: 'gemini-2.5-flash',
        useForVoice: false,
      },
      syncConfig: {
        enabled: false,
        workerUrl: APP_CONFIG.defaultWorkerUrl,
        roomCode: '',
        token: '',
      },
      undoEntry: null,
      hasHydrated: false,

      setHasHydrated: (val) => setState({ hasHydrated: val }),
      setMode: (mode) => setState({ mode }),
      setShopLayout: (shopLayout) => setState({ shopLayout }),
      setTheme: (theme) => setState({ theme }),
      setWakeLockEnabled: (wakeLockEnabled) => setState({ wakeLockEnabled }),
      setAutoUpdateEnabled: (autoUpdateEnabled) => setState({ autoUpdateEnabled }),
      setGeminiConfig: (patch) =>
        setState((s) => ({ geminiConfig: { ...s.geminiConfig, ...patch } })),
      setSyncConfig: (patch) =>
        setState((s) => ({ syncConfig: { ...s.syncConfig, ...patch } })),

      setActiveList: (activeListId) => setState({ activeListId, undoEntry: null }),

      createList: (name, icon = '🛒', copyOrderFromListId) => {
        const now = Date.now();
        const trimmed = name.trim() || 'Neue Liste';
        const state = getState();
        const sourceList = state.lists.find((l) => l.id === copyOrderFromListId && !l.deletedAt);
        const categories = sourceList
          ? sourceList.categories
              .filter((c) => !c.deletedAt)
              .sort((a, b) => a.order - b.order)
              .map((c, idx) => ({ ...c, order: idx, updatedAt: now }))
          : createDefaultCategories(now);

        const newId = createId('list');
        const newList: ShoppingList = {
          id: newId,
          name: trimmed,
          icon,
          categories,
          items: [],
          recentItems: [],
          updatedAt: now,
        };
        setState((s) => ({
          lists: [...s.lists, newList],
          activeListId: newId,
          undoEntry: null,
        }));
        return newId;
      },

      renameList: (listId, name, icon) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        setState((s) => ({
          lists: updateActiveList(s.lists, listId, (list, now) => ({
            ...list,
            name: trimmed,
            icon: icon ?? list.icon,
            updatedAt: now,
          })),
        }));
      },

      deleteList: (listId) => {
        const now = Date.now();
        setState((s) => {
          const activeRemaining = s.lists.filter((l) => l.id !== listId && !l.deletedAt);
          if (activeRemaining.length === 0) return s; // Mindestens eine Liste behalten
          const lists = s.lists.map((l) =>
            l.id === listId ? { ...l, deletedAt: now, updatedAt: now } : l,
          );
          const nextActive =
            s.activeListId === listId ? activeRemaining[0].id : s.activeListId;
          return { lists, activeListId: nextActive, undoEntry: null };
        });
      },

      copyCategoryOrder: (fromListId, toListId) => {
        const state = getState();
        const source = state.lists.find((l) => l.id === fromListId);
        if (!source) return;
        const orderMap = new Map(
          source.categories
            .filter((c) => !c.deletedAt)
            .sort((a, b) => a.order - b.order)
            .map((c, idx) => [c.id, idx]),
        );
        setState((s) => ({
          lists: updateActiveList(s.lists, toListId, (list, now) => {
            const sorted = [...list.categories].sort((a, b) => {
              const oa = orderMap.get(a.id) ?? 999 + a.order;
              const ob = orderMap.get(b.id) ?? 999 + b.order;
              return oa - ob;
            });
            return {
              ...list,
              categories: sorted.map((c, idx) => ({ ...c, order: idx, updatedAt: now })),
              updatedAt: now,
            };
          }),
        }));
      },

      addItem: (input) => {
        const cleanName = input.name.trim();
        if (!cleanName) return;
        const state = getState();
        const targetId = input.listId || state.activeListId;
        const list = state.lists.find((l) => l.id === targetId);
        if (!list) return;

        const now = Date.now();
        const normName = normalizeItemName(cleanName);
        const learnedCatId =
          state.customCategories[cleanName.toLowerCase()] ?? state.customCategories[normName];
        const learnedValid =
          learnedCatId &&
          list.categories.some((c) => c.id === learnedCatId && !c.deletedAt);
        const categoryId = learnedValid
          ? learnedCatId
          : input.categoryId || guessCategoryForItem(cleanName, state.customCategories);
        const categoryExists = list.categories.some((c) => c.id === categoryId && !c.deletedAt);
        const finalCatId = categoryExists ? categoryId : 'other';
        const cat = list.categories.find((c) => c.id === finalCatId);
        const unit = normalizeUnitCanonical(input.unit);
        const quantity =
          typeof input.quantity === 'number' && Number.isFinite(input.quantity) && input.quantity > 0
            ? input.quantity
            : 1;
        const resolvedIcon =
          input.icon || resolveItemIcon(cleanName, cat?.icon ?? '📦', state.customIcons);

        setState((s) => ({
          lists: updateActiveList(s.lists, targetId, (curList) => {
            // Smart-Zusammenführung: Existierender offener Artikel wird über Einheiten & Singular/Plural hinweg aufaddiert
            const mergeMatch = findMergeableOpenItemIndex(curList.items, {
              name: cleanName,
              quantity,
              unit,
            });

            let nextItems: ShoppingItem[];
            if (mergeMatch) {
              nextItems = curList.items.map((it, idx) =>
                idx === mergeMatch.index
                  ? {
                      ...it,
                      quantity: mergeMatch.merged.quantity,
                      unit: mergeMatch.merged.unit,
                      note: input.note ? input.note : it.note,
                      updatedAt: now,
                    }
                  : it,
              );
            } else {
              const catItems = curList.items.filter(
                (it) => !it.deletedAt && it.categoryId === finalCatId,
              );
              const maxOrder = catItems.reduce((m, it) => Math.max(m, it.order), -1);
              const newItem: ShoppingItem = {
                id: createId('item'),
                name: cleanName,
                quantity,
                unit,
                note: input.note?.trim() || undefined,
                categoryId: finalCatId,
                icon: resolvedIcon,
                customIcon: Boolean(input.icon),
                order: maxOrder + 1,
                checked: false,
                updatedAt: now,
              };
              nextItems = [...curList.items, newItem];
            }

            return {
              ...curList,
              items: nextItems,
              recentItems: upsertRecent(
                curList.recentItems,
                { name: cleanName, categoryId: finalCatId, icon: resolvedIcon, unit },
                now,
              ),
              updatedAt: now,
            };
          }),
        }));
      },

      addItemsBatch: (items, targetListId) => {
        let count = 0;
        for (const item of items) {
          if (item.name.trim()) {
            getState().addItem({
              name: item.name,
              quantity: item.quantity,
              unit: item.unit,
              note: item.note,
              categoryId: item.categoryId,
              icon: item.icon,
              listId: targetListId,
            });
            count++;
          }
        }
        return count;
      },

      updateItem: (itemId, patch) => {
        const state = getState();
        const activeList = state.lists.find((l) => l.id === state.activeListId);
        const existingItem = activeList?.items.find((it) => it.id === itemId);
        const nextCustomCategories = { ...state.customCategories };
        if (existingItem && patch.categoryId) {
          const itemName = (patch.name ?? existingItem.name).trim();
          const norm = normalizeItemName(itemName);
          if (norm) nextCustomCategories[norm] = patch.categoryId;
          if (itemName.toLowerCase()) nextCustomCategories[itemName.toLowerCase()] = patch.categoryId;
        }

        setState({
          customCategories: nextCustomCategories,
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => ({
            ...list,
            items: list.items.map((it) => {
              if (it.id !== itemId) return it;
              const nextName = patch.name !== undefined ? patch.name : it.name;
              const nextCatId = patch.categoryId !== undefined ? patch.categoryId : it.categoryId;
              const cat = list.categories.find((c) => c.id === nextCatId);
              const nextIcon =
                patch.icon !== undefined
                  ? patch.icon
                  : patch.name !== undefined && !it.customIcon
                    ? resolveItemIcon(nextName, cat?.icon ?? '📦', state.customIcons)
                    : it.icon;

              return {
                ...it,
                ...patch,
                name: nextName,
                categoryId: nextCatId,
                icon: nextIcon,
                updatedAt: now,
              };
            }),
            recentItems:
              existingItem && patch.categoryId
                ? list.recentItems.map((r) =>
                    r.name.toLowerCase() === (patch.name ?? existingItem.name).trim().toLowerCase()
                      ? { ...r, categoryId: patch.categoryId! }
                      : r,
                  )
                : list.recentItems,
            updatedAt: now,
          })),
        });
      },

      toggleCheckItem: (itemId) => {
        const state = getState();
        const activeList = state.lists.find((l) => l.id === state.activeListId);
        const target = activeList?.items.find((i) => i.id === itemId && !i.deletedAt);
        if (!target || !activeList) return;

        const now = Date.now();
        const nextChecked = !target.checked;

        const undoEntry: UndoEntry = {
          type: 'check',
          listId: activeList.id,
          itemId: target.id,
          previousChecked: target.checked,
          previousCheckedAt: target.checkedAt,
          label: nextChecked
            ? `${target.name} abgehakt`
            : `${target.name} zurückgeholt`,
          createdAt: now,
        };

        setState({
          undoEntry,
          lists: updateActiveList(state.lists, activeList.id, (list) => ({
            ...list,
            items: list.items.map((it) =>
              it.id === itemId
                ? {
                    ...it,
                    checked: nextChecked,
                    checkedAt: nextChecked ? now : undefined,
                    updatedAt: now,
                  }
                : it,
            ),
            updatedAt: now,
          })),
        });
      },

      deleteItem: (itemId) => {
        const state = getState();
        const activeList = state.lists.find((l) => l.id === state.activeListId);
        const target = activeList?.items.find((i) => i.id === itemId && !i.deletedAt);
        if (!target || !activeList) return;

        const now = Date.now();
        const undoEntry: UndoEntry = {
          type: 'delete',
          listId: activeList.id,
          item: { ...target },
          label: `${target.name} entfernt`,
          createdAt: now,
        };

        setState({
          undoEntry,
          lists: updateActiveList(state.lists, activeList.id, (list) => ({
            ...list,
            items: list.items.map((it) =>
              it.id === itemId ? { ...it, deletedAt: now, updatedAt: now } : it,
            ),
            updatedAt: now,
          })),
        });
      },

      clearCheckedItems: () => {
        const state = getState();
        setState({
          undoEntry: null,
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => ({
            ...list,
            items: list.items.map((it) =>
              it.checked && !it.deletedAt ? { ...it, deletedAt: now, updatedAt: now } : it,
            ),
            updatedAt: now,
          })),
        });
      },

      uncheckAllItems: () => {
        const state = getState();
        setState({
          undoEntry: null,
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => ({
            ...list,
            items: list.items.map((it) =>
              it.checked && !it.deletedAt
                ? { ...it, checked: false, checkedAt: undefined, updatedAt: now }
                : it,
            ),
            updatedAt: now,
          })),
        });
      },

      undoLastAction: () => {
        const state = getState();
        const entry = state.undoEntry;
        if (!entry) return;

        setState({
          undoEntry: null,
          lists: updateActiveList(state.lists, entry.listId, (list, now) => {
            if (entry.type === 'check') {
              return {
                ...list,
                items: list.items.map((it) =>
                  it.id === entry.itemId
                    ? {
                        ...it,
                        checked: entry.previousChecked,
                        checkedAt: entry.previousCheckedAt,
                        updatedAt: now,
                      }
                    : it,
                ),
                updatedAt: now,
              };
            }
            return {
              ...list,
              items: list.items.map((it) =>
                it.id === entry.item.id
                  ? { ...entry.item, deletedAt: undefined, updatedAt: now }
                  : it,
              ),
              updatedAt: now,
            };
          }),
        });
      },

      clearUndo: () => setState({ undoEntry: null }),

      reorderCategories: (activeCatId, overCatId) => {
        if (activeCatId === overCatId) return;
        const state = getState();
        setState({
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => {
            const activeCats = list.categories
              .filter((c) => !c.deletedAt)
              .sort((a, b) => a.order - b.order);
            const oldIdx = activeCats.findIndex((c) => c.id === activeCatId);
            const newIdx = activeCats.findIndex((c) => c.id === overCatId);
            if (oldIdx < 0 || newIdx < 0) return list;

            const reordered = [...activeCats];
            const [moved] = reordered.splice(oldIdx, 1);
            reordered.splice(newIdx, 0, moved);

            const orderMap = new Map(reordered.map((c, i) => [c.id, i]));
            return {
              ...list,
              categories: list.categories.map((c) =>
                orderMap.has(c.id)
                  ? { ...c, order: orderMap.get(c.id)!, updatedAt: now }
                  : c,
              ),
              updatedAt: now,
            };
          }),
        });
      },

      moveCategoryStep: (categoryId, direction) => {
        const state = getState();
        const activeList = state.lists.find((l) => l.id === state.activeListId);
        if (!activeList) return;
        const sorted = activeList.categories
          .filter((c) => !c.deletedAt)
          .sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((c) => c.id === categoryId);
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return;
        getState().reorderCategories(categoryId, sorted[targetIdx].id);
      },

      moveItem: (itemId, targetCategoryId, overItemId) => {
        const state = getState();
        const curList = state.lists.find((l) => l.id === state.activeListId);
        const movingItemPre = curList?.items.find((it) => it.id === itemId && !it.deletedAt);
        const destValidPre = curList?.categories.some(
          (c) => c.id === targetCategoryId && !c.deletedAt,
        );
        const nextCustomCategories = { ...state.customCategories };
        if (movingItemPre && destValidPre && targetCategoryId !== movingItemPre.categoryId) {
          const norm = normalizeItemName(movingItemPre.name);
          if (norm) nextCustomCategories[norm] = targetCategoryId;
          nextCustomCategories[movingItemPre.name.toLowerCase()] = targetCategoryId;
        }

        setState({
          customCategories: nextCustomCategories,
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => {
            const moving = list.items.find((it) => it.id === itemId && !it.deletedAt);
            if (!moving) return list;

            const destCatExists = list.categories.some(
              (c) => c.id === targetCategoryId && !c.deletedAt,
            );
            const finalCatId = destCatExists ? targetCategoryId : moving.categoryId;

            // Alle offenen Items der Zielkategorie außer dem bewegten Item
            const destItems = list.items
              .filter(
                (it) =>
                  !it.deletedAt &&
                  it.id !== itemId &&
                  it.categoryId === finalCatId,
              )
              .sort((a, b) => a.order - b.order);

            let insertIndex = destItems.length;
            if (overItemId) {
              const overIdx = destItems.findIndex((it) => it.id === overItemId);
              if (overIdx >= 0) {
                // Wenn innerhalb derselben Kategorie nach unten gezogen wird, hinter overItem einfügen
                const wasSameCat = moving.categoryId === finalCatId;
                const oldIdx = wasSameCat
                  ? list.items
                      .filter((it) => !it.deletedAt && it.categoryId === finalCatId)
                      .sort((a, b) => a.order - b.order)
                      .findIndex((it) => it.id === itemId)
                  : -1;
                const overOrigIdx = wasSameCat
                  ? list.items
                      .filter((it) => !it.deletedAt && it.categoryId === finalCatId)
                      .sort((a, b) => a.order - b.order)
                      .findIndex((it) => it.id === overItemId)
                  : -1;
                insertIndex =
                  wasSameCat && oldIdx >= 0 && oldIdx < overOrigIdx ? overIdx + 1 : overIdx;
              }
            }

            const movedItem: ShoppingItem = {
              ...moving,
              categoryId: finalCatId,
              updatedAt: now,
            };
            destItems.splice(insertIndex, 0, movedItem);

            const orderUpdates = new Map<string, { order: number; categoryId: string }>();
            destItems.forEach((it, idx) => {
              orderUpdates.set(it.id, { order: idx, categoryId: finalCatId });
            });

            return {
              ...list,
              items: list.items.map((it) => {
                const upd = orderUpdates.get(it.id);
                if (!upd) return it;
                return {
                  ...it,
                  categoryId: upd.categoryId,
                  order: upd.order,
                  updatedAt: it.id === itemId || it.order !== upd.order ? now : it.updatedAt,
                };
              }),
              updatedAt: now,
            };
          }),
        });
      },

      addCustomCategory: (name, icon, color) => {
        const clean = name.trim() || 'Neue Kategorie';
        const newId = createId('cat');
        const state = getState();
        setState({
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => {
            const maxOrder = list.categories
              .filter((c) => !c.deletedAt)
              .reduce((m, c) => Math.max(m, c.order), -1);
            const newCat: Category = {
              id: newId,
              name: clean,
              icon: icon || '🏷️',
              color: color || '#64748b',
              order: maxOrder + 1,
              updatedAt: now,
            };
            return {
              ...list,
              categories: [...list.categories, newCat],
              updatedAt: now,
            };
          }),
        });
        return newId;
      },

      renameCategory: (categoryId, name, icon, color) => {
        const clean = name.trim();
        if (!clean) return;
        const state = getState();
        setState({
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => ({
            ...list,
            categories: list.categories.map((c) =>
              c.id === categoryId
                ? {
                    ...c,
                    name: clean,
                    icon: icon ?? c.icon,
                    color: color ?? c.color,
                    updatedAt: now,
                  }
                : c,
            ),
            updatedAt: now,
          })),
        });
      },

      deleteCategory: (categoryId) => {
        if (categoryId === 'other') return;
        const state = getState();
        setState({
          lists: updateActiveList(state.lists, state.activeListId, (list, now) => ({
            ...list,
            categories: list.categories.map((c) =>
              c.id === categoryId ? { ...c, deletedAt: now, updatedAt: now } : c,
            ),
            items: list.items.map((it) =>
              it.categoryId === categoryId
                ? { ...it, categoryId: 'other', updatedAt: now }
                : it,
            ),
            updatedAt: now,
          })),
        });
      },

      setCustomIconOverride: (itemName, icon) => {
        const norm = normalizeItemName(itemName);
        if (!norm) return;
        setState((s) => ({
          customIcons: { ...s.customIcons, [norm]: icon },
        }));
      },

      setCustomCategoryOverride: (itemName, categoryId) => {
        const norm = normalizeItemName(itemName);
        const lower = itemName.trim().toLowerCase();
        if (!norm && !lower) return;
        setState((s) => ({
          customCategories: {
            ...s.customCategories,
            ...(norm ? { [norm]: categoryId } : {}),
            ...(lower ? { [lower]: categoryId } : {}),
          },
        }));
      },

      addCustomPantryStaple: (name) => {
        const clean = name.trim();
        if (!clean) return;
        setState((s) => {
          const exists = s.customPantryStaples.some(
            (p) => p.toLowerCase() === clean.toLowerCase(),
          );
          if (exists) return s;
          return { customPantryStaples: [...s.customPantryStaples, clean] };
        });
      },

      removeCustomPantryStaple: (name) => {
        setState((s) => ({
          customPantryStaples: s.customPantryStaples.filter(
            (p) => p.toLowerCase() !== name.toLowerCase(),
          ),
        }));
      },

      applyRemoteLists: (remoteLists, version) => {
        setState((s) => {
          const merged = mergeRoomLists(s.lists, remoteLists);
          const activeExists = merged.some((l) => l.id === s.activeListId && !l.deletedAt);
          const firstValid = merged.find((l) => !l.deletedAt);
          return {
            lists: merged,
            activeListId: activeExists
              ? s.activeListId
              : firstValid?.id ?? s.activeListId,
            syncConfig: {
              ...s.syncConfig,
              lastSyncedAt: Date.now(),
              lastVersion: version ?? s.syncConfig.lastVersion,
            },
          };
        });
      },

      replaceWithRemoteLists: (remoteLists, version) => {
        setState((s) => {
          const validRemote = remoteLists.filter((l) => !l.deletedAt);
          if (validRemote.length === 0) {
            return {
              syncConfig: {
                ...s.syncConfig,
                lastSyncedAt: Date.now(),
                lastVersion: version ?? s.syncConfig.lastVersion,
              },
            };
          }
          const nextLists = isUntouchedStarterState(s.lists)
            ? remoteLists
            : mergeRoomLists(s.lists, remoteLists);
          const activeExists = nextLists.some((l) => l.id === s.activeListId && !l.deletedAt);
          const firstValid = nextLists.find((l) => !l.deletedAt);
          return {
            lists: nextLists,
            activeListId: activeExists
              ? s.activeListId
              : firstValid?.id ?? s.activeListId,
            undoEntry: null,
            syncConfig: {
              ...s.syncConfig,
              lastSyncedAt: Date.now(),
              lastVersion: version ?? s.syncConfig.lastVersion,
            },
          };
        });
      },

      exportBackupJson: () => {
        const s = getState();
        return JSON.stringify(
          {
            app: APP_CONFIG.name,
            exportedAt: new Date().toISOString(),
            lists: s.lists,
            customIcons: s.customIcons,
          },
          null,
          2,
        );
      },

      importBackupJson: (jsonStr) => {
        try {
          const parsed = JSON.parse(jsonStr);
          if (!Array.isArray(parsed.lists) || parsed.lists.length === 0) {
            return false;
          }
          const merged = mergeRoomLists(getState().lists, parsed.lists);
          const firstValid = merged.find((l) => !l.deletedAt);
          setState((s) => ({
            lists: merged,
            activeListId: firstValid?.id ?? s.activeListId,
            customIcons: { ...s.customIcons, ...(parsed.customIcons ?? {}) },
          }));
          return true;
        } catch {
          return false;
        }
      },

      resetDemoData: () => {
        const fresh = createStarterList();
        setState({
          lists: [fresh],
          activeListId: fresh.id,
          customIcons: {},
          customCategories: {},
          customPantryStaples: [],
          undoEntry: null,
        });
      },
    }),
    {
      name: 'korbly-storage-v1',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({
        lists: state.lists,
        activeListId: state.activeListId,
        mode: state.mode,
        shopLayout: state.shopLayout,
        theme: state.theme,
        wakeLockEnabled: state.wakeLockEnabled,
        autoUpdateEnabled: state.autoUpdateEnabled,
        customIcons: state.customIcons,
        customCategories: state.customCategories,
        customPantryStaples: state.customPantryStaples,
        geminiConfig: state.geminiConfig,
        syncConfig: state.syncConfig,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          if (!state.syncConfig.workerUrl.trim()) {
            state.setSyncConfig({ workerUrl: APP_CONFIG.defaultWorkerUrl });
          }
          state.setHasHydrated(true);
        }
      },
    },
  ),
);
