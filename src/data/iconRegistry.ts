import { GENERATED_ICONS, ICON_CATEGORY_LABELS, type GeneratedIconEntry } from './iconRegistry.generated';
import { EXTRA_GENERATED_ICONS } from './iconRegistryExtra.generated';

export type IconEntry = GeneratedIconEntry;
export { ICON_CATEGORY_LABELS };
export const ICON_REGISTRY: IconEntry[] = [...GENERATED_ICONS, ...EXTRA_GENERATED_ICONS];

function stripVariationSelector(emoji: string): string {
  return emoji.replace(/\uFE0F/g, '');
}

function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss');
}

const BY_ID = new Map<string, IconEntry>(ICON_REGISTRY.map((e) => [e.id, e]));
const BY_EMOJI = new Map<string, IconEntry>();
// Fluent flat icons bevorzugen für Emoji-Fallbacks
for (const entry of GENERATED_ICONS) {
  const key = stripVariationSelector(entry.emoji);
  if (!BY_EMOJI.has(key)) BY_EMOJI.set(key, entry);
}

const SOURCE_ORDER: Record<string, number> = { fe: 0, ff: 1, fi: 2 };

const SEARCH_INDEX = ICON_REGISTRY.map((e) => ({
  entry: e,
  haystack: fold(`${e.label} ${e.keywords}`),
  labelFold: fold(e.label),
  srcRank: SOURCE_ORDER[e.id.slice(0, 2)] ?? 3,
}));

export function isIconId(value: string | undefined): boolean {
  return Boolean(value && /^(fe|ff|fi):/.test(value) && BY_ID.has(value));
}

export function getIconEntry(iconId: string | undefined): IconEntry | undefined {
  return iconId ? BY_ID.get(iconId) : undefined;
}

export function getIconEntryForEmoji(emoji: string | undefined): IconEntry | undefined {
  return emoji ? BY_EMOJI.get(stripVariationSelector(emoji)) : undefined;
}

/** Relative URL des Offline-Sprites (funktioniert im Web, in der Android-APK und in Tauri). */
export function getSpriteHref(entry: IconEntry): string {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  if (entry.id.startsWith('ff:')) {
    return `${base}icons-db/sprite-iconito.svg#ff-${entry.id.slice(3)}`;
  }
  if (entry.id.startsWith('fi:')) {
    return `${base}icons-db/sprite-food.svg#fi-${entry.id.slice(3)}`;
  }
  return `${base}icons-db/sprite-fluent.svg#fe-${entry.id.slice(3)}`;
}

export function getIconViewBox(entry: IconEntry): string {
  if (entry.id.startsWith('ff:')) return '0 0 1024 1024';
  if (entry.id.startsWith('fi:')) return '0 0 48 48';
  return '0 0 32 32';
}

const BADGE_PALETTE: Record<string, { bg: string; fg: string }> = {
  obst: { bg: '#ffe4e6', fg: '#be123c' },
  gemuese: { bg: '#dcfce7', fg: '#15803d' },
  backwaren: { bg: '#fef3c7', fg: '#b45309' },
  kuehlregal: { bg: '#e0f2fe', fg: '#0369a1' },
  fleisch: { bg: '#fee2e2', fg: '#b91c1c' },
  vorrat: { bg: '#ffedd5', fg: '#c2410c' },
  snacks: { bg: '#fef9c3', fg: '#a16207' },
  getraenke: { bg: '#e0e7ff', fg: '#4338ca' },
  haushalt: { bg: '#f1f5f9', fg: '#334155' },
  tiere: { bg: '#ecfccb', fg: '#4d7c0f' },
  werkzeug: { bg: '#e2e8f0', fg: '#1e293b' },
  alltag: { bg: '#f3e8ff', fg: '#7e22ce' },
};

/** Farbharmonisierung für monochrome Outline-Icons aus Food Icon Pack (`fi:*`). */
export function getFoodBadgeColors(entry: IconEntry): { bg: string; fg: string } | null {
  if (!entry.id.startsWith('fi:')) return null;
  const k = entry.keywords;
  if (/pilz|champignon|shiitake|austernpilz|porcini|truffle/.test(k)) {
    return { bg: '#efe5dc', fg: '#78350f' };
  }
  if (/himbeere|erdbeere|kirsche|granatapfel|cranberry|rote bete|radieschen|rotkohl|tomate/.test(k)) {
    return { bg: '#ffe4e6', fg: '#be123c' };
  }
  if (/brombeere|heidelbeere|blaubeere|pflaume|feige|aubergine/.test(k)) {
    return { bg: '#f3e8ff', fg: '#6b21a8' };
  }
  if (/zitrone|mais|banane|senf|sonnenblumen|kurkuma|ingwer/.test(k)) {
    return { bg: '#fef9c3', fg: '#a16207' };
  }
  if (/milch|haferdrink|mandeldrink|sojadrink|wasser/.test(k)) {
    return { bg: '#e0f2fe', fg: '#0369a1' };
  }
  return BADGE_PALETTE[entry.category] ?? { bg: '#f1f5f9', fg: '#334155' };
}

/**
 * Spezifische Lidl/Edeka-Zuordnung auf dedizierte SVGs aus Iconito (`ff:*`) /
 * Food Icon Pack (`fi:*`) / Fluent (`fe:*`) für Artikel, die Unicode nicht einzeln abbildet.
 */
const SPECIFIC_ICON_ID_RULES: Array<[RegExp, string]> = [
  // Pilze — niemals roter Fliegenpilz!
  [/fliegenpilz/, 'fe:mushroom'],
  [/austernpilz|kräuterseitling|krauterseitling/, 'fi:oyster-mushroom'],
  [/shiitake/, 'fi:shiitake'],
  [/champignon|pfifferling|steinpilz|pilz/, 'fe:brown-mushroom'],

  // Spezifisches Gemüse & Kräuter (echte eigene Symbole!)
  [/blumenkohl|romanesco/, 'fi:cauliflower'],
  [/zucchini|courgette/, 'ff:zucchini'],
  [/lauchzwiebel|frühlingszwiebel|fruhlingszwiebel/, 'fi:scallion'],
  [/lauch|porree/, 'fi:leek'],
  [/fenchel/, 'fi:fennel'],
  [/spargel/, 'fi:asparagus'],
  [/radieschen|rettich/, 'fi:radish'],
  [/rote bete|rote rübe/, 'fi:beet'],
  [/rosenkohl/, 'fi:brussels-sprouts'],
  [/rotkohl|blaukraut/, 'fi:red-cabbage'],
  [/chinakohl/, 'fi:napa-cabbage'],
  [/weißkohl|weisskohl|spitzkohl|wirsing/, 'fi:cabbage'],
  [/grünkohl|grunkohl/, 'ff:kale'],
  [/spinat|babyspinat/, 'ff:spinach'],
  [/sellerie|staudensellerie/, 'fi:celery'],
  [/rote zwiebel/, 'fi:red-onion'],
  [/schalotte/, 'fe:onion'],
  [/meerrettich/, 'fi:horseradish'],
  [/sauerkraut/, 'fi:sauerkraut'],
  [/basilikum/, 'ff:basil'],
  [/petersilie/, 'ff:parsley'],
  [/schnittlauch/, 'fi:chives'],
  [/dill/, 'fi:dill'],
  [/rosmarin/, 'ff:rosemary'],
  [/thymian/, 'ff:thyme'],
  [/oregano/, 'ff:oregano'],
  [/minze/, 'ff:mint'],
  [/koriander/, 'ff:cilantro'],

  // Spezifisches Obst & Beeren
  [/himbeere|himbeeren/, 'fi:raspberry'],
  [/brombeere|brombeeren/, 'fi:blackberry'],
  [/heidelbeere|blaubeere/, 'ff:blueberry'],
  [/granatapfel/, 'fi:pomegranate'],
  [/pflaume|zwetschge/, 'fi:plum'],
  [/nektarine|aprikose|pfirsich/, 'fi:peach'],
  [/feige/, 'fi:fig'],
  [/dattel/, 'fi:date'],
  [/grapefruit/, 'fi:grapefruit'],
  [/maracuja|passionsfrucht/, 'fi:passion-fruit'],
  [/cranberry|preiselbeere/, 'fi:cranberry'],
  [/rosine|sultanine/, 'fe:grapes'],

  // Milchalternativen & Käsesorten
  [/hafermilch|haferdrink/, 'fi:bev-oat-milk'],
  [/mandelmilch|mandeldrink/, 'fi:bev-almond-milk'],
  [/sojamilch|sojadrink/, 'fi:soy-milk'],
  [/feta|hirtenkäse|schafskäse/, 'fi:feta'],
  [/mozzarella|burrata/, 'fi:mozzarella'],
  [/parmesan|grana padano|pecorino/, 'fi:parmesan'],
  [/cheddar/, 'fi:cheddar'],
  [/gouda/, 'fi:gouda'],
  [/ricotta/, 'fi:ricotta'],
  [/mascarpone/, 'fi:mascarpone'],
  [/ziegenkäse|ziegenkase/, 'fi:goat-cheese'],
  [/körniger frischkäse|hüttenkäse|huttenkase/, 'fi:cottage-cheese'],
  [/frischkäse|frischkase/, 'fi:cream-cheese'],
  [/buttermilch/, 'fi:buttermilk'],
  [/kefir/, 'fi:kefir'],
  [/griechischer joghurt|skyr/, 'fi:greek-yogurt'],

  // Proteine & Hülsenfrüchte
  [/kichererbse/, 'ff:chickpea'],
  [/linse/, 'ff:lentil'],
  [/tofu|räuchertofu|tempeh/, 'ff:tofu'],
  [/lachs|räucherlachs/, 'ff:salmon'],
  [/thunfisch/, 'ff:tuna'],
  [/salami/, 'fi:salami'],

  // Nüsse, Kerne & Vorrat
  [/haselnuss|haselnüsse/, 'fi:hazelnuts'],
  [/walnuss|walnüsse/, 'ff:walnut'],
  [/mandel/, 'ff:almond'],
  [/cashew/, 'fi:cashews'],
  [/pistazie/, 'fi:pistachios'],
  [/pekannuss/, 'fi:pecans'],
  [/macadamia/, 'fi:macadamia'],
  [/kürbiskerne|kurbiskerne/, 'fi:pumpkin-seeds'],
  [/sonnenblumenkerne/, 'fe:sunflower'],
  [/pinienkerne/, 'fi:pine-nuts'],
  [/chiasamen/, 'fi:chia-seeds'],
  [/leinsamen/, 'fi:flax-seeds'],
  [/gnocchi/, 'fe:dumpling'],
  [/couscous/, 'fi:couscous'],
  [/quinoa/, 'ff:quinoa'],
  [/tahini/, 'fi:tahini'],
  [/kapern/, 'fi:capers'],
  [/ahornsirup/, 'ff:maple-syrup'],
  [/kokosmilch/, 'fi:coconut-milk'],
  [/kaffeebohnen|filterkaffee/, 'fi:coffee'],
  [/espresso/, 'fi:bev-black-coffee'],
  [/grüner tee|gruner tee/, 'fi:bev-green-tea'],
  [/schwarzer tee/, 'fi:bev-black-tea'],
  [/matcha/, 'fi:bev-matcha-latte'],
  [/eistee/, 'fi:bev-iced-tea'],
];

export function matchSpecificIconId(normalizedName: string): string | undefined {
  for (const [pattern, id] of SPECIFIC_ICON_ID_RULES) {
    if (pattern.test(normalizedName) && BY_ID.has(id)) {
      return id;
    }
  }
  return undefined;
}

/** Deutsche & englische Volltextsuche über alle 1.089 Offline-Symbole. */
export function searchIcons(query: string, category?: string, limit = 400): IconEntry[] {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  const pool = SEARCH_INDEX.filter(
    (s) => !category || category === 'all' || s.entry.category === category,
  );
  if (tokens.length === 0) {
    return pool
      .sort((a, b) => a.srcRank - b.srcRank || a.labelFold.localeCompare(b.labelFold, 'de'))
      .slice(0, limit)
      .map((s) => s.entry);
  }

  return pool
    .map((s) => {
      let score = 0;
      for (const t of tokens) {
        const labelIdx = s.labelFold.indexOf(t);
        const idx = s.haystack.indexOf(t);
        if (idx < 0) return { entry: s.entry, score: -1, srcRank: s.srcRank };
        if (s.labelFold === t) score += 20;
        else if (labelIdx === 0) score += 10;
        else if (labelIdx > 0) score += 5;
        else if (s.haystack.includes(` ${t}`)) score += 3;
        else score += 1;
      }
      // Fliegenpilz nur zeigen, wenn explizit danach gesucht wird
      if (s.entry.id === 'fe:mushroom' && tokens.some((t) => t === 'pilz' || t.startsWith('champ'))) {
        return { entry: s.entry, score: -1, srcRank: s.srcRank };
      }
      return { entry: s.entry, score, srcRank: s.srcRank };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.srcRank - b.srcRank)
    .slice(0, limit)
    .map((r) => r.entry);
}
