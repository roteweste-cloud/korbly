import { normalizeItemName } from './itemIcons';

export const DEFAULT_PANTRY_STAPLES: string[] = [
  // Salz, Pfeffer & Varianten
  'salz',
  'meersalz',
  'jodsalz',
  'steinsalz',
  'grobes salz',
  'grobes meersalz',
  'fleur de sel',
  'himalayasalz',
  'salzflocken',
  'kräutersalz',
  'knoblauchsalz',
  'chilisalz',
  'pfeffer',
  'schwarzer pfeffer',
  'weißer pfeffer',
  'roter pfeffer',
  'grüner pfeffer',
  'bunter pfeffer',
  'pfefferkörner',
  'zitronenpfeffer',
  'cayennepfeffer',
  'cayenne',
  'szechuanpfeffer',
  'salz und pfeffer',
  'salz & pfeffer',
  'salz/pfeffer',

  // Gewürze, getrocknete Kräuter & Gewürzmischungen
  'paprikapulver',
  'paprika edelsüß',
  'paprika rosenscharf',
  'paprika geräuchert',
  'edelsüßes paprikapulver',
  'rosenscharfes paprikapulver',
  'geräuchertes paprikapulver',
  'scharfes paprikapulver',
  'curry',
  'currypulver',
  'kurkuma',
  'kurkumapulver',
  'kreuzkümmel',
  'cumin',
  'kümmel',
  'zimt',
  'zimtpulver',
  'zimtstange',
  'muskat',
  'muskatnuss',
  'muskatblüte',
  'macis',
  'oregano',
  'thymian',
  'rosmarin',
  'majoran',
  'lorbeer',
  'lorbeerblatt',
  'lorbeerblätter',
  'chilipulver',
  'chiliflocken',
  'knoblauchpulver',
  'knoblauchgranulat',
  'zwiebelpulver',
  'zwiebelgranulat',
  'italienische kräuter',
  'kräuter der provence',
  'herbes de provence',
  'mediterrane kräuter',
  'kräutermischung',
  'kardamom',
  'nelken',
  'gewürznelken',
  'nelkenpulver',
  'piment',
  'pimentkörner',
  'anis',
  'sternanis',
  'safran',
  'korianderpulver',
  'koriandersamen',
  'ingwerpulver',
  'senfpulver',
  'senfkörner',
  'fenchelsamen',
  'wacholder',
  'wacholderbeeren',
  'garam masala',
  'ras el hanout',
  'baharat',
  'zaatar',
  'sumach',
  'bockshornklee',
  'estragon',
  'bohnenkraut',
  'kerbel',
  'liebstöckel',
  'salbei getrocknet',
  'dill getrocknet',
  'basilikum getrocknet',
  'petersilie getrocknet',
  'schnittlauch getrocknet',
  'gewürz',
  'gewürze',
  'gewürzmischung',
  'grillgewürz',
  'gyrosgewürz',
  'pizzagewürz',
  'brathähnchengewürz',
  'pommesgewürz',
  'suppengewürz',
  'maggi',
  'würze',
  'flüssigwürze',
  'vanilleextrakt',
  'vanillearoma',

  // Brühen & Fonds
  'brühe',
  'gemüsebrühe',
  'rinderbrühe',
  'hühnerbrühe',
  'fleischbrühe',
  'geflügelbrühe',
  'brühwürfel',
  'brühpulver',
  'instantbrühe',
  'fond',
  'rinderfond',
  'gemüsefond',
  'kalbsfond',
  'geflügelfond',

  // Basis-Öle, Essig & Würzsaucen
  'öl',
  'olivenöl',
  'rapsöl',
  'sonnenblumenöl',
  'pflanzenöl',
  'bratöl',
  'speiseöl',
  'neutrales öl',
  'sesamöl',
  'erdnussöl',
  'kokosöl',
  'walnussöl',
  'leinöl',
  'distelöl',
  'maisöl',
  'frittieröl',
  'fett zum braten',
  'essig',
  'weißweinessig',
  'rotweinessig',
  'weinessig',
  'apfelessig',
  'kräuteressig',
  'branntweinessig',
  'brandweinessig',
  'reisessig',
  'sherryessig',
  'himbeeressig',
  'balsamico',
  'balsamicoessig',
  'aceto balsamico',
  'sojasauce',
  'sojasoße',
  'worcestersauce',
  'worcestershiresauce',
  'tabasco',
  'fischsauce',
  'sriracha',

  // Leitungswasser / Kochwasser
  'wasser',
  'leitungswasser',
  'trinkwasser',
  'heißes wasser',
  'warmes wasser',
  'lauwarmes wasser',
  'kaltes wasser',
  'kochendes wasser',
  'kochwasser',
  'nudelwasser',
  'eiswürfel',
];

const STAPLE_SET = new Set(DEFAULT_PANTRY_STAPLES.map((s) => s.toLowerCase()));

// Dinge, die beim Einkauf von Flaschenwasser o. Ä. NIE als Leitungswasser gefiltert werden dürfen
const NEVER_WATER_STAPLE = new Set([
  'mineralwasser',
  'sprudel',
  'sprudelwasser',
  'tafelwasser',
  'selters',
  'kokoswasser',
  'rosenwasser',
  'tonikwasser',
  'tonic water',
]);

// Dinge, die man oft beim Backen/Kochen doch gezielt einkauft → nur bei expliziten Kleinstmengen/Prisen ausfiltern
const NEVER_AUTO_STAPLE = new Set([
  'mehl',
  'weizenmehl',
  'dinkelmehl',
  'butter',
  'eier',
  'ei',
  'milch',
  'vollmilch',
  'sahne',
  'zwiebel',
  'zwiebeln',
  'knoblauch',
  'tomatenmark',
  'zucker',
  'kokosmilch',
  'mineralwasser',
  'sprudel',
]);

// Frische Produkte, die je nach Menge/Einheit in Rezepten auch als Gewürz gemeint sein können (z. B. "1 TL Paprika (edelsüß)")
const CONTEXT_SPICE_ITEMS = new Set([
  'paprika',
  'chili',
  'ingwer',
  'koriander',
  'knoblauch',
  'zwiebel',
  'vanille',
  'zimt',
  'kurkuma',
  'basilikum',
  'petersilie',
  'dill',
  'salbei',
  'minze',
]);

// Back-/Küchen-Basics, die bei einer Prise oder 1 TL fast immer im Vorrat stehen
const TINY_PANTRY_BAKING_BASICS = new Set([
  'zucker',
  'brauner zucker',
  'puderzucker',
  'mehl',
  'weizenmehl',
  'speisestärke',
  'maisstärke',
  'stärke',
  'backpulver',
  'natron',
  'senf',
  'honig',
]);

const SPICE_QUALIFIER_RE =
  /\b(?:gemahlen(?:e[rs]?)?|getrocknet(?:e[rs]?)?|gerebelt|geschrotet|edelsüß|rosenscharf|geräuchert|pulver|granulat|flocken|körner)\b/i;

const PINCH_OR_TASTE_RE =
  /\b(?:prise|prisen|msp\.?|messerspitze|nach\s+geschmack|nach\s+bedarf|nach\s+belieben|n\.\s*b\.|zum\s+abschmecken|zum\s+würzen|zum\s+bestäuben|zum\s+einfetten|für\s+die\s+form)\b/i;

/**
 * Prüft, ob ein Artikel ein typischer Vorrats-Standard (Gewürze, Brühe, Basis-Öl, Essig, Leitungswasser) ist.
 * Berücksichtigt auch Mengenangaben wie "1 Prise ...", "1 TL Paprika (edelsüß)" oder "nach Geschmack".
 */
export function isPantryStaple(
  itemName: string,
  rawLine?: string,
  customStaples: string[] = [],
  quantity?: number,
  unit?: string,
): boolean {
  const rawLower = (rawLine ?? '').toLowerCase();
  const norm = normalizeItemName(itemName);
  const directLower = itemName.trim().toLowerCase();
  const unitNorm = (unit ?? '').trim().toLowerCase();

  if (!norm && !directLower) return false;

  // Mineralwasser / Sprudel niemals als Leitungswasser aussortieren
  if (NEVER_WATER_STAPLE.has(norm) || NEVER_WATER_STAPLE.has(directLower)) {
    return false;
  }

  // Benutzerdefinierte Vorratsartikel prüfen (inkl. Teilwort-Treffer)
  const customNormalized = customStaples.map((c) => normalizeItemName(c)).filter(Boolean);
  for (const custom of customNormalized) {
    if (norm === custom || directLower === custom) return true;
    const escaped = custom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(norm)) {
      return true;
    }
  }

  // Wenn explizit als "1 Prise ...", "nach Geschmack", "n. B.", "zum Bestäuben" formuliert
  if (PINCH_OR_TASTE_RE.test(rawLower) || unitNorm === 'prise') {
    return true;
  }

  const isSmallSpoonUnit =
    unitNorm === 'tl' ||
    unitNorm === 'el' ||
    /\b(?:tl|teelöffel|msp|messerspitze|prise)\b/i.test(rawLower);

  // "1 TL Paprika (edelsüß)" oder "Paprika, edelsüß" → Gewürz im Vorrat (aber nicht "2 rote Paprika")
  if (CONTEXT_SPICE_ITEMS.has(norm) || CONTEXT_SPICE_ITEMS.has(directLower)) {
    const qtyVal = typeof quantity === 'number' && Number.isFinite(quantity) ? quantity : 1;
    if (
      SPICE_QUALIFIER_RE.test(rawLower) ||
      unitNorm === 'tl' ||
      (unitNorm === 'el' && qtyVal <= 2 && norm !== 'knoblauch')
    ) {
      return true;
    }
  }

  // Kleinstmengen von Zucker, Mehl, Stärke, Backpulver, Senf (z. B. 1 TL Zucker, 1 EL Stärke)
  if (TINY_PANTRY_BAKING_BASICS.has(norm) || TINY_PANTRY_BAKING_BASICS.has(directLower)) {
    const qtyVal = typeof quantity === 'number' && Number.isFinite(quantity) ? quantity : 1;
    if (
      unitNorm === 'tl' ||
      (unitNorm === 'el' && qtyVal <= 1) ||
      (unitNorm === 'g' && qtyVal <= 15 && /\b(?:zucker|mehl|stärke|speisestärke)\b/i.test(norm))
    ) {
      return true;
    }
  }

  if (NEVER_AUTO_STAPLE.has(norm) || NEVER_AUTO_STAPLE.has(directLower)) {
    return false;
  }

  if (STAPLE_SET.has(norm) || STAPLE_SET.has(directLower)) {
    return true;
  }

  // Auch "1 TL Paprika edelsüß" mit gemahlen/getrocknet im Text als Gewürz erkennen
  if (isSmallSpoonUnit && SPICE_QUALIFIER_RE.test(rawLower)) {
    return true;
  }

  // Prüfe z. B. "Rinderbrühe (instant)" oder "grobes Meersalz" oder "lauwarmes Wasser"
  for (const staple of DEFAULT_PANTRY_STAPLES) {
    if (norm === staple) return true;
    const escaped = staple.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(norm)) {
      return true;
    }
  }

  return false;
}
