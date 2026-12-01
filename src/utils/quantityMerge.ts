import type { ShoppingItem } from '../types/shopping';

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

export function getCanonicalProductKey(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[.,;:!?]+$/g, '')
    .replace(/^(?:der|die|das|ein|eine|einen)\s+/i, '')
    .replace(/\s+/g, ' ')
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

export function findMergeableOpenItemIndex(
  items: ShoppingItem[],
  candidate: { name: string; quantity: number; unit: string },
): { index: number; merged: { quantity: number; unit: string } } | null {
  const candidateKey = getCanonicalProductKey(candidate.name);
  if (!candidateKey) return null;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.deletedAt || it.checked) continue;
    if (getCanonicalProductKey(it.name) !== candidateKey) continue;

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
