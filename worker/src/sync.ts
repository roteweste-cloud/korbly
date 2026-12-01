import { mergeRoomLists } from './merge';
import type { D1DatabaseLike, RoomRow, ShoppingItem, ShoppingList } from './types';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

let schemaReady = false;

export async function ensureSchema(db: D1DatabaseLike): Promise<void> {
  if (schemaReady) return;
  try {
    await db
      .prepare(
        'CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, token_hash TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, data_json TEXT NOT NULL, updated_at INTEGER NOT NULL)',
      )
      .run();
    schemaReady = true;
  } catch {
    // Bei eingeschränktem D1-Mock oder bereits vorhandener Tabelle weiterlaufen
  }
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateRoomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let raw = '';
  for (let i = 0; i < 6; i++) {
    raw += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

function generateSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function extractBearerOrQueryToken(req: Request, url: URL): string | null {
  const auth = req.headers.get('Authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const qToken = url.searchParams.get('token');
  return qToken ? qToken.trim() : null;
}

export async function verifyRoomAccess(
  db: D1DatabaseLike,
  code: string,
  token: string | null,
): Promise<RoomRow | null> {
  if (!token) return null;
  await ensureSchema(db);
  const cleanCode = code.trim().toUpperCase();
  const row = await db
    .prepare('SELECT code, token_hash, version, data_json, updated_at FROM rooms WHERE code = ?')
    .bind(cleanCode)
    .first<RoomRow>();
  if (!row) return null;

  const expectedHash = await sha256Hex(token);
  if (row.token_hash !== expectedHash) {
    return null;
  }
  return row;
}

export async function createRoom(
  db: D1DatabaseLike,
  initialLists: ShoppingList[] = [],
): Promise<{ code: string; token: string; version: number }> {
  await ensureSchema(db);
  const code = generateRoomCode();
  const secret = generateSecret();
  const token = `${code}.${secret}`;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();

  await db
    .prepare(
      'INSERT INTO rooms (code, token_hash, version, data_json, updated_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(code, tokenHash, 1, JSON.stringify(initialLists), now)
    .run();

  return { code, token, version: 1 };
}

export function parseRoomLists(row: RoomRow): ShoppingList[] {
  try {
    const parsed = JSON.parse(row.data_json);
    return Array.isArray(parsed) ? (parsed as ShoppingList[]) : [];
  } catch {
    return [];
  }
}

export async function saveMergedRoom(
  db: D1DatabaseLike,
  row: RoomRow,
  incomingLists: ShoppingList[],
): Promise<{ version: number; lists: ShoppingList[] }> {
  const current = parseRoomLists(row);
  const merged = mergeRoomLists(current, incomingLists);
  const nextVersion = row.version + 1;
  const now = Date.now();

  await db
    .prepare('UPDATE rooms SET version = ?, data_json = ?, updated_at = ? WHERE code = ?')
    .bind(nextVersion, JSON.stringify(merged), now, row.code)
    .run();

  return { version: nextVersion, lists: merged };
}

export interface AddItemSpec {
  name: string;
  quantity?: number;
  unit?: string;
  category?: string;
  note?: string;
}

const WORKER_UNIT_MAP: Record<string, string> = {
  l: 'L',
  liter: 'L',
  ltr: 'L',
  ml: 'ml',
  milliliter: 'ml',
  g: 'g',
  gr: 'g',
  gramm: 'g',
  kg: 'kg',
  kilo: 'kg',
  kilogramm: 'kg',
  x: '×',
  '×': '×',
  stk: '×',
  st: '×',
  stück: '×',
  stueck: '×',
  pkg: 'Pkg',
  pck: 'Pkg',
  packung: 'Pkg',
  paket: 'Pkg',
  fl: 'Fl',
  flasche: 'Fl',
  flaschen: 'Fl',
  dose: 'Dose',
  dosen: 'Dose',
  glas: 'Glas',
  gläser: 'Glas',
  becher: 'Becher',
  bund: 'Bund',
  netz: 'Netz',
  btl: 'Btl',
  beutel: 'Btl',
  rolle: 'Rolle',
};

const WORKER_SYNONYMS: Record<string, string> = {
  äpfel: 'apfel',
  apfel: 'apfel',
  zwiebeln: 'zwiebel',
  zwiebel: 'zwiebel',
  kartoffeln: 'kartoffel',
  kartoffel: 'kartoffel',
  bananen: 'banane',
  banane: 'banane',
  tomaten: 'tomate',
  tomate: 'tomate',
  eier: 'ei',
  ei: 'ei',
  karotten: 'karotte',
  karotte: 'karotte',
  möhren: 'karotte',
  möhre: 'karotte',
  milch: 'milch',
  vollmilch: 'milch',
  frischmilch: 'milch',
  'h-milch': 'milch',
  rinderhack: 'rinderhackfleisch',
  rinderhackfleisch: 'rinderhackfleisch',
  hackfleisch: 'hackfleisch gemischt',
  'hackfleisch gemischt': 'hackfleisch gemischt',
  sahne: 'schlagsahne',
  schlagsahne: 'schlagsahne',
  quark: 'speisequark',
  speisequark: 'speisequark',
  mehl: 'weizenmehl',
  weizenmehl: 'weizenmehl',
};

function normalizeWorkerUnit(unit?: string): string {
  const t = (unit ?? '').trim();
  if (!t) return '×';
  return WORKER_UNIT_MAP[t.toLowerCase()] ?? t;
}

function getWorkerCanonicalKey(name: string): string {
  const lower = name.trim().toLowerCase().replace(/\s+/g, ' ');
  return WORKER_SYNONYMS[lower] ?? lower;
}

function combineWorkerQuantities(
  q1: number,
  u1: string,
  q2: number,
  u2: string,
  productKey: string,
): { quantity: number; unit: string } | null {
  const cu1 = normalizeWorkerUnit(u1);
  const cu2 = normalizeWorkerUnit(u2);
  const r2 = (n: number) => Math.round(n * 100) / 100;

  if ((cu1 === 'ml' || cu1 === 'L') && (cu2 === 'ml' || cu2 === 'L')) {
    const ml = (cu1 === 'L' ? q1 * 1000 : q1) + (cu2 === 'L' ? q2 * 1000 : q2);
    return ml >= 1000 ? { quantity: r2(ml / 1000), unit: 'L' } : { quantity: r2(ml), unit: 'ml' };
  }
  if ((cu1 === 'g' || cu1 === 'kg') && (cu2 === 'g' || cu2 === 'kg')) {
    const g = (cu1 === 'kg' ? q1 * 1000 : q1) + (cu2 === 'kg' ? q2 * 1000 : q2);
    return g >= 1000 ? { quantity: r2(g / 1000), unit: 'kg' } : { quantity: r2(g), unit: 'g' };
  }
  if (cu1 === cu2) {
    return { quantity: r2(q1 + q2), unit: cu1 };
  }
  const container = new Set(['Fl', 'Pkg', 'Dose', 'Glas', 'Becher', 'Bund', 'Netz', 'Btl', 'Rolle']);
  const literCompatible =
    productKey === 'milch' ||
    productKey.endsWith('milch') ||
    productKey.endsWith('saft') ||
    productKey.includes('wasser');
  if (cu1 === '×' && (container.has(cu2) || (cu2 === 'L' && literCompatible))) {
    return { quantity: r2(q1 + q2), unit: cu2 };
  }
  if (cu2 === '×' && (container.has(cu1) || (cu1 === 'L' && literCompatible))) {
    return { quantity: r2(q1 + q2), unit: cu1 };
  }
  return null;
}

export async function appendItemsToRoom(
  db: D1DatabaseLike,
  row: RoomRow,
  specs: AddItemSpec[],
  listName?: string,
): Promise<{ version: number; added: number; listName: string }> {
  const lists = parseRoomLists(row);
  if (lists.length === 0) {
    throw new Error('Keine Liste im Sync-Raum vorhanden.');
  }

  const target =
    (listName
      ? lists.find((l) => !l.deletedAt && l.name.toLowerCase() === listName.trim().toLowerCase())
      : undefined) ??
    lists.find((l) => !l.deletedAt) ??
    lists[0];

  const now = Date.now();
  let added = 0;

  for (const spec of specs) {
    const name = String(spec.name ?? '').trim();
    if (!name) continue;
    const qty =
      typeof spec.quantity === 'number' && Number.isFinite(spec.quantity) && spec.quantity > 0
        ? spec.quantity
        : 1;
    const unit = normalizeWorkerUnit(spec.unit);
    const requestedCat = spec.category?.trim().toLowerCase();
    const matchedCat = requestedCat
      ? target.categories.find(
          (c) =>
            !c.deletedAt &&
            (c.id.toLowerCase() === requestedCat || c.name.toLowerCase().includes(requestedCat)),
        )
      : undefined;
    const categoryId = matchedCat?.id ?? 'other';
    const icon = matchedCat?.icon ?? '📦';

    const incomingKey = getWorkerCanonicalKey(name);
    let merged = false;
    for (const existing of target.items) {
      if (existing.deletedAt || existing.checked) continue;
      if (getWorkerCanonicalKey(existing.name) !== incomingKey) continue;
      const combined = combineWorkerQuantities(existing.quantity, existing.unit, qty, unit, incomingKey);
      if (combined) {
        existing.quantity = combined.quantity;
        existing.unit = combined.unit;
        existing.updatedAt = now;
        if (spec.note) existing.note = spec.note;
        merged = true;
        break;
      }
    }

    if (!merged) {
      const maxOrder = target.items
        .filter((it) => !it.deletedAt && it.categoryId === categoryId)
        .reduce((m, it) => Math.max(m, it.order), -1);

      const newItem: ShoppingItem = {
        id: `mcp_${crypto.randomUUID().slice(0, 8)}`,
        name,
        quantity: qty,
        unit,
        note: spec.note?.trim() || undefined,
        categoryId,
        icon,
        order: maxOrder + 1,
        checked: false,
        updatedAt: now,
      };
      target.items.push(newItem);
    }
    added++;
  }

  target.updatedAt = now;
  const nextVersion = row.version + 1;

  await db
    .prepare('UPDATE rooms SET version = ?, data_json = ?, updated_at = ? WHERE code = ?')
    .bind(nextVersion, JSON.stringify(lists), now, row.code)
    .run();

  return { version: nextVersion, added, listName: target.name };
}

export async function toggleItemsInRoom(
  db: D1DatabaseLike,
  row: RoomRow,
  itemNames: string[],
  checked = true,
  listName?: string,
): Promise<{ version: number; updated: number }> {
  const lists = parseRoomLists(row);
  const target =
    (listName
      ? lists.find((l) => !l.deletedAt && l.name.toLowerCase() === listName.trim().toLowerCase())
      : undefined) ??
    lists.find((l) => !l.deletedAt) ??
    lists[0];

  if (!target) return { version: row.version, updated: 0 };

  const needles = new Set(itemNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const now = Date.now();
  let updated = 0;

  for (const item of target.items) {
    if (!item.deletedAt && needles.has(item.name.toLowerCase())) {
      item.checked = checked;
      item.checkedAt = checked ? now : undefined;
      item.updatedAt = now;
      updated++;
    }
  }

  if (updated === 0) return { version: row.version, updated: 0 };

  target.updatedAt = now;
  const nextVersion = row.version + 1;
  await db
    .prepare('UPDATE rooms SET version = ?, data_json = ?, updated_at = ? WHERE code = ?')
    .bind(nextVersion, JSON.stringify(lists), now, row.code)
    .run();

  return { version: nextVersion, updated };
}
