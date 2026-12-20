export type AppMode = 'edit' | 'shop';
export type ShopLayout = 'grid-3' | 'grid-2' | 'compact-list';
export type ThemeMode = 'system' | 'light' | 'dark';
export type InputBarPosition = 'top' | 'bottom';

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
  iconId?: string;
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
  typicalQuantity?: number;
  purchaseTimestamps?: number[]; // ascending ms timestamps, deduped >= 12h apart, max 12
  purchaseMonthCounts?: Record<number, number>; // calendar month 0..11 -> purchase count
  avgIntervalDays?: number;
  snoozedUntil?: number;
  intervalStretchFactor?: number; // default 1.0, *1.25 on "Hab noch" (max 2.5)
}

// Feature #1: Selbstlernender Laufweg (Auto-Route)
export interface ShoppingTripRouteSample {
  id: string;
  completedAt: number;
  categorySequence: string[];
  itemSequenceByCategory: Record<string, string[]>;
}

export interface RouteLearningState {
  enabled?: boolean;
  samplesByList: Record<string, ShoppingTripRouteSample[]>;
  dismissedSignatureByList: Record<string, string>;
}

export interface RouteSuggestion {
  signature: string;
  tripCount: number;
  suggestedCategoryIds: string[];
  previewCategories: Array<{ id: string; name: string; icon: string }>;
  changedCount: number;
  itemOrderByCategory: Record<string, string[]>;
}

// Feature #2: Smarte Nachkauf-Vorhersage
export interface RestockSuggestion {
  name: string;
  categoryId: string;
  icon: string;
  quantity: number;
  unit: string;
  daysSinceLast: number;
  expectedIntervalDays: number;
  dueRatio: number;
  confidence: 'learned' | 'estimated';
  reasonLabel: string;
}

export interface SmartHistoryItem {
  name: string;
  categoryId: string;
  icon: string;
  quantity: number;
  unit: string;
  score: number;
  tier: 'regular-due' | 'seasonal' | 'frequent' | 'occasional';
  isDue: boolean;
  isSeasonal: boolean;
  hintLabel?: string;
  snoozed: boolean;
}

// Feature #12: Produkt-Merk-Foto, Lieblingsmarke & EAN
export interface ProductMemory {
  canonicalKey: string;
  displayName: string;
  preferredBrand?: string;
  preferredNote?: string;
  photoDataUrl?: string; // compressed WebP/JPEG data URL, kept outside synced lists
  ean?: string;
  defaultQuantity?: number;
  defaultUnit?: string;
  updatedAt: number;
}

// Feature #17: Kassenbon- & Preis-Gedächtnis
export interface PriceRecord {
  priceEur: number;
  quantity: number;
  unit: string;
  storeName: string;
  listId?: string;
  recordedAt: number;
}

export interface ProductPriceMemory {
  canonicalKey: string;
  displayName: string;
  records: PriceRecord[]; // max 15 latest records
}

export interface ReceiptLineItem {
  id: string;
  rawName: string;
  normalizedName: string;
  quantity: number;
  unit: string;
  totalPriceEur: number;
  isPrivate?: boolean;
  includeInHistory: boolean;
}

export interface SavedReceipt {
  id: string;
  storeName: string;
  listId?: string;
  purchasedAt: number;
  totalEur: number;
  sharedTotalEur: number;
  privateTotalEur: number;
  itemCount: number;
  photoDataUrl?: string;
  note?: string;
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
  iconId?: string;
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
