import { describe, expect, it } from 'vitest';
import { matchCustomVisual } from '../components/ItemVisual';
import { ICON_REGISTRY, searchIcons } from '../data/iconRegistry';
import { resolveItemIcon, resolveItemVisual } from '../data/itemIcons';
import { guessCategoryForItem } from '../data/productCatalog';

describe('resolveItemIcon', () => {
  it('findet exakte und Plural-Treffer inkl. Sorten/Füllwörter', () => {
    expect(resolveItemIcon('Äpfel', '🥬')).toBe('🍎');
    expect(resolveItemIcon('Kiwis', '🥬')).toBe('🥝');
    expect(resolveItemIcon('Bio-Äpfel Elstar', '🥬')).toBe('🍎');
    expect(resolveItemIcon('Elstar Äpfel', '🥬')).toBe('🍎');
    expect(resolveItemIcon('Kartoffeln', '🥬')).toBe('🥔');
    expect(resolveItemIcon('Drillinge', '🥬')).toBe('🥔');
  });

  it('bevorzugt deutsche Komposita-Endungen gegenüber dem Anfangswort', () => {
    expect(resolveItemIcon('Kirschtomaten', '🥬')).toBe('🍅');
    expect(resolveItemIcon('Apfelsaft', '🥤')).toBe('🧃');
    expect(resolveItemIcon('Kartoffelchips', '🍫')).toBe('🥨');
    expect(resolveItemIcon('Süßkartoffeln', '🥬')).toBe('🍠');
    expect(resolveItemIcon('Hafermilch', '🧀')).toBe('🥛');
  });

  it('deckt Lidl-Sortiment (Sauerrahm, gemahlene Mandeln, Himbeergelee, Backzutaten) ohne generisches Paket-Icon ab', () => {
    expect(resolveItemIcon('Sauerrahm', '📦')).not.toBe('📦');
    expect(resolveItemIcon('gemahlene Mandeln', '📦')).not.toBe('📦');
    expect(resolveItemIcon('Himbeergelee', '📦')).not.toBe('📦');
    expect(resolveItemIcon('Backpulver', '📦')).not.toBe('📦');
    expect(resolveItemIcon('Spülmaschinensalz', '📦')).not.toBe('📦');

    expect(matchCustomVisual('Sauerrahm')?.type).toBe('dairy-cup');
    expect(matchCustomVisual('gemahlene Mandeln')?.type).toBe('nut-pouch');
    expect(matchCustomVisual('Himbeergelee')?.type).toBe('jam-jar');

    expect(guessCategoryForItem('Sauerrahm')).toBe('dairy');
    expect(guessCategoryForItem('Himbeergelee')).toBe('pantry');
    expect(guessCategoryForItem('gemahlene Mandeln')).toBe('baking');
  });

  it('respektiert manuelle Symbol-Überschreibungen und Kategorie-Fallback', () => {
    expect(resolveItemIcon('Spezialprodukt', '📦', { spezialprodukt: '⭐' })).toBe('⭐');
    expect(resolveItemVisual('Spezialprodukt', '📦', { spezialprodukt: 'fi:cauliflower' })).toEqual({
      icon: '🥦',
      iconId: 'fi:cauliflower',
    });
    expect(resolveItemIcon('Unbekanntes Teil', '📦')).toBe('📦');
  });

  it('nutzt niemals den roten Fliegenpilz für Champignons/Speisepilze und bietet 1.000+ Symbole', () => {
    for (const name of ['Champignon', 'Champignons', 'Braune Champignons', 'Pilz', 'Pilze', 'Pfifferling', 'Steinpilz']) {
      const res = resolveItemVisual(name, '📦');
      expect(res.icon).not.toBe('🍄');
      expect(res.iconId).toBe('fe:brown-mushroom');
    }
    expect(resolveItemVisual('Fliegenpilz', '📦')).toMatchObject({
      icon: '🍄',
      iconId: 'fe:mushroom',
    });

    expect(resolveItemVisual('Blumenkohl', '📦').iconId).toBe('fi:cauliflower');
    expect(resolveItemVisual('Zucchini', '📦').iconId).toBe('ff:zucchini');
    expect(resolveItemVisual('Lauch', '📦').iconId).toBe('fi:leek');
    expect(resolveItemVisual('Himbeeren', '📦').iconId).toBe('fi:raspberry');
    expect(resolveItemVisual('Hafermilch', '📦').iconId).toBe('fi:bev-oat-milk');
    expect(resolveItemVisual('Feta', '📦').iconId).toBe('fi:feta');

    expect(ICON_REGISTRY.length).toBeGreaterThanOrEqual(1000);
    const mushroomResults = searchIcons('pilz');
    expect(mushroomResults.length).toBeGreaterThanOrEqual(3);
    expect(mushroomResults.map((r) => r.id)).toContain('fe:brown-mushroom');
    expect(mushroomResults.map((r) => r.id)).not.toContain('fe:mushroom');
    expect(mushroomResults.map((r) => r.id)).not.toContain('fe:red-apple');
    expect(searchIcons('fliegenpilz').map((r) => r.id)).toContain('fe:mushroom');
  });
});
