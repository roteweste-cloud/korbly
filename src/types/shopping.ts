export type AppMode = 'edit' | 'shop';
export type ShopLayout = 'grid-3' | 'grid-2' | 'compact-list';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  note?: string;
  categoryId: string;
  icon: string;
  customIcon?: boolean;
  order: number;
  checked: boolean;
  checkedAt?: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface RecentItem {
  name: string;
  categoryId: string;
  icon: string;
  defaultUnit: string;
  useCount: number;
  lastUsedAt: number;
}

export interface ShoppingList {
  id: string;
  name: string;
  icon: string;
  categories: Category[];
  items: ShoppingItem[];
  recentItems: RecentItem[];
  updatedAt: number;
  deletedAt?: number;
}

export interface SyncConfig {
  enabled: boolean;
  workerUrl: string;
  roomCode: string;
  token: string;
  lastSyncedAt?: number;
  lastVersion?: number;
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
  useForVoice: boolean;
}

export interface ParsedItem {
  name: string;
  quantity: number;
  unit: string;
  categoryId: string;
  icon: string;
  note?: string;
  isPantryStaple?: boolean;
  roundedFrom?: string;
}

export type UndoEntry =
  | {
      type: 'check';
      listId: string;
      itemId: string;
      previousChecked: boolean;
      previousCheckedAt?: number;
      label: string;
      createdAt: number;
    }
  | {
      type: 'delete';
      listId: string;
      item: ShoppingItem;
      label: string;
      createdAt: number;
    };
