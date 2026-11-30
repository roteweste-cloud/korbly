import { resolveItemIcon } from '../../data/itemIcons';
import { guessCategoryForItem } from '../../data/productCatalog';
import type { Category, GeminiConfig, ParsedItem } from '../../types/shopping';

interface GeminiItemRaw {
  name?: string;
  quantity?: number;
  unit?: string;
  categoryId?: string;
  note?: string;
}

export async function parseWithGemini(
  input: string,
  categories: Category[],
  config: GeminiConfig,
  customOverrides?: Record<string, string>,
): Promise<ParsedItem[]> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('Kein Gemini API-Key hinterlegt. Bitte in den Einstellungen eintragen.');
  }

  const activeCats = categories.filter((c) => !c.deletedAt);
  const validIds = new Set(activeCats.map((c) => c.id));
  const catDescriptions = activeCats.map((c) => `${c.id} (${c.name})`).join(', ');
  const model = (config.model || 'gemini-2.5-flash').trim();

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemPrompt = [
    'Du bist ein präziser Einkaufslisten-Assistent für deutsche Supermärkte.',
    'Extrahiere aus der Eingabe (gesprochener Text, Notiz oder Rezeptwunsch) alle benötigten Einkaufsartikel.',
    'Wenn ein Gericht oder Rezept gewünscht wird (z. B. "Curry für 4 Personen"), generiere die typischen Zutaten in passenden Haushaltsmengen.',
    `Verwende für categoryId ausschließlich eine dieser IDs: ${catDescriptions}.`,
    'Verwende kurze deutsche Produktnamen (z. B. "Kartoffeln", "Hafermilch", "Hähnchenbrust") und Standard-Einheiten aus: ×, g, kg, Pkg, L, ml, Fl, Becher, Dose, Glas, Bund, Netz, Btl, Rolle.',
  ].join(' ');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: input }],
        },
      ],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' },
                  quantity: { type: 'NUMBER' },
                  unit: { type: 'STRING' },
                  categoryId: { type: 'STRING' },
                  note: { type: 'STRING' },
                },
                required: ['name', 'quantity', 'unit', 'categoryId'],
              },
            },
          },
          required: ['items'],
        },
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    if (response.status === 400 || response.status === 401 || response.status === 403) {
      throw new Error('Gemini API-Key ungültig oder nicht berechtigt.');
    }
    if (response.status === 429) {
      throw new Error('Gemini Free-Tier-Limit kurzzeitig erreicht. Bitte gleich erneut versuchen.');
    }
    throw new Error(`Gemini API Fehler (${response.status}): ${errText.slice(0, 120)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!jsonText) {
    throw new Error('Gemini hat keine verwertbare Antwort geliefert.');
  }

  const parsed = JSON.parse(jsonText) as { items?: GeminiItemRaw[] };
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

  return rawItems
    .filter((r) => typeof r.name === 'string' && r.name.trim().length > 0)
    .map((r) => {
      const name = r.name!.trim();
      const catId =
        r.categoryId && validIds.has(r.categoryId) ? r.categoryId : guessCategoryForItem(name);
      const cat = activeCats.find((c) => c.id === catId);
      const quantity =
        typeof r.quantity === 'number' && Number.isFinite(r.quantity) && r.quantity > 0
          ? r.quantity
          : 1;
      const unit = r.unit?.trim() || '×';
      const icon = resolveItemIcon(name, cat?.icon ?? '📦', customOverrides);
      const note = r.note?.trim() || undefined;

      return { name, quantity, unit, categoryId: catId, icon, note };
    });
}
