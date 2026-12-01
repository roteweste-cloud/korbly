import { normalizeItemName } from './itemIcons';

export const DEFAULT_PANTRY_STAPLES: string[] = [
  // Salz, Pfeffer & klassische Gewürze
  'salz',
  'meersalz',
  'jodsalz',
  'steinsalz',
  'pfeffer',
  'schwarzer pfeffer',
  'weißer pfeffer',
  'salz und pfeffer',
  'paprikapulver',
  'paprika edelsüß',
  'paprika rosenscharf',
  'curry',
  'currypulver',
  'kurkuma',
  'kreuzkümmel',
  'cumin',
  'zimt',
  'muskat',
  'muskatnuss',
  'oregano',
  'thymian',
  'rosmarin',
  'majoran',
  'lorbeer',
  'lorbeerblatt',
  'lorbeerblätter',
  'cayennepfeffer',
  'chilipulver',
  'chiliflocken',
  'knoblauchpulver',
  'zwiebelpulver',
  'italienische kräuter',
  'kräuter der provence',
  'kardamom',
  'nelken',
  'kümmel',
  'piment',
  'anis',
  'safran',
  'gewürz',
  'gewürze',
  'gewürzmischung',
  'kräutersalz',
  'knoblauchsalz',
  'basilikum getrocknet',
  'petersilie getrocknet',
  // Brühen & Fonds
  'brühe',
  'gemüsebrühe',
  'rinderbrühe',
  'hühnerbrühe',
  'fleischbrühe',
  'geflügelbrühe',
  'brühwürfel',
  'fond',
  'rinderfond',
  'gemüsefond',
  'kalbsfond',
  // Basis-Öle, Essig, Würzsaucen & Leitungswasser
  'öl',
  'olivenöl',
  'rapsöl',
  'sonnenblumenöl',
  'pflanzenöl',
  'bratöl',
  'speiseöl',
  'essig',
  'weißweinessig',
  'rotweinessig',
  'apfelessig',
  'balsamico',
  'sojasauce',
  'worcestersauce',
  'tabasco',
  'wasser',
  'leitungswasser',
  'heißes wasser',
  'kaltes wasser',
];

const STAPLE_SET = new Set(DEFAULT_PANTRY_STAPLES.map((s) => s.toLowerCase()));

// Dinge, die man oft beim Backen/Kochen doch gezielt einkauft → nie automatisch durch Teilwort aussortieren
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
]);

/**
 * Prüft, ob ein Artikel typischer Vorrats-Standard (Gewürze, Brühe, Basis-Öl, Essig, Wasser) ist.
 * Berücksichtigt auch Mengenangaben wie "1 Prise ..." oder "nach Geschmack".
 */
export function isPantryStaple(
  itemName: string,
  rawLine?: string,
  customStaples: string[] = [],
): boolean {
  const rawLower = (rawLine ?? '').toLowerCase();
  const norm = normalizeItemName(itemName);
  const directLower = itemName.trim().toLowerCase();

  if (!norm && !directLower) return false;

  // Wenn explizit als "1 Prise ..." oder "etwas ... / nach Geschmack" formuliert
  if (/\b(?:prise|prisen|msp|messerspitze|nach geschmack|nach bedarf)\b/i.test(rawLower)) {
    return true;
  }

  // Benutzerdefinierte Vorratsartikel prüfen
  const customSet = new Set(
    customStaples.map((c) => normalizeItemName(c)).filter(Boolean),
  );
  if (customSet.has(norm) || customSet.has(directLower)) {
    return true;
  }

  if (NEVER_AUTO_STAPLE.has(norm) || NEVER_AUTO_STAPLE.has(directLower)) {
    return false;
  }

  if (STAPLE_SET.has(norm) || STAPLE_SET.has(directLower)) {
    return true;
  }

  // Prüfe z. B. "Rinderbrühe (instant)" oder "grobes Meersalz"
  for (const staple of DEFAULT_PANTRY_STAPLES) {
    if (norm === staple) return true;
    const escaped = staple.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(norm)) {
      return true;
    }
  }

  return false;
}
