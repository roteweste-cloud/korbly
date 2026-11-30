import { describe, expect, it } from 'vitest';
import { decodeImportPayload, encodeImportPayload, parseSharedText } from '../utils/importCodec';

describe('importCodec', () => {
  it('kodiert und dekodiert URL-Import-Payloads verlustfrei', () => {
    const encoded = encodeImportPayload([
      { name: 'Kartoffeln', quantity: 2, unit: 'kg', categoryId: 'produce', icon: '🥔' },
      { name: 'Gouda', quantity: 250, unit: 'g', categoryId: 'dairy', icon: '🧀', note: 'jung' },
    ]);
    const decoded = decodeImportPayload(encoded);
    expect(decoded).toHaveLength(2);
    expect(decoded[0]).toMatchObject({ name: 'Kartoffeln', quantity: 2, unit: 'kg', icon: '🥔' });
    expect(decoded[1]).toMatchObject({ name: 'Gouda', quantity: 250, unit: 'g', note: 'jung', icon: '🧀' });
  });

  it('parst Markdown-Zutatenlisten aus Gemini sauber', () => {
    const text = `
## Zutaten für Spaghetti Bolognese:
- [ ] **500 g Hackfleisch**
- 2 Zwiebeln
* 1 Dose Passierte Tomaten
1. 1 Pkg Spaghetti
`;
    const items = parseSharedText(text);
    expect(items).toHaveLength(4);
    expect(items.map((i) => i.name)).toEqual([
      'Hackfleisch',
      'Zwiebeln',
      'Passierte Tomaten',
      'Spaghetti',
    ]);
    expect(items[0]).toMatchObject({ quantity: 500, unit: 'g', categoryId: 'meat', icon: '🥩' });
    expect(items[2]).toMatchObject({ quantity: 1, unit: 'Dose', categoryId: 'pantry' });
  });
});
