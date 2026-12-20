import { DEFAULT_CATEGORY_TEMPLATES } from '../data/defaultCategories';
import { ITEM_ICON_ENTRIES, normalizeItemName, resolveItemVisual } from '../data/itemIcons';
import { isPantryStaple } from '../data/pantryStaples';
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
  [/^(pkg|pck\.?|pk\.?|pack|packung|packungen|paket|pakete|päcke|päckchen)$/i, 'Pkg'],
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
  [/^(el|esslöffel|essloeffel)$/i, 'EL'],
  [/^(tl|teelöffel|teeloeffel)$/i, 'TL'],
  [/^(prise|prisen|msp\.?|messerspitze)$/i, 'Prise'],
  [/^(tasse|tassen)$/i, 'Tasse'],
  [/^(zehe|zehen)$/i, 'Zehe'],
  [/^(stange|stangen)$/i, 'Stange'],
  [/^(zweig|zweige)$/i, 'Zweig'],
  [/^(kopf|köpfe|koepfe)$/i, 'Kopf'],
  [/^(würfel|wuerfel|knolle|knollen|handvoll|spritzer|schuss|stück|stueck|stk|st|mal|x|×)$/i, '×'],
];

const PROTECTED_PHRASES: Array<[RegExp, string]> = [
  [/\bsalz\s*(?:und|&|\/)\s*pfeffer\b/gi, 'Salz_UND_Pfeffer'],
  [/\bessig\s*(?:und|&|\/)\s*öl\b/gi, 'Essig_UND_Öl'],
  [/\bobst\s*(?:und|&|\/)\s*gemüse\b/gi, 'Obst_UND_Gemüse'],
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

function replaceFractionsAndRanges(text: string): string {
  return text
    .replace(/(\d+)\s*½/g, (_, n) => `${Number(n) + 0.5}`)
    .replace(/(\d+)\s*¼/g, (_, n) => `${Number(n) + 0.25}`)
    .replace(/(\d+)\s*¾/g, (_, n) => `${Number(n) + 0.75}`)
    .replace(/½/g, '0.5')
    .replace(/¼/g, '0.25')
    .replace(/¾/g, '0.75')
    .replace(/⅓/g, '0.33')
    .replace(/⅔/g, '0.67')
    // ASCII-Brüche (z. B. "1 1/2" -> "1.5", "1/2" -> "0.5")
    .replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g, (_, whole, num, den) => {
      const d = Number(den);
      return d > 0 ? String(Math.round((Number(whole) + Number(num) / d) * 100) / 100) : whole;
    })
    .replace(/(^|\s)(\d+)\s*\/\s*(\d+)(?=\s|$|[a-zäöüß])/gi, (_, lead, num, den) => {
      const d = Number(den);
      if (d <= 0) return `${lead}${num}`;
      return `${lead}${Math.round((Number(num) / d) * 100) / 100}`;
    })
    // Mengenbereiche (z. B. "1-2", "200–250 g", "1 bis 2") -> oberen Wert verwenden
    .replace(/(\d+(?:[.,]\d+)?)\s*(?:-|–|—|bis)\s*(\d+(?:[.,]\d+)?)/gi, '$2');
}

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
      /^\d+(?:\.\d+)?(?:kg|kilo|kilogramm|g|gr|gramm|pfund|pfd|l|liter|ltr|ml|milliliter|pkg|pck|pack|packung(?:en)?|paket(?:e)?|fl|flaschen?|dosen?|gläser|glas|becher|bund|bünde|netze?|beutel|tüten?|btl|kasten|kästen|scheiben?|tafeln?|rollen?|el|tl|stück|stk|st|x|×)?$/i.test(
        tok,
      ) && !isPercentFollow;

    const isNumberWordStart =
      GERMAN_NUMBER_WORDS[lower] !== undefined && Boolean(next) && !isPercentFollow;

    const isFractionWordStart =
      (lower === 'anderthalb' || lower === 'eineinhalb') && Boolean(next);

    const isBoundary =
      i > 0 && hasProductWord && (isNumericStart || isNumberWordStart || isFractionWordStart);

    if (isBoundary) {
      segments.push(current.join(' '));
      current = [tok];
      hasProductWord = false;
      continue;
    }

    current.push(tok);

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

export interface ParseOptions {
  customIcons?: Record<string, string>;
  customCategories?: Record<string, string>;
  customPantryStaples?: string[];
  rawLineContext?: string;
}

function parseSingleChunk(chunk: string, options: ParseOptions = {}): ParsedItem | null {
  const { customIcons, customCategories, customPantryStaples, rawLineContext } = options;

  let text = chunk
    .trim()
    .replace(/^(bitte|noch|ich brauche|wir brauchen|kauf|kaufe|hol|hole|ca\.?|etwa|circa|evtl\.?|ggf\.?|etwas|wenig|einige|eine prise|n\.\s*b\.?)\s+/i, '')
    .replace(/\b(?:nach geschmack|nach bedarf|nach belieben|n\.\s*b\.?|zum braten|zum anbraten|zum kochen|zum abschmecken|zum garnieren|zum bestreuen|zum bestäuben|zum einfetten|für die form|frisch gemahlen)\b/gi, '')
    .replace(/[.;!?]+$/g, '')
    .trim();

  if (!text) return null;

  let quantity = 1;
  let unit = '';
  let explicitQuantity = false;

  const fractionPatterns: Array<[RegExp, number]> = [
    [/^(?:ein\s+)?anderthalb\b/i, 1.5],
    [/^(?:ein\s+)?eineinhalb\b/i, 1.5],
    [/^(?:ein\s+)?halbes?\b/i, 0.5],
    [/^(?:ein\s+)?viertel\b/i, 0.25],
    [/^ein\s+dutzend\b/i, 12],
    [/^ein\s+paar\b/i, 3],
    [/^(?:mehrere|etliche|diverse)\b/i, 3],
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

  if (!explicitQuantity) {
    const numUnitMatch = text.match(
      /^(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilogramm|g|gr|gramm|pfund|pfd|l|liter|ltr|ml|milliliter|pkg|pck\.?|pk\.?|packung(?:en)?|paket(?:e)?|pack|fl|flaschen?|dosen?|gläser|glas|becher|bund|bünde|netze?|beutel|tüten?|btl|kasten|kästen|scheiben?|tafeln?|rollen?|el|esslöffel|tl|teelöffel|tassen?|prisen?|msp\.?|messerspitze|zehen?|stangen?|zweige?|köpfe|kopf|würfel|knollen?|stück|stk|st|x|×)?(?=\s|$)\s*/i,
    );
    if (numUnitMatch) {
      quantity = parseFloat(numUnitMatch[1].replace(',', '.'));
      explicitQuantity = true;
      if (numUnitMatch[2]) {
        unit = normalizeUnit(numUnitMatch[2]) ?? '';
      }
      text = text.slice(numUnitMatch[0].length).trim();
    } else {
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

  if (!unit) {
    const unitMatch = text.match(/^([a-zäöüß×.]+)(?=\s|$)\s*/i);
    if (unitMatch) {
      const maybeUnit = normalizeUnit(unitMatch[1]);
      if (maybeUnit) {
        unit = maybeUnit;
        text = text.slice(unitMatch[0].length).trim();
      }
    }
  }

  if (unit === 'pfund') {
    quantity = Math.round(quantity * 500);
    unit = 'g';
  }

  text = text
    .replace(/^(?:von|mal|stück|kl\.?|gr\.?|kleine[rs]?|große[rs]?|mittelgroße[rs]?)\s+/i, '')
    .replace(/,\s*(?:fein\s+|grob\s+|klein\s+)?(?:gehackt|gewürfelt|geschnitten|in\s+scheiben|gerieben|geschält|klein\s+geschnitten|abgetropft|entkernt|halbiert|geviertelt)$/i, '')
    .trim();
  text = text.replace(/_UND_/g, ' und ');

  if (!text) return null;

  const cleanName = capitalizeGermanItem(text);
  const categoryId = guessCategoryForItem(cleanName, customCategories);
  const finalUnit = unit || (explicitQuantity ? '×' : guessDefaultUnitForItem(cleanName));
  const fallbackIcon = CATEGORY_ICON_MAP.get(categoryId) ?? '📦';
  const visual = resolveItemVisual(cleanName, fallbackIcon, customIcons);
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
  const staple = isPantryStaple(
    cleanName,
    rawLineContext ?? chunk,
    customPantryStaples,
    safeQty,
    finalUnit,
  );

  return {
    name: cleanName,
    quantity: safeQty,
    unit: finalUnit || '×',
    categoryId,
    icon: visual.icon,
    iconId: visual.iconId,
    isPantryStaple: staple,
  };
}

/**
 * Zerlegt gesprochene oder kopierte deutsche Einkaufs-Phrasen deterministisch
 * in strukturierte Artikel — sowohl mit Kommas ("3 Kartoffeln, 5 Bananen, 500g Mehl")
 * als auch ohne Kommas ("3 Kartoffeln 5 Bananen 7 Kiwis 500g Mehl").
 */
export function parseGermanVoiceInput(
  raw: string,
  customOverrides?: Record<string, string> | ParseOptions,
): ParsedItem[] {
  if (!raw || !raw.trim()) return [];

  const options: ParseOptions =
    customOverrides &&
    ('customIcons' in customOverrides ||
      'customCategories' in customOverrides ||
      'customPantryStaples' in customOverrides ||
      'rawLineContext' in customOverrides)
      ? (customOverrides as ParseOptions)
      : { customIcons: customOverrides as Record<string, string> | undefined };

  let prepared = replaceFractionsAndRanges(raw.trim());
  prepared = prepared.replace(/(\d),(\d)/g, '$1.$2');
  // Rezept-Zusätze und Ungefähr-Angaben vor dem Trennen entfernen (z. B. "ca. 2 Zwiebeln, gewürfelt")
  prepared = prepared
    .replace(/\b(?:ca\.?|circa|etwa|evtl\.?|ggf\.?|etwas|wenig|einige|eine\s+prise|n\.\s*b\.?)\s+/gi, '')
    .replace(/,\s*(?:fein\s+|grob\s+|klein\s+)?(?:gehackt|gewürfelt|geschnitten|in\s+scheiben|gerieben|geschält|abgetropft|entkernt|halbiert|geviertelt|frisch\s+gemahlen)\b/gi, '')
    .replace(/\b(?:nach\s+geschmack|nach\s+bedarf|nach\s+belieben|n\.\s*b\.?|zum\s+braten|zum\s+anbraten|zum\s+kochen|zum\s+abschmecken|zum\s+garnieren|zum\s+bestreuen|zum\s+bestäuben|zum\s+einfetten|für\s+die\s+form|frisch\s+gemahlen)\b/gi, '');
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
    const item = parseSingleChunk(chunk, {
      ...options,
      rawLineContext: options.rawLineContext ?? chunk,
    });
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
