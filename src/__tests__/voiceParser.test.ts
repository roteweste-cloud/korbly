import { describe, expect, it } from 'vitest';
import { formatQuantityLabel, parseGermanVoiceInput } from '../utils/voiceParser';

describe('parseGermanVoiceInput', () => {
  it('zerlegt komplexe deutsche Mehrfach-Aufzählungen mit Zahlen, Einheiten und Brüchen', () => {
    const items = parseGermanVoiceInput(
      'zwei Kilo Kartoffeln, ein halbes Pfund Butter und 6 Äpfel sowie drei Flaschen Apfelsaft',
    );
    expect(items).toHaveLength(4);

    expect(items[0]).toMatchObject({
      name: 'Kartoffeln',
      quantity: 2,
      unit: 'kg',
      categoryId: 'produce',
      icon: '🥔',
    });

    expect(items[1]).toMatchObject({
      name: 'Butter',
      quantity: 250,
      unit: 'g',
      categoryId: 'dairy',
      icon: '🧈',
    });

    expect(items[2]).toMatchObject({
      name: 'Äpfel',
      quantity: 6,
      unit: '×',
      categoryId: 'produce',
      icon: '🍎',
    });

    expect(items[3]).toMatchObject({
      name: 'Apfelsaft',
      quantity: 3,
      unit: 'Fl',
      categoryId: 'drinks',
      icon: '🧃',
    });
  });

  it('erkennt Aufzählungen sowohl mit Kommas als auch ohne Kommas aus Android Speech', () => {
    const withCommas = parseGermanVoiceInput('3 Kartoffeln, 5 Bananen, 7 Kiwis, 500g Mehl');
    const withoutCommas = parseGermanVoiceInput('3 Kartoffeln 5 Bananen 7 Kiwis 500g Mehl');
    const spacedUnit = parseGermanVoiceInput('drei Kartoffeln fünf Bananen sieben Kiwis 500 Gramm Mehl');

    for (const items of [withCommas, withoutCommas, spacedUnit]) {
      expect(items).toHaveLength(4);
      expect(items[0]).toMatchObject({ name: 'Kartoffeln', quantity: 3, unit: '×', icon: '🥔' });
      expect(items[1]).toMatchObject({ name: 'Bananen', quantity: 5, unit: '×', icon: '🍌' });
      expect(items[2]).toMatchObject({ name: 'Kiwis', quantity: 7, unit: '×', icon: '🥝' });
      expect(items[3]).toMatchObject({ name: 'Mehl', quantity: 500, unit: 'g', icon: '🌾' });
    }
  });

  it('trennt Prozentangaben nicht fälschlich und erkennt reine Produktketten', () => {
    const milkAndPotatoes = parseGermanVoiceInput('Milch 3,5 % 2 kg Kartoffeln');
    expect(milkAndPotatoes).toHaveLength(2);
    expect(milkAndPotatoes[0].name).toContain('Milch');
    expect(milkAndPotatoes[1]).toMatchObject({ name: 'Kartoffeln', quantity: 2, unit: 'kg' });

    const pureWords = parseGermanVoiceInput('Kartoffeln Bananen Milch');
    expect(pureWords).toHaveLength(3);
    expect(pureWords.map((i) => i.name)).toEqual(['Kartoffeln', 'Bananen', 'Milch']);

    const multiWordPhrase = parseGermanVoiceInput('Passierte Tomaten, Rote Zwiebeln');
    expect(multiWordPhrase).toHaveLength(2);
    expect(multiWordPhrase.map((i) => i.name)).toEqual(['Passierte Tomaten', 'Rote Zwiebeln']);
  });

  it('erkennt Dezimalzahlen mit Komma und geschützte Phrasen', () => {
    const items = parseGermanVoiceInput('1,5 Liter Hafermilch und Salz und Pfeffer');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ name: 'Hafermilch', quantity: 1.5, unit: 'L', icon: '🥛' });
    expect(items[1].name).toBe('Salz und Pfeffer');
  });

  it('formatiert Mengen-Badges sauber für den Einkaufsmodus', () => {
    expect(formatQuantityLabel(6, '×')).toBe('6×');
    expect(formatQuantityLabel(1.5, 'kg')).toBe('1,5 kg');
    expect(formatQuantityLabel(500, 'g')).toBe('500 g');
  });
});
