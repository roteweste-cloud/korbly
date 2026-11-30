import { DEFAULT_CATEGORY_TEMPLATES } from '../data/defaultCategories';
import { ITEM_ICON_ENTRIES, normalizeItemName, resolveItemIcon } from '../data/itemIcons';
import { guessCategoryForItem, guessDefaultUnitForItem, PRODUCT_CATALOG } from '../data/productCatalog';
import type { ParsedItem } from '../types/shopping';

const CATEGORY_ICON_MAP = new Map(DEFAULT_CATEGORY_TEMPLATES.map((c) => [c.id, c.icon]));

const GERMAN_NUMBER_WORDS: Record<string, number> = {
  ein: 1,
  eine: 1,
  einen: 1,
  einem: 1,
  einer: 1,
  eins: 1,
  zwei: 2,
  zwo: 2,
  drei: 3,
  vier: 4,
  fünf: 5,
  fuenf: 5,
  sechs: 6,
  sieben: 7,
  acht: 8,
  neun: 9,
  zehn: 10,
  elf: 11,
  zwölf: 12,
  zwoelf: 12,
  dreizehn: 13,
  vierzehn: 14,
  fünfzehn: 15,
  sechzehn: 16,
  siebzehn: 17,
  achtzehn: 18,
  neunzehn: 19,
  zwanzig: 20,
  dreißig: 30,
  vierzig: 40,
  fünfzig: 50,
  hundert: 100,
};

const UNIT_ALIASES: Array<[RegExp, string]> = [
  [/^(kg|kilo|kilogramm)$/i, 'kg'],
  [/^(g|gr|gramm)$/i, 'g'],
  [/^(pfund|pfd)$/i, 'pfund'],
  [/^(l|liter|ltr)$/i, 'L'],
  [/^(ml|milliliter)$/i, 'ml'],
  [/^(pkg|pck|pack|packung|packungen|paket|pakete|päcke|päckchen)$/i, 'Pkg'],
  [/^(fl|flasche|flaschen)$/i, 'Fl'],
  [/^(dose|dosen)$/i, 'Dose'],
  [/^(glas|gläser|glaeser)$/i, 'Glas'],
  [/^(becher)$/i, 'Becher'],
  [/^(bund|bünde|buende|sträußchen)$/i, 'Bund'],
  [/^(netz|netze)$/i, 'Netz'],
  [/^(btl|beutel|tüte|tüten|tuete|tueten|sack|säcke)$/i, 'Btl'],
  [/^(kasten|kästen|kaesten|kiste|kisten)$/i, 'Kasten'],
  [/^(scheibe|scheiben)$/i, 'Scheiben'],
  [/^(tafel|tafeln)$/i, 'Tafel'],
  [/^(rolle|rollen)$/i, 'Rolle'],
  [/^(stück|stueck|stk|st|mal|x|×)$/i, '×'],
];

const PROTECTED_PHRASES: Array<[RegExp, string]> = [
  [/\bsalz\s+und\s+pfeffer\b/gi, 'Salz_UND_Pfeffer'],
  [/\bessig\s+und\s+öl\b/gi, 'Essig_UND_Öl'],
  [/\bobst\s+und\s+gemüse\b/gi, 'Obst_UND_Gemüse'],
];

const KNOWN_MULTIWORD_LOWER = new Set<string>([
  ...PRODUCT_CATALOG.filter((p) => p.name.includes(' ')).map((p) => p.name.toLowerCase()),
  ...ITEM_ICON_ENTRIES.filter(([k]) => k.includes(' ')).map(([k]) => k.toLowerCase()),
]);

const MODIFIER_WORDS = new Set([
  'bio',
  'frisch',
  'frische',
  'frischer',
  'frisches',
  'rot',
  'rote',
  'roter',
  'grün',
  'grüne',
  'grüner',
  'gelb',
  'gelbe',
  'gelber',
  'weiß',
  'weiße',
  'weißer',
  'braun',
  'braune',
  'brauner',
  'groß',
  'große',
  'klein',
  'kleine',
  'fettarm',
  'fettarme',
  'laktosefrei',
  'laktosefreie',
  'vegan',
  'vegane',
  'passierte',
  'geschälte',
  'gehackte',
  'körniger',
  'gemischt',
  'gemischtes',
  'süß',
  'süße',
  'ungesüßt',
  'festkochend',
  'mehligkochend',
  'jung',
  'mittelalt',
  'mild',
  'scharf',
  'natur',
  'trocken',
]);

const SINGLE_PRODUCT_WORDS = new Set<string>([
  ...ITEM_ICON_ENTRIES.filter(([k]) => !k.includes(' ')).map(([k]) => k.toLowerCase()),
  ...PRODUCT_CATALOG.filter((p) => !p.name.includes(' ')).map((p) => p.name.toLowerCase()),
  ...PRODUCT_CATALOG.flatMap((p) => p.aliases ?? []).filter((a) => !a.includes(' ')),
]);

function isKnownStandaloneProductWord(word: string): boolean {
  const w = word.toLowerCase().replace(/[.,;:!?]+$/g, '');
  if (w.length < 3 || MODIFIER_WORDS.has(w)) return false;
  if (SINGLE_PRODUCT_WORDS.has(w)) return true;
  const trimmedVariants = [w.replace(/en$/, ''), w.replace(/n$/, ''), w.replace(/e$/, ''), w.replace(/s$/, '')];
  return trimmedVariants.some((v) => v.length >= 3 && SINGLE_PRODUCT_WORDS.has(v));
}

function normalizeUnit(token: string): string | undefined {
  for (const [pattern, unit] of UNIT_ALIASES) {
    if (pattern.test(token)) return unit;
  }
  return undefined;
}

function capitalizeGermanItem(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Trennt unpunktierte Spracherkennungs-Ketten wie
 * "3 Kartoffeln 5 Bananen 7 Kiwis 500g Mehl" oder "Kartoffeln Bananen Milch"
 * sauber an Mengen- und Produktgrenzen auf.
 */
function splitUnpunctuatedItems(chunk: string): string[] {
  const tokens = chunk.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return [chunk];

  const segments: string[] = [];
  let current: string[] = [];
  let hasProductWord = false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const next = tokens[i + 1] ?? '';
    const lower = tok.toLowerCase();
    const nextLower = next.toLowerCase();

    const isPercentFollow = nextLower.startsWith('%') || nextLower.startsWith('prozent');
    const isNumericStart =
      /^\d+(?:\.\d+)?(?:kg|kilo|kilogramm|g|gr|gramm|pfund|pfd|l|liter|ltr|ml|milliliter|pkg|pck|pack|packung(?:en)?|paket(?:e)?|fl|flaschen?|dosen?|gläser|glas|becher|bund|bünde|netze?|beutel|tüten?|btl|kasten|kästen|scheiben?|tafeln?|rollen?|stück|stk|st|x|×)?$/i.test(
        tok,
      ) && !isPercentFollow;

    const isNumberWordStart =
      GERMAN_NUMBER_WORDS[lower] !== undefined && Boolean(next) && !isPercentFollow;

    const isFractionWordStart =
      (lower === 'anderthalb' || lower === 'eineinhalb') && Boolean(next);

    const isBoundary = i > 0 && hasProductWord && (isNumericStart || isNumberWordStart || isFractionWordStart);

    if (isBoundary) {
      segments.push(current.join(' '));
      current = [tok];
      hasProductWord = false;
      continue;
    }

    current.push(tok);

    // Prüfen, ob in diesem Segment schon ein Produktwort (nicht nur Zahl/Einheit) vorkam
    const isPureQtyOrUnit =
      /^\d+(?:\.\d+)?(?:[a-zäöüß×]+)?$/i.test(tok) ||
      GERMAN_NUMBER_WORDS[lower] !== undefined ||
      normalizeUnit(lower) !== undefined ||
      lower === 'halbes' ||
      lower === 'halbe' ||
      lower === 'viertel' ||
      lower === 'dutzend' ||
      lower === 'paar' ||
      lower === 'von';

    if (!isPureQtyOrUnit) {
      hasProductWord = true;
    }
  }

  if (current.length > 0) {
    segments.push(current.join(' '));
  }

  // Zweiter Schritt: Reine Produktketten ohne Zahlen/Kommas ("Kartoffeln Bananen Milch") trennen,
  // sofern es sich nicht um eine bekannte Mehrwort-Phrase oder Adjektiv+Nomen-Kombination handelt.
  const finalChunks: string[] = [];
  for (const seg of segments) {
    const words = seg.split(/\s+/).filter(Boolean);
    const normLower = normalizeItemName(seg);
    const hasNumbers = words.some((w) => /^\d/.test(w) || GERMAN_NUMBER_WORDS[w.toLowerCase()] !== undefined);
    const hasModifier = words.some((w) => MODIFIER_WORDS.has(w.toLowerCase()));
    const isKnownMulti = KNOWN_MULTIWORD_LOWER.has(seg.toLowerCase()) || KNOWN_MULTIWORD_LOWER.has(normLower);

    if (
      !hasNumbers &&
      !hasModifier &&
      !isKnownMulti &&
      words.length >= 2 &&
      words.every((w) => isKnownStandaloneProductWord(w))
    ) {
      for (const w of words) {
        finalChunks.push(w);
      }
    } else {
      finalChunks.push(seg);
    }
  }

  return finalChunks;
}

function parseSingleChunk(
  chunk: string,
  customOverrides?: Record<string, string>,
): ParsedItem | null {
  let text = chunk
    .trim()
    .replace(/^(bitte|noch|ich brauche|wir brauchen|kauf|kaufe|hol|hole)\s+/i, '')
    .replace(/[.;!?]+$/g, '')
    .trim();

  if (!text) return null;

  let quantity = 1;
  let unit = '';
  let explicitQuantity = false;

  // Sonderfälle für Brüche & Wendungen am Anfang
  const fractionPatterns: Array<[RegExp, number]> = [
    [/^(?:ein\s+)?anderthalb\b/i, 1.5],
    [/^(?:ein\s+)?eineinhalb\b/i, 1.5],
    [/^(?:ein\s+)?halbes?\b/i, 0.5],
    [/^(?:ein\s+)?viertel\b/i, 0.25],
    [/^ein\s+dutzend\b/i, 12],
    [/^ein\s+paar\b/i, 3],
  ];

  for (const [pattern, val] of fractionPatterns) {
    const m = text.match(pattern);
    if (m) {
      quantity = val;
      explicitQuantity = true;
      text = text.slice(m[0].length).trim();
      break;
    }
  }

  // Numerische Menge am Anfang, z. B. "2 kg", "500g", "1,5 L", "6×"
  if (!explicitQuantity) {
    const numUnitMatch = text.match(
      /^(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilogramm|g|gr|gramm|pfund|pfd|l|liter|ltr|ml|milliliter|pkg|pck|packung(?:en)?|paket(?:e)?|pack|fl|flaschen?|dosen?|gläser|glas|becher|bund|bünde|netze?|beutel|tüten?|btl|kasten|kästen|scheiben?|tafeln?|rollen?|stück|stk|st|x|×)?(?=\s|$)\s*/i,
    );
    if (numUnitMatch) {
      quantity = parseFloat(numUnitMatch[1].replace(',', '.'));
      explicitQuantity = true;
      if (numUnitMatch[2]) {
        unit = normalizeUnit(numUnitMatch[2]) ?? '';
      }
      text = text.slice(numUnitMatch[0].length).trim();
    } else {
      // Deutsches Zahlwort am Anfang
      const firstWordMatch = text.match(/^([a-zäöüß]+)(?=\s|$)\s*/i);
      if (firstWordMatch) {
        const word = firstWordMatch[1].toLowerCase();
        if (GERMAN_NUMBER_WORDS[word] !== undefined) {
          quantity = GERMAN_NUMBER_WORDS[word];
          explicitQuantity = true;
          text = text.slice(firstWordMatch[0].length).trim();
        }
      }
    }
  }

  // Einheit prüfen, falls sie nach der Zahl/Wort separat steht ("zwei Kilo Kartoffeln")
  if (!unit) {
    const unitMatch = text.match(/^([a-zäöüß×]+)(?=\s|$)\s*/i);
    if (unitMatch) {
      const maybeUnit = normalizeUnit(unitMatch[1]);
      if (maybeUnit) {
        unit = maybeUnit;
        text = text.slice(unitMatch[0].length).trim();
      }
    }
  }

  // Pfund in Gramm umrechnen (1 Pfund = 500 g)
  if (unit === 'pfund') {
    quantity = Math.round(quantity * 500);
    unit = 'g';
  }

  // Füllwörter wie "von" oder "mal" entfernen ("2 Beutel von den Chips")
  text = text.replace(/^(?:von|mal|stück)\s+/i, '').trim();
  text = text.replace(/_UND_/g, ' und ');

  if (!text) return null;

  const cleanName = capitalizeGermanItem(text);
  const categoryId = guessCategoryForItem(cleanName);
  const finalUnit = unit || (explicitQuantity ? '×' : guessDefaultUnitForItem(cleanName));
  const fallbackIcon = CATEGORY_ICON_MAP.get(categoryId) ?? '📦';
  const icon = resolveItemIcon(cleanName, fallbackIcon, customOverrides);

  return {
    name: cleanName,
    quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
    unit: finalUnit || '×',
    categoryId,
    icon,
  };
}

/**
 * Zerlegt gesprochene oder getippte deutsche Einkaufs-Phrasen deterministisch
 * in strukturierte Artikel — sowohl mit Kommas ("3 Kartoffeln, 5 Bananen, 500g Mehl")
 * als auch ohne Kommas ("3 Kartoffeln 5 Bananen 7 Kiwis 500g Mehl").
 */
export function parseGermanVoiceInput(
  raw: string,
  customOverrides?: Record<string, string>,
): ParsedItem[] {
  if (!raw || !raw.trim()) return [];

  let prepared = raw.trim();
  // Dezimalkomma in Zahlen (z. B. "1,5 Liter") schützen, bevor am Listen-Komma getrennt wird
  prepared = prepared.replace(/(\d),(\d)/g, '$1.$2');
  for (const [pattern, replacement] of PROTECTED_PHRASES) {
    prepared = prepared.replace(pattern, replacement);
  }

  const rawChunks = prepared
    .split(/(?:,|;|\n|\s+(?:und|sowie|außerdem|ausserdem|plus|dazu|noch)\s+)/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const chunks = rawChunks.flatMap((c) => splitUnpunctuatedItems(c));

  const parsed: ParsedItem[] = [];
  for (const chunk of chunks) {
    const item = parseSingleChunk(chunk, customOverrides);
    if (item) {
      parsed.push(item);
    }
  }

  return parsed;
}

export const COMMON_UNITS = [
  '×',
  'g',
  'kg',
  'Pkg',
  'L',
  'ml',
  'Fl',
  'Becher',
  'Dose',
  'Glas',
  'Bund',
  'Netz',
  'Btl',
  'Rolle',
] as const;

export function formatQuantityLabel(quantity: number, unit: string): string {
  const formattedNum = Number.isInteger(quantity)
    ? String(quantity)
    : String(quantity).replace('.', ',');
  if (!unit || unit === '×') {
    return `${formattedNum}×`;
  }
  return `${formattedNum} ${unit}`;
}
