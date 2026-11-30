export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface Env {
  DB: D1DatabaseLike;
}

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

export interface ShoppingList {
  id: string;
  name: string;
  icon: string;
  categories: Category[];
  items: ShoppingItem[];
  recentItems: Array<Record<string, unknown>>;
  updatedAt: number;
  deletedAt?: number;
}

export interface RoomRow {
  code: string;
  token_hash: string;
  version: number;
  data_json: string;
  updated_at: number;
}
