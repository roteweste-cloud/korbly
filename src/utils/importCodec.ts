import { DEFAULT_CATEGORY_TEMPLATES } from '../data/defaultCategories';
import { resolveItemIcon } from '../data/itemIcons';
import { isPantryStaple } from '../data/pantryStaples';
import { guessCategoryForItem } from '../data/productCatalog';
import type { ParsedItem } from '../types/shopping';
import { parseGermanVoiceInput, type ParseOptions } from './voiceParser';

const CATEGORY_IDS = new Set(DEFAULT_CATEGORY_TEMPLATES.map((c) => c.id));
const CATEGORY_ICON_MAP = new Map(DEFAULT_CATEGORY_TEMPLATES.map((c) => [c.id, c.icon]));

interface CompactImportItem {
  n: string;
  q?: number;
  u?: string;
  c?: string;
  no?: string;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeImportPayload(items: ParsedItem[]): string {
  const compact: CompactImportItem[] = items.map((item) => ({
    n: item.name,
    q: item.quantity !== 1 ? item.quantity : undefined,
    u: item.unit !== '×' ? item.unit : undefined,
    c: item.categoryId !== 'other' ? item.categoryId : undefined,
    no: item.note || undefined,
  }));
  return toBase64Url(JSON.stringify(compact));
}

function resolveParseOptions(
  arg?: Record<string, string> | ParseOptions,
): ParseOptions {
  if (!arg) return {};
  if (
    'customIcons' in arg ||
    'customCategories' in arg ||
    'customPantryStaples' in arg ||
    'rawLineContext' in arg
  ) {
    return arg as ParseOptions;
  }
  return { customIcons: arg as Record<string, string> };
}

export function parseSharedText(
  rawText: string,
  overridesOrOptions?: Record<string, string> | ParseOptions,
): ParsedItem[] {
  const options = resolveParseOptions(overridesOrOptions);

  const lines = rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^[-*•□☐✓✔]+\s*/, '')
        .replace(/^\[\s?[xX ]?\s?\]\s*/, '')
        .replace(/^\d+[.)]\s*/, '')
        .replace(/\*\*/g, '')
        .replace(/__/g, '')
        .trim(),
    )
    .filter((line) => {
      if (!line) return false;
      if (/^#{1,6}\s/.test(line)) return false;
      if (/^(zutaten|einkaufsliste|für \d+ personen?|zubereitung|hinweis):?$/i.test(line)) {
        return false;
      }
      return true;
    });

  const result: ParsedItem[] = [];
  for (const line of lines) {
    let note: string | undefined;
    let mainPart = line;
    const parenMatch = line.match(/\(([^)]+)\)\s*$/);
    if (parenMatch) {
      const inside = parenMatch[1].trim();
      const withoutParen = line.slice(0, parenMatch.index).trim();
      if (/^\d+(?:[.,]\d+)?\s*(kg|g|l|ml|pkg|dose|glas|fl|bund|stück|stk|×)?$/i.test(inside)) {
        mainPart = `${inside} ${withoutParen}`;
      } else {
        mainPart = withoutParen;
        note = inside;
      }
    }

    const parsedLine = parseGermanVoiceInput(mainPart, {
      ...options,
      rawLineContext: line,
    });
    for (const p of parsedLine) {
      result.push(note && !p.note ? { ...p, note } : p);
    }
  }

  return result;
}

export function decodeImportPayload(
  rawParam: string,
  overridesOrOptions?: Record<string, string> | ParseOptions,
): ParsedItem[] {
  const options = resolveParseOptions(overridesOrOptions);
  const trimmed = rawParam.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsedJson = JSON.parse(trimmed);
      const arr = Array.isArray(parsedJson) ? parsedJson : parsedJson.items;
      if (Array.isArray(arr)) {
        return mapRawObjects(arr, options);
      }
    } catch {
      // Fallback auf Text
    }
  }

  if (/^[A-Za-z0-9\-_]+$/.test(trimmed) && trimmed.length >= 8) {
    try {
      const jsonStr = fromBase64Url(trimmed);
      const parsedJson = JSON.parse(jsonStr);
      const arr = Array.isArray(parsedJson) ? parsedJson : parsedJson.items;
      if (Array.isArray(arr)) {
        return mapRawObjects(arr, options);
      }
    } catch {
      // Kein gültiges Base64-JSON → als Klartext parsen
    }
  }

  return parseSharedText(trimmed, options);
}

function mapRawObjects(
  arr: Array<Record<string, unknown>>,
  options: ParseOptions,
): ParsedItem[] {
  const items: ParsedItem[] = [];
  for (const raw of arr) {
    const name = String(raw.n ?? raw.name ?? '').trim();
    if (!name) continue;
    const rawQty = Number(raw.q ?? raw.quantity ?? 1);
    const quantity = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const unit = String(raw.u ?? raw.unit ?? '×').trim() || '×';
    const rawCat = String(raw.c ?? raw.categoryId ?? '').trim();
    const learnedCat = guessCategoryForItem(name, options.customCategories);
    const categoryId =
      options.customCategories?.[name.toLowerCase()] ||
      (CATEGORY_IDS.has(rawCat) ? rawCat : learnedCat);
    const fallbackIcon = CATEGORY_ICON_MAP.get(categoryId) ?? '📦';
    const icon = resolveItemIcon(name, fallbackIcon, options.customIcons);
    const note = raw.no || raw.note ? String(raw.no ?? raw.note).trim() : undefined;
    const staple = isPantryStaple(name, undefined, options.customPantryStaples);

    items.push({ name, quantity, unit, categoryId, icon, note, isPantryStaple: staple });
  }
  return items;
}

export function buildImportUrl(baseUrl: string, items: ParsedItem[]): string {
  const cleanBase = baseUrl.split('?')[0];
  return `${cleanBase}?import=${encodeImportPayload(items)}`;
}
