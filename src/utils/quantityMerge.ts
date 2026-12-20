import type { ShoppingItem } from '../types/shopping';
import { ITEM_ICON_ENTRIES } from '../data/itemIcons';

const UNIT_CANONICAL_MAP: Record<string, string> = {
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
  mal: '×',
  pkg: 'Pkg',
  pck: 'Pkg',
  pack: 'Pkg',
  packung: 'Pkg',
  packungen: 'Pkg',
  paket: 'Pkg',
  pakete: 'Pkg',
  päckchen: 'Pkg',
  paeckchen: 'Pkg',
  fl: 'Fl',
  flasche: 'Fl',
  flaschen: 'Fl',
  dose: 'Dose',
  dosen: 'Dose',
  glas: 'Glas',
  gläser: 'Glas',
  glaeser: 'Glas',
  becher: 'Becher',
  bund: 'Bund',
  bünde: 'Bund',
  buende: 'Bund',
  netz: 'Netz',
  netze: 'Netz',
  btl: 'Btl',
  beutel: 'Btl',
  tüte: 'Btl',
  tüten: 'Btl',
  tuete: 'Btl',
  tueten: 'Btl',
  sack: 'Btl',
  rolle: 'Rolle',
  rollen: 'Rolle',
  kasten: 'Kasten',
  kästen: 'Kasten',
  kaesten: 'Kasten',
  tafel: 'Tafel',
  tafeln: 'Tafel',
  scheibe: 'Scheiben',
  scheiben: 'Scheiben',
  kopf: 'Kopf',
  köpfe: 'Kopf',
  koepfe: 'Kopf',
  stange: 'Stange',
  stangen: 'Stange',
  zweig: 'Zweig',
  zweige: 'Zweig',
  zehe: 'Zehe',
  zehen: 'Zehe',
  el: 'EL',
  esslöffel: 'EL',
  essloeffel: 'EL',
  tl: 'TL',
  teelöffel: 'TL',
  teeloeffel: 'TL',
  prise: 'Prise',
  prisen: 'Prise',
  tasse: 'Tasse',
  tassen: 'Tasse',
};

const EXACT_SINGULAR_PLURAL_MAP: Record<string, string> = {
  äpfel: 'apfel',
  apfel: 'apfel',
  zwiebeln: 'zwiebel',
  zwiebel: 'zwiebel',
  'rote zwiebeln': 'rote zwiebel',
  'rote zwiebel': 'rote zwiebel',
  kartoffeln: 'kartoffel',
  kartoffel: 'kartoffel',
  süßkartoffeln: 'süßkartoffel',
  süßkartoffel: 'süßkartoffel',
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
  mohrrüben: 'karotte',
  mohrrübe: 'karotte',
  gurken: 'gurke',
  gurke: 'gurke',
  zitronen: 'zitrone',
  zitrone: 'zitrone',
  orangen: 'orange',
  orange: 'orange',
  apfelsinen: 'orange',
  apfelsine: 'orange',
  birnen: 'birne',
  birne: 'birne',
  erdbeeren: 'erdbeere',
  erdbeere: 'erdbeere',
  heidelbeeren: 'heidelbeere',
  heidelbeere: 'heidelbeere',
  blaubeeren: 'heidelbeere',
  blaubeere: 'heidelbeere',
  himbeeren: 'himbeere',
  himbeere: 'himbeere',
  champignons: 'champignon',
  champignon: 'champignon',
  paprikas: 'paprika',
  paprika: 'paprika',
  brötchen: 'brötchen',
  semmeln: 'brötchen',
  semmel: 'brötchen',
  kiwis: 'kiwi',
  kiwi: 'kiwi',
  avocados: 'avocado',
  avocado: 'avocado',
  limetten: 'limette',
  limette: 'limette',
  mangos: 'mango',
  mango: 'mango',
  zehen: 'zehe',
  zehe: 'zehe',
  stangen: 'stange',
  stange: 'stange',
  // Sichere Synonymgruppen (ohne Sortenvermischung!)
  milch: 'milch',
  vollmilch: 'milch',
  frischmilch: 'milch',
  'h-milch': 'milch',
  rinderhack: 'rinderhackfleisch',
  rinderhackfleisch: 'rinderhackfleisch',
  hackfleisch: 'hackfleisch gemischt',
  hack: 'hackfleisch gemischt',
  'hackfleisch gemischt': 'hackfleisch gemischt',
  'gemischtes hackfleisch': 'hackfleisch gemischt',
  'gemischtes hack': 'hackfleisch gemischt',
  sahne: 'schlagsahne',
  schlagsahne: 'schlagsahne',
  quark: 'speisequark',
  speisequark: 'speisequark',
  mehl: 'weizenmehl',
  weizenmehl: 'weizenmehl',
  joghurt: 'naturjoghurt',
  naturjoghurt: 'naturjoghurt',
  lauch: 'lauch',
  porree: 'lauch',
  kirschtomaten: 'kirschtomaten',
  cherrytomaten: 'kirschtomaten',
  frühlingszwiebeln: 'frühlingszwiebeln',
  frühlingszwiebel: 'frühlingszwiebeln',
  lauchzwiebeln: 'frühlingszwiebeln',
  lauchzwiebel: 'frühlingszwiebeln',
  feta: 'feta',
  hirtenkäse: 'feta',
  schafskäse: 'feta',
};

const CONTAINER_UNITS = new Set([
  'Fl',
  'Pkg',
  'Dose',
  'Glas',
  'Becher',
  'Bund',
  'Netz',
  'Btl',
  'Rolle',
  'Tafel',
  'Kasten',
  'Kopf',
  'Stange',
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeUnitCanonical(unit: string | undefined): string {
  const trimmed = (unit ?? '').trim();
  if (!trimmed) return '×';
  const mapped = UNIT_CANONICAL_MAP[trimmed.toLowerCase()];
  return mapped ?? trimmed;
}

const FILLER_PREFIX_RE =
  /^(?:(?:(?:der|die|das|ein|eine|einen|einem|einer|mehrere|einige|etliche|diverse|noch|paar|frische[rsn]?|frisch|regionale[rsn]?|lose[rsn]?|reife[rsn]?|leckere[rsn]?)\s+)|bio[-\s]+)+/i;

export function getCanonicalProductKey(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .replace(FILLER_PREFIX_RE, '')
    .trim();

  if (!cleaned) return '';
  if (EXACT_SINGULAR_PLURAL_MAP[cleaned]) {
    return EXACT_SINGULAR_PLURAL_MAP[cleaned];
  }
  return cleaned;
}

function isCountWithPackLiterCompatible(productKey: string): boolean {
  if (!productKey) return false;
  return (
    productKey === 'milch' ||
    productKey.endsWith('milch') ||
    productKey.endsWith('drink') ||
    productKey.endsWith('saft') ||
    productKey.includes('schorle') ||
    productKey.includes('wasser')
  );
}

/**
 * Kombiniert zwei Mengenangaben intelligent über kompatible Einheitenfamilien hinweg
 * (z. B. 2 L + 1 L = 3 L, 1 L + 500 ml = 1,5 L, 500 g + 500 g = 1 kg, 2 L Milch + 1× Milch = 3 L).
 * Gibt null zurück, wenn die Einheiten inkompatibel sind (z. B. 500 g Äpfel vs 2× Äpfel).
 */
export function combineQuantities(
  q1: number,
  u1: string,
  q2: number,
  u2: string,
  productName?: string,
): { quantity: number; unit: string } | null {
  const nq1 = Number.isFinite(q1) && q1 > 0 ? q1 : 1;
  const nq2 = Number.isFinite(q2) && q2 > 0 ? q2 : 1;
  const cu1 = normalizeUnitCanonical(u1);
  const cu2 = normalizeUnitCanonical(u2);

  // Volumenfamilie (ml <-> L)
  if ((cu1 === 'ml' || cu1 === 'L') && (cu2 === 'ml' || cu2 === 'L')) {
    const totalMl = (cu1 === 'L' ? nq1 * 1000 : nq1) + (cu2 === 'L' ? nq2 * 1000 : nq2);
    if (totalMl >= 1000) {
      return { quantity: round2(totalMl / 1000), unit: 'L' };
    }
    return { quantity: round2(totalMl), unit: 'ml' };
  }

  // Gewichtsfamilie (g <-> kg)
  if ((cu1 === 'g' || cu1 === 'kg') && (cu2 === 'g' || cu2 === 'kg')) {
    const totalG = (cu1 === 'kg' ? nq1 * 1000 : nq1) + (cu2 === 'kg' ? nq2 * 1000 : nq2);
    if (totalG >= 1000) {
      return { quantity: round2(totalG / 1000), unit: 'kg' };
    }
    return { quantity: round2(totalG), unit: 'g' };
  }

  // Identische Einheit
  if (cu1 === cu2) {
    return { quantity: round2(nq1 + nq2), unit: cu1 };
  }

  // Generisches Stück ('×') + Behälter-/Packungseinheit (oder 'L' bei Getränken/Milch)
  const productKey = productName ? getCanonicalProductKey(productName) : '';
  const canMergeCountInto = (specificUnit: string) =>
    CONTAINER_UNITS.has(specificUnit) ||
    (specificUnit === 'L' && isCountWithPackLiterCompatible(productKey));

  if (cu1 === '×' && canMergeCountInto(cu2)) {
    return { quantity: round2(nq1 + nq2), unit: cu2 };
  }
  if (cu2 === '×' && canMergeCountInto(cu1)) {
    return { quantity: round2(nq1 + nq2), unit: cu1 };
  }

  return null;
}

/* ------------------------------------------------------------------ */
/*  Tolerantes Zusammenführen (Plural, Füllwörter, Farben, Tippfehler)  */
/* ------------------------------------------------------------------ */

function foldUmlauts(text: string): string {
  return text.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss');
}

const STEM_PROTECTED = new Set(['eis', 'mais', 'reis', 'glas', 'mus', 'gras', 'haus', 'tee', 'saft']);

/** Leichter deutscher Plural-Stemmer (nur zum Vergleichen, nie zur Anzeige). */
function stemWord(word: string): string {
  let w = foldUmlauts(word);
  if (STEM_PROTECTED.has(w)) return w;
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const [suffix, cut] of [
      ['en', 2],
      ['n', 1],
      ['e', 1],
      ['s', 1],
    ] as Array<[string, number]>) {
      if (w.endsWith(suffix) && w.length - cut >= 4) {
        w = w.slice(0, -cut);
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
  return w;
}

const COLOR_WORD_RE = /^(?:rot|gelb|grün|weiss|weiß|braun|schwarz|lila)(?:e|er|es|en|em)?$/;
/** Nur diese Produkte werden "Paprika" + "rote Paprika" zusammengefasst. */
const COLOR_MERGE_BASES = new Set([
  'paprika',
  'spitzpaprika',
  'apfel',
  'birn',
  'traub',
  'gurk',
  'tomat',
  'peperoni',
  'chil',
]);

function splitColor(key: string): { color: string; baseWords: string[] } {
  const words = key.split(' ').filter(Boolean);
  const colors = words.filter((w) => COLOR_WORD_RE.test(w));
  const baseWords = words.filter((w) => !COLOR_WORD_RE.test(w));
  return { color: colors.join(' '), baseWords: baseWords.length > 0 ? baseWords : words };
}

/** Vergleichsschlüssel: Kanonischer Schlüssel + gestemmtes letztes Wort. */
export function getMatchKey(name: string): string {
  const key = getCanonicalProductKey(name);
  if (!key) return '';
  const words = key.split(' ');
  words[words.length - 1] = stemWord(words[words.length - 1]);
  return words.map((w, i) => (i < words.length - 1 ? foldUmlauts(w) : w)).join(' ');
}

const KNOWN_WORDS = new Set(
  ITEM_ICON_ENTRIES.flatMap(([k]) => k.split(' ')).map((w) => stemWord(w.toLowerCase())),
);

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    // Ersetzung oder Vertauschung zweier Zeichen
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const [longer, shorter] = a.length > b.length ? [a, b] : [b, a];
  return longer.slice(i + 1) === shorter.slice(i);
}

/** Entscheidet, ob zwei Artikelnamen dasselbe Produkt meinen. */
export function areMergeableProductNames(nameA: string, nameB: string): boolean {
  const keyA = getMatchKey(nameA);
  const keyB = getMatchKey(nameB);
  if (!keyA || !keyB) return false;
  if (keyA === keyB) return true;

  // Unspezifisch + Farbe ("Paprika" + "rote Paprikas"), nur bei freigegebenen Produkten
  const a = splitColor(keyA);
  const b = splitColor(keyB);
  const baseA = a.baseWords.join(' ');
  const baseB = b.baseWords.join(' ');
  if (baseA === baseB && COLOR_MERGE_BASES.has(a.baseWords[a.baseWords.length - 1])) {
    if (!a.color || !b.color) return true;
  }

  // Tippfehler: nur wenn genau eines der Wörter ein bekanntes Produktwort ist
  const lastA = keyA.split(' ').pop() ?? '';
  const lastB = keyB.split(' ').pop() ?? '';
  const prefixA = keyA.split(' ').slice(0, -1).join(' ');
  const prefixB = keyB.split(' ').slice(0, -1).join(' ');
  if (
    prefixA === prefixB &&
    lastA.length >= 7 &&
    lastB.length >= 7 &&
    editDistanceAtMostOne(lastA, lastB) &&
    KNOWN_WORDS.has(lastA) !== KNOWN_WORDS.has(lastB)
  ) {
    return true;
  }
  return false;
}

function hasColor(name: string): boolean {
  return splitColor(getMatchKey(name)).color !== '';
}

function stripFillerPrefix(name: string): string {
  const stripped = name.trim().replace(FILLER_PREFIX_RE, '').trim();
  if (!stripped) return name.trim();
  return stripped.charAt(0).toUpperCase() + stripped.slice(1);
}

/** Wählt den Anzeigenamen nach dem Zusammenführen (Mehrzahl bei Stückzahl > 1, Farbe bleibt erhalten). */
export function chooseMergedDisplayName(
  existingName: string,
  incomingName: string,
  mergedQuantity: number,
  mergedUnit: string,
): string {
  const a = stripFillerPrefix(existingName);
  const b = stripFillerPrefix(incomingName);
  if (a.toLowerCase() === b.toLowerCase()) return a;
  const aColor = hasColor(a);
  const bColor = hasColor(b);
  if (aColor !== bColor) return aColor ? a : b;
  if (normalizeUnitCanonical(mergedUnit) === '×' && mergedQuantity > 1) {
    return b.length > a.length ? b : a;
  }
  return a;
}

export function mergeNotes(a?: string, b?: string): string | undefined {
  const parts = [a, b]
    .flatMap((n) => (n ?? '').split(' · '))
    .map((n) => n.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique = parts.filter((p) => {
    const k = p.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return unique.length > 0 ? unique.join(' · ') : undefined;
}

interface MergeableItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  note?: string;
  order: number;
  checked: boolean;
  deletedAt?: number;
  updatedAt: number;
}

/**
 * Führt doppelte OFFENE Artikel deterministisch zusammen (z. B. nach dem Sync zweier Geräte).
 * Gleicher Input ergibt auf jedem Gerät und im Worker exakt dasselbe Ergebnis; Zeitstempel
 * werden aus den vorhandenen abgeleitet, damit wiederholtes Mergen nichts doppelt addiert.
 */
export function consolidateDuplicateOpenItems<T extends MergeableItem>(items: T[]): T[] {
  const open = items
    .filter((it) => !it.deletedAt && !it.checked)
    .sort((x, y) => x.order - y.order || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  if (open.length < 2) return items;

  const replacements = new Map<string, T>();
  const winners: T[] = [];
  for (const it of open) {
    let absorbed = false;
    for (let w = 0; w < winners.length; w++) {
      const win = winners[w];
      if (!areMergeableProductNames(win.name, it.name)) continue;
      const combined = combineQuantities(win.quantity, win.unit, it.quantity, it.unit, win.name);
      if (!combined) continue;
      const ts = Math.max(win.updatedAt, it.updatedAt) + 1;
      const updatedWinner = {
        ...win,
        name: chooseMergedDisplayName(win.name, it.name, combined.quantity, combined.unit),
        quantity: combined.quantity,
        unit: combined.unit,
        note: mergeNotes(win.note, it.note),
        updatedAt: ts,
      };
      winners[w] = updatedWinner;
      replacements.set(win.id, updatedWinner);
      replacements.set(it.id, { ...it, deletedAt: ts, updatedAt: ts });
      absorbed = true;
      break;
    }
    if (!absorbed) winners.push(it);
  }
  if (replacements.size === 0) return items;
  return items.map((it) => replacements.get(it.id) ?? it);
}

export function findMergeableOpenItemIndex(
  items: ShoppingItem[],
  candidate: { name: string; quantity: number; unit: string },
): { index: number; merged: { quantity: number; unit: string } } | null {
  const candidateKey = getCanonicalProductKey(candidate.name);
  if (!candidateKey) return null;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.deletedAt || it.checked) continue;
    if (!areMergeableProductNames(it.name, candidate.name)) continue;

    const merged = combineQuantities(
      it.quantity,
      it.unit,
      candidate.quantity,
      candidate.unit,
      it.name,
    );
    if (merged) {
      return { index: i, merged };
    }
  }
  return null;
}

export function previewMergeWithList(
  existingItems: ShoppingItem[],
  incoming: { name: string; quantity: number; unit: string },
): {
  existingQuantity: number;
  existingUnit: string;
  mergedQuantity: number;
  mergedUnit: string;
} | null {
  const match = findMergeableOpenItemIndex(existingItems, incoming);
  if (!match) return null;
  const existing = existingItems[match.index];
  return {
    existingQuantity: existing.quantity,
    existingUnit: existing.unit,
    mergedQuantity: match.merged.quantity,
    mergedUnit: match.merged.unit,
  };
}
