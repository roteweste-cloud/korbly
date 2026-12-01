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

const SECTION_HEADING_RE =
  /^(?:zutaten(?:\s+für.*)?|einkaufsliste|für\s+\d+\s+personen?|für\s+(?:den|die|das)\s+[a-zäöüß\s-]+|zum\s+(?:servieren|garnieren|anrichten|bestreuen|braten|überbacken)|außerdem|optional|beilage|topping|zubereitung|hinweis):?$/i;

// Zeile, die beim Copy-Paste aus Chefkoch/Rezepttabellen nur die Menge/Einheit enthält
const STANDALONE_QTY_ONLY_RE =
  /^(?:ca\.?\s+|etwa\s+|circa\s+|evtl\.?\s+)?(?:[\d½¼¾⅓⅔]+(?:[.,/-][\d½¼¾⅓⅔]+)?(?:\s*[-–bis]+\s*\d+(?:[.,]\d+)?)?\s*(?:kg|kilo|kilogramm|g|gr|gramm|pfund|pfd|l|liter|ltr|ml|milliliter|pkg|pck\.?|pk\.?|packung(?:en)?|paket(?:e)?|pack|fl|flaschen?|dosen?|gläser|glas|becher|bund|bünde|netze?|beutel|tüten?|btl|kasten|kästen|scheiben?|tafeln?|rollen?|el|esslöffel|tl|teelöffel|tassen?|prisen?|msp\.?|messerspitze|zehen?|stangen?|zweige?|köpfe|kopf|würfel|knollen?|stück|stk|st|x|×)?|etwas|wenig|einige|n\.\s*b\.|nach\s+(?:belieben|bedarf|geschmack))$/i;

function preprocessRecipeLines(rawText: string): string[] {
  const cleanedLines = rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^[-*•□☐✓✔]+\s*/, '')
        .replace(/^\[\s?[xX ]?\s?\]\s*/, '')
        .replace(/^\d+[.)]\s*/, '')
        .replace(/\*\*/g, '')
        .replace(/__/g, '')
        .replace(/\t+/g, ' ')
        .trim(),
    )
    .filter((line) => {
      if (!line) return false;
      if (/^#{1,6}\s/.test(line)) return false;
      if (SECTION_HEADING_RE.test(line)) return false;
      return true;
    });

  // Zweizeilige Copy-Paste-Tabellen (z. B. "80 ml\nMilch" oder "n. B.\nSalz und Pfeffer") zusammenführen
  const mergedLines: string[] = [];
  for (let i = 0; i < cleanedLines.length; i++) {
    const cur = cleanedLines[i];
    const next = cleanedLines[i + 1];
    if (next && STANDALONE_QTY_ONLY_RE.test(cur) && !STANDALONE_QTY_ONLY_RE.test(next)) {
      mergedLines.push(`${cur} ${next}`);
      i++;
      continue;
    }
    mergedLines.push(cur);
  }
  return mergedLines;
}

export function parseSharedText(
  rawText: string,
  overridesOrOptions?: Record<string, string> | ParseOptions,
): ParsedItem[] {
  const options = resolveParseOptions(overridesOrOptions);
  const lines = preprocessRecipeLines(rawText);

  const result: ParsedItem[] = [];
  for (const line of lines) {
    let note: string | undefined;
    let mainPart = line;

    // Format "1 Dose (400 g) gehackte Tomaten" -> "1 Dose gehackte Tomaten"
    mainPart = mainPart.replace(
      /^(\d+(?:[.,]\d+)?\s*(?:dose|dosen|becher|glas|gläser|pkg|pck\.?|packung(?:en)?|btl|fl|flasche(?:n)?))\s*\(\s*\d+(?:[.,]\d+)?\s*(?:g|gr|gramm|kg|ml|l)\s*\)\s*/i,
      '$1 ',
    );

    // Format "Milch: 80 ml" oder "Hackfleisch 100 g" (Menge am Zeilenende)
    const trailingMatch = mainPart.match(
      /^([a-zäöüß][a-zäöüß\s&-]{1,40}?)\s*[:–-]?\s+(\d+(?:[.,]\d+)?\s*(?:kg|kilo|g|gr|gramm|l|liter|ml|milliliter|pkg|pck\.?|dose|dosen|glas|becher|bund|el|tl|stück|stk|×))$/i,
    );
    if (trailingMatch && !/^\d/.test(mainPart)) {
      mainPart = `${trailingMatch[2]} ${trailingMatch[1]}`;
    }

    const parenMatch = mainPart.match(/\(([^)]+)\)\s*$/);
    if (parenMatch) {
      const inside = parenMatch[1].trim();
      const withoutParen = mainPart.slice(0, parenMatch.index).trim();
      if (/^\d+(?:[.,]\d+)?\s*(kg|g|l|ml|pkg|dose|glas|fl|bund|stück|stk|×)?$/i.test(inside)) {
        mainPart = `${inside} ${withoutParen}`;
      } else {
        mainPart = withoutParen;
        // Wenn innerhalb der Klammer ein Gewürz-/Vorratshinweis steht (z. B. "(edelsüß)"),
        // bleibt die Originalzeile im rawLineContext erhalten, während Note leer bleiben kann
        if (!/^(?:edelsüß|rosenscharf|geräuchert|gemahlen|getrocknet|nach\s+belieben|nach\s+geschmack|zum\s+braten)$/i.test(inside)) {
          note = inside;
        }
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
    const staple = isPantryStaple(name, undefined, options.customPantryStaples, quantity, unit);

    items.push({ name, quantity, unit, categoryId, icon, note, isPantryStaple: staple });
  }
  return items;
}

export function buildImportUrl(baseUrl: string, items: ParsedItem[]): string {
  const cleanBase = baseUrl.split('?')[0];
  return `${cleanBase}?import=${encodeImportPayload(items)}`;
}
