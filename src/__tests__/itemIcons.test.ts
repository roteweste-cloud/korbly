import { describe, expect, it } from 'vitest';
import { resolveItemIcon } from '../data/itemIcons';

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

  it('respektiert manuelle Symbol-Überschreibungen und Kategorie-Fallback', () => {
    expect(resolveItemIcon('Spezialprodukt', '📦', { spezialprodukt: '⭐' })).toBe('⭐');
    expect(resolveItemIcon('Unbekanntes Teil', '📦')).toBe('📦');
  });
});
