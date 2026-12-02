import { describe, expect, it } from 'vitest';
import { matchCustomVisual } from '../components/ItemVisual';
import { resolveItemIcon } from '../data/itemIcons';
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
    expect(resolveItemIcon('Unbekanntes Teil', '📦')).toBe('📦');
  });
});
