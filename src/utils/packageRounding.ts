import { normalizeItemName } from '../data/itemIcons';
import type { ParsedItem } from '../types/shopping';
import { combineQuantities, getCanonicalProductKey, normalizeUnitCanonical } from './quantityMerge';
import { formatQuantityLabel } from './voiceParser';

interface PackRule {
  test: (normName: string) => boolean;
  round: (qty: number, unit: string, normName: string) => { quantity: number; unit: string } | null;
}

function roundStep(value: number, step: number): number {
  if (value <= 0) return step;
  return Math.ceil(value / step) * step;
}

function toGramsOrKg(grams: number): { quantity: number; unit: string } {
  if (grams >= 1000) {
    return { quantity: Math.round((grams / 1000) * 100) / 100, unit: 'kg' };
  }
  return { quantity: Math.round(grams), unit: 'g' };
}

function toMlOrLiter(ml: number): { quantity: number; unit: string } {
  if (ml >= 1000) {
    return { quantity: Math.round((ml / 1000) * 100) / 100, unit: 'L' };
  }
  return { quantity: Math.round(ml), unit: 'ml' };
}

function toBaseGrams(qty: number, unit: string): number | null {
  const u = normalizeUnitCanonical(unit);
  if (u === 'g') return qty;
  if (u === 'kg') return qty * 1000;
  if (u === 'EL') return qty * 15;
  if (u === 'TL') return qty * 5;
  return null;
}

function toBaseMl(qty: number, unit: string): number | null {
  const u = normalizeUnitCanonical(unit);
  if (u === 'ml') return qty;
  if (u === 'L') return qty * 1000;
  if (u === 'EL') return qty * 15;
  if (u === 'TL') return qty * 5;
  if (u === 'Tasse') return qty * 240;
  return null;
}

const DISCRETE_CONTAINER_UNITS = new Set([
  '×',
  'Pkg',
  'Dose',
  'Glas',
  'Fl',
  'Becher',
  'Bund',
  'Netz',
  'Btl',
  'Rolle',
  'Kopf',
  'Stange',
  'Tafel',
  'Kasten',
]);

const RETAIL_PACK_RULES: PackRule[] = [
  // 1. Milch & Pflanzendrinks (exkl. Kokosmilch, die kommt in Dosen) -> 1 L-Packungen
  {
    test: (n) =>
      /\b(?:vollmilch|frischmilch|h-milch|milch|hafermilch|haferdrink|mandelmilch|mandeldrink|sojamilch|sojadrink|reismilch)\b/i.test(
        n,
      ) && !/kokosmilch|kondensmilch|buttermilch/i.test(n),
    round: (qty, unit) => {
      const ml = toBaseMl(qty, unit);
      if (ml === null) {
        return normalizeUnitCanonical(unit) === '×'
          ? { quantity: Math.max(1, Math.ceil(qty)), unit: 'L' }
          : null;
      }
      return toMlOrLiter(roundStep(ml, 1000));
    },
  },
  // Buttermilch / Kefir -> 500 ml
  {
    test: (n) => /\b(?:buttermilch|kefir)\b/i.test(n),
    round: (qty, unit) => {
      const ml = toBaseMl(qty, unit);
      if (ml === null) return null;
      return toMlOrLiter(roundStep(ml, 500));
    },
  },
  // 2. Hackfleisch -> 500 g-Packungen (ab 1 kg in kg)
  {
    test: (n) => /\bhack(?:fleisch)?\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 500));
    },
  },
  // 3. Geflügel / Fleisch (Hähnchenbrust, Putenbrust, Geschnetzeltes, Gulasch, Schnitzel) -> 400 g-Schritte
  {
    test: (n) =>
      /\b(?:hähnchenbrust|hähnchen|hühnchen|putenbrust|pute|geschnetzeltes|gulasch|schweinefilet|rindfleisch|schweinefleisch)\b/i.test(
        n,
      ),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      if (g <= 400) return { quantity: 400, unit: 'g' };
      if (g <= 500) return { quantity: 500, unit: 'g' };
      if (g <= 800) return { quantity: 800, unit: 'g' };
      return toGramsOrKg(roundStep(g, 500));
    },
  },
  // Speck / Bacon -> 125 g; Schinken / Salami -> 150 g
  {
    test: (n) => /\b(?:speck|speckwürfel|bacon)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 125));
    },
  },
  {
    test: (n) => /\b(?:kochschinken|schinken|salami)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 150));
    },
  },
  // 4. Butter / Margarine -> 250 g
  {
    test: (n) => /\b(?:butter|margarine)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 250));
    },
  },
  // 5. Sahne -> 200 ml; Schmand / Crème fraîche / Saure Sahne -> 200 g
  {
    test: (n) => /\b(?:schlagsahne|sahne|kochsahne|creme fine)\b/i.test(n) && !/saure sahne/i.test(n),
    round: (qty, unit) => {
      const ml = toBaseMl(qty, unit) ?? toBaseGrams(qty, unit);
      if (ml === null) return null;
      return toMlOrLiter(roundStep(ml, 200));
    },
  },
  {
    test: (n) => /\b(?:schmand|crème fraîche|creme fraiche|saure sahne|frischkäse)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit) ?? toBaseMl(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 200));
    },
  },
  // Quark / Mascarpone / Ricotta -> 250 g; Joghurt / Skyr -> 500 g
  {
    test: (n) => /\b(?:quark|speisequark|mascarpone|ricotta)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit) ?? toBaseMl(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 250));
    },
  },
  {
    test: (n) => /\b(?:joghurt|naturjoghurt|skyr)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit) ?? toBaseMl(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 500));
    },
  },
  // 6. Mozzarella -> 125 g; Parmesan / Reibekäse -> 150 g; Gouda / Feta / Käse -> 200 g
  {
    test: (n) => /\bmozzarella\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 125));
    },
  },
  {
    test: (n) => /\b(?:parmesan|grana padano|pecorino|reibekäse|geriebener käse)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 150));
    },
  },
  {
    test: (n) => /\b(?:gouda|emmentaler|cheddar|feta|hirtenkäse|schafskäse|käse)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 200));
    },
  },
  // 7. Eier -> 6er / 10er / 12er Kartons
  {
    test: (n) => /^(?:eier|ei)$/i.test(n),
    round: (qty, unit) => {
      const u = normalizeUnitCanonical(unit);
      if (u !== '×' && u !== 'Pkg') return null;
      if (u === 'Pkg') return { quantity: Math.max(1, Math.ceil(qty)), unit: 'Pkg' };
      const c = Math.ceil(qty);
      if (c <= 6) return { quantity: 6, unit: '×' };
      if (c <= 10) return { quantity: 10, unit: '×' };
      if (c <= 12) return { quantity: 12, unit: '×' };
      if (c <= 16) return { quantity: 16, unit: '×' };
      if (c <= 20) return { quantity: 20, unit: '×' };
      return { quantity: roundStep(c, 10), unit: '×' };
    },
  },
  // 8. Mehl / Zucker -> 1 kg; Puderzucker -> 250 g
  {
    test: (n) => /\bpuderzucker\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 250));
    },
  },
  {
    test: (n) => /\b(?:mehl|weizenmehl|dinkelmehl|roggenmehl|zucker|brauner zucker)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 1000));
    },
  },
  // 9. Pasta, Reis, Haferflocken, Hülsenfrüchte -> 500 g
  {
    test: (n) =>
      /\b(?:spaghetti|nudeln|pasta|penne|fusilli|tagliatelle|lasagneplatten|reis|basmatireis|jasminreis|risottoreis|haferflocken|paniermehl|semmelbrösel|grieß|linsen|couscous|quinoa)\b/i.test(
        n,
      ),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 500));
    },
  },
  // 10. Passierte Tomaten -> 500 g; Dosentomaten / Kokosmilch / Bohnen / Mais -> Dose (400 g/ml)
  {
    test: (n) => /\bpassierte tomaten\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit) ?? toBaseMl(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 500));
    },
  },
  {
    test: (n) =>
      /\b(?:dosentomaten|gehackte tomaten|geschälte tomaten|stückige tomaten|kokosmilch|kichererbsen|kidneybohnen|mais)\b/i.test(
        n,
      ),
    round: (qty, unit) => {
      const u = normalizeUnitCanonical(unit);
      if (u === 'Dose') return { quantity: Math.max(1, Math.ceil(qty)), unit: 'Dose' };
      const amt = toBaseGrams(qty, unit) ?? toBaseMl(qty, unit);
      if (amt === null) return null;
      return { quantity: Math.max(1, Math.ceil(amt / 400)), unit: 'Dose' };
    },
  },
  // Tomatenmark -> Tube (1×)
  {
    test: (n) => /\btomatenmark\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return { quantity: Math.max(1, Math.ceil(g / 200)), unit: '×' };
    },
  },
  // 11. Kartoffeln -> 1 kg; Karotten -> 500 g; Champignons / Kirschtomaten / Beeren -> 250 g; Spinat / Rucola -> 125 g
  {
    test: (n) => /\bkartoffeln?\b/i.test(n) && !/süßkartoffel/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 1000));
    },
  },
  {
    test: (n) => /\b(?:karotten?|möhren?|mohrrüben?)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 500));
    },
  },
  {
    test: (n) =>
      /\b(?:champignons?|pilze|kirschtomaten|cherrytomaten|erdbeeren|heidelbeeren|blaubeeren|himbeeren)\b/i.test(
        n,
      ),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 250));
    },
  },
  {
    test: (n) => /\b(?:babyspinat|spinat|rucola|feldsalat)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return toGramsOrKg(roundStep(g, 125));
    },
  },
  // 12. Knoblauchzehen -> 1× Knoblauch; Frische Kräuter -> 1 Bund
  {
    test: (n) => /\bknoblauch\b/i.test(n),
    round: (qty, unit) => {
      const u = normalizeUnitCanonical(unit);
      if (u === 'Zehe' || u === 'EL' || u === 'TL') {
        return { quantity: Math.max(1, Math.ceil(qty / 8)), unit: '×' };
      }
      return null;
    },
  },
  {
    test: (n) =>
      /\b(?:petersilie|schnittlauch|koriander|dill|frühlingszwiebeln|lauchzwiebeln|radieschen)\b/i.test(
        n,
      ),
    round: (qty, unit) => {
      const u = normalizeUnitCanonical(unit);
      if (u === 'Bund' || u === 'Zweig' || u === 'EL' || u === 'TL') {
        return { quantity: u === 'Bund' ? Math.max(1, Math.ceil(qty)) : 1, unit: 'Bund' };
      }
      return null;
    },
  },
  // 13. Saft -> 1 L; Wein -> 1 Fl; Hefe -> 1×
  {
    test: (n) => /\b(?:apfelsaft|orangensaft|saft)\b/i.test(n),
    round: (qty, unit) => {
      const ml = toBaseMl(qty, unit);
      if (ml === null) return null;
      return toMlOrLiter(roundStep(ml, 1000));
    },
  },
  {
    test: (n) => /\b(?:weißwein|rotwein|wein)\b/i.test(n),
    round: (qty, unit) => {
      const ml = toBaseMl(qty, unit);
      if (ml === null) return null;
      return { quantity: Math.max(1, Math.ceil(ml / 750)), unit: 'Fl' };
    },
  },
  {
    test: (n) => /\b(?:frischhefe|hefe)\b/i.test(n),
    round: (qty, unit) => {
      const g = toBaseGrams(qty, unit);
      if (g === null) return null;
      return { quantity: Math.max(1, Math.ceil(g / 42)), unit: '×' };
    },
  },
];

/**
 * Rundet eine einzelne Rezeptzutat (z. B. "80 ml Milch", "100 g Hackfleisch")
 * auf eine reale deutsche Supermarkt-Packungsgröße.
 */
export function roundRecipeItemToRetailPack(item: ParsedItem): ParsedItem {
  if (item.isPantryStaple) return item;

  const norm = normalizeItemName(item.name);
  const origUnit = normalizeUnitCanonical(item.unit);
  const origQty = item.quantity;

  let rounded: { quantity: number; unit: string } | null = null;

  for (const rule of RETAIL_PACK_RULES) {
    if (rule.test(norm)) {
      rounded = rule.round(origQty, origUnit, norm);
      if (rounded) break;
    }
  }

  // Allgemeiner Fallback für alle übrigen Artikel: keine gebrochenen Packungen / EL / Kleinstmengen
  if (!rounded) {
    if (DISCRETE_CONTAINER_UNITS.has(origUnit)) {
      const ceiled = Math.max(1, Math.ceil(origQty));
      if (ceiled !== origQty) {
        rounded = { quantity: ceiled, unit: origUnit };
      }
    } else if (origUnit === 'Scheiben') {
      rounded = { quantity: Math.max(1, Math.ceil(origQty / 10)), unit: 'Pkg' };
    } else if (origUnit === 'EL' || origUnit === 'TL' || origUnit === 'Tasse' || origUnit === 'Zweig' || origUnit === 'Zehe') {
      rounded = { quantity: 1, unit: '×' };
    } else if (origUnit === 'ml' && origQty < 200) {
      rounded = { quantity: 250, unit: 'ml' };
    } else if (origUnit === 'g' && origQty < 100) {
      rounded = { quantity: 100, unit: 'g' };
    }
  }

  if (!rounded) return item;

  const changed =
    Math.abs(rounded.quantity - origQty) > 0.001 ||
    normalizeUnitCanonical(rounded.unit) !== origUnit;

  if (!changed) return item;

  return {
    ...item,
    quantity: rounded.quantity,
    unit: rounded.unit,
    roundedFrom: item.roundedFrom ?? formatQuantityLabel(origQty, origUnit),
  };
}

/**
 * Bereitet erkannte Rezept-Artikel für die Einkaufsliste vor:
 * 1. Fasst doppelte Zutaten innerhalb desselben Rezepts vor dem Runden zusammen
 *    (z. B. 80 ml Milch + 120 ml Milch = 200 ml -> 1x auf 1 L runden statt 2 L).
 * 2. Rundet Nicht-Vorratsartikel optional auf reale Supermarkt-Packungen.
 */
export function prepareRecipeItemsForShopping(
  items: ParsedItem[],
  options: { roundToRetailPacks?: boolean } = {},
): ParsedItem[] {
  const { roundToRetailPacks = true } = options;

  const aggregated: ParsedItem[] = [];
  for (const raw of items) {
    const item: ParsedItem = {
      ...raw,
      unit: normalizeUnitCanonical(raw.unit),
    };
    if (item.isPantryStaple) {
      aggregated.push(item);
      continue;
    }

    const key = getCanonicalProductKey(item.name);
    let merged = false;
    for (let i = 0; i < aggregated.length; i++) {
      const existing = aggregated[i];
      if (existing.isPantryStaple) continue;
      if (getCanonicalProductKey(existing.name) !== key) continue;
      const combined = combineQuantities(
        existing.quantity,
        existing.unit,
        item.quantity,
        item.unit,
        existing.name,
      );
      if (combined) {
        aggregated[i] = {
          ...existing,
          quantity: combined.quantity,
          unit: combined.unit,
          note: existing.note || item.note,
        };
        merged = true;
        break;
      }
    }
    if (!merged) {
      aggregated.push(item);
    }
  }

  if (!roundToRetailPacks) {
    return aggregated;
  }

  return aggregated.map((it) => roundRecipeItemToRetailPack(it));
}
