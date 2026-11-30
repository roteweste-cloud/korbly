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
