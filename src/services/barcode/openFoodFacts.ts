import { DEFAULT_CATEGORY_TEMPLATES } from '../../data/defaultCategories';
import { resolveItemIcon } from '../../data/itemIcons';
import { guessCategoryForItem } from '../../data/productCatalog';
import type { ProductMemory } from '../../types/shopping';
import { normalizeUnitCanonical } from '../../utils/quantityMerge';

export interface BarcodeLookupResult {
  found: boolean;
  source: 'local' | 'openfoodfacts' | 'none';
  ean: string;
  name: string;
  brand?: string;
  quantity: number;
  unit: string;
  categoryId: string;
  icon: string;
  note?: string;
  remoteImageUrl?: string;
}

const CATEGORY_ICON_MAP = new Map(DEFAULT_CATEGORY_TEMPLATES.map((c) => [c.id, c.icon]));

const OFF_CATEGORY_RULES: Array<[RegExp, string]> = [
  [/\b(?:dairies|milks|cheeses|yogurts|fermented-milk|butters|creams|plant-milks)\b/i, 'dairy'],
  [/\b(?:beverages|waters|juices|sodas|coffees|teas|beers|wines|alcoholic)\b/i, 'drinks'],
  [/\b(?:breads|bakery|pastries|viennoiseries|biscuits-and-cakes|toast)\b/i, 'bakery'],
  [/\b(?:meats|poultry|charcuterie|sausages|beef|pork|chicken)\b/i, 'meat'],
  [/\b(?:seafood|fishes|salmon|tuna)\b/i, 'fish'],
  [/\b(?:fruits|vegetables|fresh-foods|salads)\b/i, 'produce'],
  [/\b(?:frozen|ice-creams)\b/i, 'frozen'],
  [/\b(?:snacks|chocolates|biscuits|sweets|candies|chips)\b/i, 'snacks'],
  [/\b(?:pastas|rices|canned|sauces|cereals|legumes|oils)\b/i, 'pantry'],
  [/\b(?:spices|baking|flours|sugars)\b/i, 'baking'],
  [/\b(?:cleaning|hygiene|cosmetics|body-care|detergents|paper-goods)\b/i, 'household'],
];

/**
 * Parst typische OpenFoodFacts-Mengenangaben wie "500 g", "1,5 L", "6 x 1,5 l", "250ml".
 */
export function parseOffQuantity(rawQty?: string): { quantity: number; unit: string } {
  if (!rawQty || !rawQty.trim()) {
    return { quantity: 1, unit: '×' };
  }

  const normalized = rawQty.trim().replace(',', '.');

  // Multipack z. B. "6 x 1.5 l" oder "4 x 125 g" -> Anzahl Packungen bzw. Gesamtmenge
  const multiMatch = normalized.match(
    /^(\d+)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*([a-zA-ZäöüÄÖÜß]+)?/i,
  );
  if (multiMatch) {
    const count = parseInt(multiMatch[1], 10);
    const singleAmt = parseFloat(multiMatch[2]);
    const unitRaw = multiMatch[3];
    if (Number.isFinite(count) && count > 0 && Number.isFinite(singleAmt) && singleAmt > 0) {
      const unit = normalizeUnitCanonical(unitRaw);
      if (unit === 'L' || unit === 'ml') {
        const totalMl = (unit === 'L' ? singleAmt * 1000 : singleAmt) * count;
        return totalMl >= 1000
          ? { quantity: Math.round((totalMl / 1000) * 100) / 100, unit: 'L' }
          : { quantity: Math.round(totalMl), unit: 'ml' };
      }
      if (unit === 'kg' || unit === 'g') {
        const totalG = (unit === 'kg' ? singleAmt * 1000 : singleAmt) * count;
        return totalG >= 1000
          ? { quantity: Math.round((totalG / 1000) * 100) / 100, unit: 'kg' }
          : { quantity: Math.round(totalG), unit: 'g' };
      }
      return { quantity: count, unit: 'Pkg' };
    }
  }

  const singleMatch = normalized.match(/(\d+(?:\.\d+)?)\s*([a-zA-ZäöüÄÖÜß]+)?/);
  if (singleMatch) {
    const qty = parseFloat(singleMatch[1]);
    const unit = normalizeUnitCanonical(singleMatch[2]);
    if (Number.isFinite(qty) && qty > 0) {
      return { quantity: Math.round(qty * 100) / 100, unit };
    }
  }

  return { quantity: 1, unit: '×' };
}

export function mapOffCategoriesToKorbly(tags?: string[]): string | undefined {
  if (!tags || tags.length === 0) return undefined;
  const joined = tags.join(' ').toLowerCase();
  for (const [pattern, catId] of OFF_CATEGORY_RULES) {
    if (pattern.test(joined)) return catId;
  }
  return undefined;
}

interface OffApiResponse {
  status?: number;
  product?: {
    product_name?: string;
    product_name_de?: string;
    brands?: string;
    quantity?: string;
    categories_tags?: string[];
    image_front_small_url?: string;
  };
}

/**
 * Sucht ein EAN-/UPC-Produkt zuerst offline im eigenen Produktgedächtnis
 * und fragt sonst OpenFoodFacts v2 mit Timeout ab.
 */
export async function lookupBarcodeProduct(
  ean: string,
  productMemories: Record<string, ProductMemory>,
  customIcons?: Record<string, string>,
  customCategories?: Record<string, string>,
): Promise<BarcodeLookupResult> {
  const cleanEan = ean.replace(/\D/g, '');
  if (!cleanEan) {
    return {
      found: false,
      source: 'none',
      ean: '',
      name: '',
      quantity: 1,
      unit: '×',
      categoryId: 'other',
      icon: '📦',
    };
  }

  // 1. Offline-Lookup im lokalen Produktgedächtnis
  const localMatch = Object.values(productMemories).find((m) => m.ean === cleanEan);
  if (localMatch) {
    const categoryId = guessCategoryForItem(localMatch.displayName, customCategories);
    const fallbackIcon = CATEGORY_ICON_MAP.get(categoryId) ?? '📦';
    const icon = resolveItemIcon(localMatch.displayName, fallbackIcon, customIcons);
    return {
      found: true,
      source: 'local',
      ean: cleanEan,
      name: localMatch.displayName,
      brand: localMatch.preferredBrand,
      quantity: localMatch.defaultQuantity ?? 1,
      unit: localMatch.defaultUnit ?? '×',
      categoryId,
      icon,
      note:
        [localMatch.preferredBrand, localMatch.preferredNote].filter(Boolean).join(' · ') ||
        undefined,
    };
  }

  // 2. OpenFoodFacts API v2 Lookup (ohne API-Key)
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 8000);

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      cleanEan,
    )}.json?fields=product_name,product_name_de,brands,quantity,categories_tags,image_front_small_url`;

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as OffApiResponse;
    if (data.status !== 1 || !data.product) {
      return {
        found: false,
        source: 'none',
        ean: cleanEan,
        name: '',
        quantity: 1,
        unit: '×',
        categoryId: 'other',
        icon: '📦',
      };
    }

    const p = data.product;
    const rawName = (p.product_name_de || p.product_name || '').trim();
    if (!rawName) {
      return {
        found: false,
        source: 'none',
        ean: cleanEan,
        name: '',
        quantity: 1,
        unit: '×',
        categoryId: 'other',
        icon: '📦',
      };
    }

    const brand = p.brands?.split(',')[0]?.trim() || undefined;
    const { quantity, unit } = parseOffQuantity(p.quantity);
    const guessed = guessCategoryForItem(rawName, customCategories);
    const categoryId =
      guessed !== 'other'
        ? guessed
        : mapOffCategoriesToKorbly(p.categories_tags) ?? 'other';
    const fallbackIcon = CATEGORY_ICON_MAP.get(categoryId) ?? '📦';
    const icon = resolveItemIcon(rawName, fallbackIcon, customIcons);

    return {
      found: true,
      source: 'openfoodfacts',
      ean: cleanEan,
      name: rawName,
      brand,
      quantity,
      unit,
      categoryId,
      icon,
      note: brand,
      remoteImageUrl: p.image_front_small_url || undefined,
    };
  } catch {
    return {
      found: false,
      source: 'none',
      ean: cleanEan,
      name: '',
      quantity: 1,
      unit: '×',
      categoryId: 'other',
      icon: '📦',
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}
