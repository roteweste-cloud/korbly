import { describe, expect, it } from 'vitest';
import { isPantryStaple } from '../data/pantryStaples';
import { parseSharedText } from '../utils/importCodec';

describe('pantryStaples & Copy-Paste Rezept-Import', () => {
  it('erkennt Gewürze, Brühen, Basis-Öle und Prisen als Vorrat, behält aber echte Zutaten', () => {
    expect(isPantryStaple('Rinderbrühe')).toBe(true);
    expect(isPantryStaple('Gemüsebrühe')).toBe(true);
    expect(isPantryStaple('Salz')).toBe(true);
    expect(isPantryStaple('Salz und Pfeffer')).toBe(true);
    expect(isPantryStaple('Paprikapulver')).toBe(true);
    expect(isPantryStaple('Olivenöl')).toBe(true);
    expect(isPantryStaple('Muskat', '1 Prise Muskat')).toBe(true);
    expect(isPantryStaple('Zucker', '1 Prise Zucker nach Geschmack')).toBe(true);

    // Echte Einkaufszutaten dürfen NICHT automatisch als Vorrat entfallen
    expect(isPantryStaple('Mehl', '500g Mehl')).toBe(false);
    expect(isPantryStaple('Zwiebeln', '2 Zwiebeln')).toBe(false);
    expect(isPantryStaple('Rinderhack', '500g Rinderhack')).toBe(false);
    expect(isPantryStaple('Tomatenmark', '2 EL Tomatenmark')).toBe(false);
    expect(isPantryStaple('Kokosmilch', '1 Dose Kokosmilch')).toBe(false);

    // Benutzerdefinierte Vorrats-Begriffe
    expect(isPantryStaple('Senf', undefined, ['Senf', 'Paniermehl'])).toBe(true);
  });

  it('parst kopierte Rezepte mit ½, EL, TL, ca. und markiert Vorrats-Basics sauber', () => {
    const recipe = `
## Zutaten:
- 500g Rinderhack
- ca. 2 Zwiebeln, gewürfelt
- ½ Bund Petersilie
- 2 EL Tomatenmark
- 1 TL Paprikapulver
- 400 ml Rinderbrühe
- Salz und Pfeffer nach Geschmack
- 2 EL Olivenöl zum Braten
`;
    const items = parseSharedText(recipe);
    expect(items).toHaveLength(8);

    expect(items[0]).toMatchObject({ name: 'Rinderhack', quantity: 500, unit: 'g', isPantryStaple: false });
    expect(items[1]).toMatchObject({ name: 'Zwiebeln', quantity: 2, isPantryStaple: false });
    expect(items[2]).toMatchObject({ name: 'Petersilie', quantity: 0.5, unit: 'Bund', isPantryStaple: false });
    expect(items[3]).toMatchObject({ name: 'Tomatenmark', quantity: 2, unit: 'EL', isPantryStaple: false });
    expect(items[4]).toMatchObject({ name: 'Paprikapulver', isPantryStaple: true });
    expect(items[5]).toMatchObject({ name: 'Rinderbrühe', quantity: 400, unit: 'ml', isPantryStaple: true });
    expect(items[6]).toMatchObject({ name: 'Salz und Pfeffer', isPantryStaple: true });
    expect(items[7]).toMatchObject({ name: 'Olivenöl', isPantryStaple: true });
  });
});
