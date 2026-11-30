import { DEFAULT_CATEGORY_TEMPLATES } from '../data/defaultCategories';
import { resolveItemIcon } from '../data/itemIcons';
import { guessCategoryForItem, guessDefaultUnitForItem } from '../data/productCatalog';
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

  // Numerische Menge am Anfang, z. B. "2 kg", "500g", "1,5 L", "6x"
  if (!explicitQuantity) {
    const numUnitMatch = text.match(
      /^(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilogramm|g|gr|gramm|pfund|pfd|l|liter|ml|milliliter|pkg|pck|packung(?:en)?|paket(?:e)?|fl|flaschen?|dosen?|gläser|glas|becher|bund|bünde|netze?|beutel|tüten?|btl|kasten|kästen|scheiben?|tafeln?|rollen?|stück|stk|st|x|×)?\b\s*/i,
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
      const firstWordMatch = text.match(/^([a-zäöüß]+)\b\s*/i);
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
    const unitMatch = text.match(/^([a-zäöüß×]+)\b\s*/i);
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
 * in strukturierte Artikel (z. B. "2 Kilo Kartoffeln, ein halbes Pfund Butter und 6 Äpfel").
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

  const chunks = prepared
    .split(/(?:,|;|\n|\s+(?:und|sowie|außerdem|ausserdem|plus|dazu|noch)\s+)/i)
    .map((c) => c.trim())
    .filter(Boolean);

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
