import { describe, expect, it } from 'vitest';
import { isPantryStaple } from '../data/pantryStaples';
import { parseSharedText } from '../utils/importCodec';
import { prepareRecipeItemsForShopping } from '../utils/packageRounding';

describe('pantryStaples & Copy-Paste Rezept-Import', () => {
  it('erkennt Gewürze, Brühen, Basis-Öle, Leitungswasser und Prisen als Vorrat, behält aber echte Zutaten', () => {
    expect(isPantryStaple('Rinderbrühe')).toBe(true);
    expect(isPantryStaple('Gemüsebrühe')).toBe(true);
    expect(isPantryStaple('Salz')).toBe(true);
    expect(isPantryStaple('Salz und Pfeffer')).toBe(true);
    expect(isPantryStaple('Salz & Pfeffer')).toBe(true);
    expect(isPantryStaple('Paprikapulver')).toBe(true);
    expect(isPantryStaple('Paprika', '1 TL Paprika (edelsüß)', [], 1, 'TL')).toBe(true);
    expect(isPantryStaple('Olivenöl')).toBe(true);
    expect(isPantryStaple('Wasser', '200 ml warmes Wasser')).toBe(true);
    expect(isPantryStaple('Kochwasser')).toBe(true);
    expect(isPantryStaple('Muskat', '1 Prise Muskat')).toBe(true);
    expect(isPantryStaple('Zucker', '1 Prise Zucker nach Geschmack')).toBe(true);
    expect(isPantryStaple('Zucker', '1 TL Zucker', [], 1, 'TL')).toBe(true);

    // Echte Einkaufszutaten dürfen NICHT automatisch als Vorrat entfallen
    expect(isPantryStaple('Paprika', '2 rote Paprika', [], 2, '×')).toBe(false);
    expect(isPantryStaple('Mineralwasser', '1 Fl Mineralwasser')).toBe(false);
    expect(isPantryStaple('Mehl', '500g Mehl')).toBe(false);
    expect(isPantryStaple('Zucker', '250g Zucker', [], 250, 'g')).toBe(false);
    expect(isPantryStaple('Zwiebeln', '2 Zwiebeln')).toBe(false);
    expect(isPantryStaple('Rinderhack', '500g Rinderhack')).toBe(false);
    expect(isPantryStaple('Tomatenmark', '2 EL Tomatenmark')).toBe(false);
    expect(isPantryStaple('Kokosmilch', '1 Dose Kokosmilch')).toBe(false);

    // Benutzerdefinierte Vorrats-Begriffe
    expect(isPantryStaple('Senf', undefined, ['Senf', 'Paniermehl'])).toBe(true);
  });

  it('parst kopierte Rezepte inkl. Chefkoch-2-Zeilen-Format, ASCII-Brüchen und wendet Packungsrundung an', () => {
    const recipe = `
## Zutaten:
Für die Soße:
- 80 ml
Milch
- 100 g
Hackfleisch
- ca. 2 Zwiebeln, gewürfelt
- 1/2 Bund Petersilie
- 1 TL Paprika (edelsüß)
- 200 ml warmes Wasser
- Salz & Pfeffer n. B.
- 2 EL Olivenöl zum Braten
`;
    const parsed = parseSharedText(recipe);
    const prepared = prepareRecipeItemsForShopping(parsed, { roundToRetailPacks: true });

    const milk = prepared.find((i) => i.name === 'Milch');
    const meat = prepared.find((i) => i.name === 'Hackfleisch');
    const onions = prepared.find((i) => i.name === 'Zwiebeln');
    const parsley = prepared.find((i) => i.name === 'Petersilie');
    const paprika = prepared.find((i) => i.name === 'Paprika');
    const water = prepared.find((i) => i.name.includes('Wasser'));
    const saltPepper = prepared.find((i) => i.name.includes('Salz'));
    const oil = prepared.find((i) => i.name === 'Olivenöl');

    expect(milk).toMatchObject({ quantity: 1, unit: 'L', roundedFrom: '80 ml', isPantryStaple: false });
    expect(meat).toMatchObject({ quantity: 500, unit: 'g', roundedFrom: '100 g', isPantryStaple: false });
    expect(onions).toMatchObject({ quantity: 2, isPantryStaple: false });
    expect(parsley).toMatchObject({ quantity: 1, unit: 'Bund', roundedFrom: '0,5 Bund', isPantryStaple: false });
    expect(paprika?.isPantryStaple).toBe(true);
    expect(water?.isPantryStaple).toBe(true);
    expect(saltPepper?.isPantryStaple).toBe(true);
    expect(oil?.isPantryStaple).toBe(true);
  });
});
