import type { GeminiConfig, ReceiptLineItem } from '../../types/shopping';
import { prepareFileForGemini } from '../../utils/imageUtils';
import { normalizeUnitCanonical } from '../../utils/quantityMerge';

export interface ParsedReceiptResult {
  storeName: string;
  totalEur: number;
  purchasedAt: number;
  items: ReceiptLineItem[];
  rawOcrText?: string;
}

const KNOWN_STORES: Array<[RegExp, string]> = [
  [/\brewe\b/i, 'REWE'],
  [/\baldi\b/i, 'Aldi'],
  [/\blidl\b/i, 'Lidl'],
  [/\bedeka\b/i, 'EDEKA'],
  [/\bdm[-\s]?drogerie|\bdm\b/i, 'dm'],
  [/\brossmann\b/i, 'Rossmann'],
  [/\bkaufland\b/i, 'Kaufland'],
  [/\bpenny\b/i, 'Penny'],
  [/\bnetto\b/i, 'Netto'],
  [/\bnorma\b/i, 'Norma'],
  [/\bbio\s*company\b/i, 'Bio Company'],
  [/\balnatura\b/i, 'Alnatura'],
  [/\btegut\b/i, 'tegut'],
  [/\bhit\b/i, 'HIT'],
  [/\bglobus\b/i, 'Globus'],
];

const SKIP_LINE_RE =
  /\b(?:summe|gesamt|zu\s+zahlen|mwst|ust|mehrwertsteuer|netto|brutto|ec-karte|girocard|karte|bar|rückgeld|wechselgeld|pfand|leergut|rabatt|payback|treuepunkte|datum|uhrzeit|bon-nr|bonnummer|kasse|beleg|steuer|gegeben|visa|mastercard)\b/i;

const SUM_LINE_RE = /\b(?:summe|gesamt|zu\s+zahlen|total)\b.*?(\d{1,4}[.,]\d{2})/i;

function makeReceiptItemId(idx: number): string {
  return `rcpt_item_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
}

const STORE_BRAND_PREFIX_RE =
  /^(?:milbona|belbake|chef\s*select|freshona|vemondo|solevita|dulano|pikok|kania|combino|crownfield|alesto|fin\s*carre|snack\s*day|w5|cien|floralys|lupilu|gut\s*&\s*g\.?|ja!|k-classic|rewe\s*beste\s*wahl|milsani|goldähren)\s+/i;

const RECEIPT_ABBREV_RULES: Array<[RegExp, string]> = [
  [/\bgem\.?\b/gi, 'gemahlen'],
  [/\bgeh\.?\b/gi, 'gehackt'],
  [/\bgesch\.?\b/gi, 'geschält'],
  [/\bsauerra\.?\b/gi, 'Sauerrahm'],
  [/\bschlagsa\.?\b/gi, 'Schlagsahne'],
  [/\bhaferdr\.?\b/gi, 'Hafermilch'],
  [/\bvollm\.?\b/gi, 'Vollmilch'],
  [/\bfrischk\.?\b/gi, 'Frischkäse'],
  [/\bnaturjog\.?\b/gi, 'Naturjoghurt'],
  [/\bhimb\.?\b/gi, 'Himbeer'],
  [/\berdb\.?\b/gi, 'Erdbeer'],
  [/\bkartof\.?\b/gi, 'Kartoffeln'],
  [/\bbrötch\.?\b/gi, 'Brötchen'],
  [/\bweizenm\.?\b/gi, 'Weizenmehl'],
  [/\bhaseln\.?\b/gi, 'Haselnüsse'],
  [/\bpass\.?\s+tom\.?\b/gi, 'Passierte Tomaten'],
];

function cleanProductName(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/[.*]+$/, '')
    .trim();
}

export function normalizeReceiptProductName(raw: string): string {
  let text = cleanProductName(raw);
  const wasAllCaps = text === text.toUpperCase() && /[A-ZÄÖÜ]{3,}/.test(text);
  text = text.replace(STORE_BRAND_PREFIX_RE, '').trim();
  for (const [re, replacement] of RECEIPT_ABBREV_RULES) {
    text = text.replace(re, replacement);
  }
  text = text.replace(/\s+/g, ' ').trim();
  if (!text) return cleanProductName(raw);
  // Groß-/Kleinschreibung glätten, wenn der Bon komplett in GROSSBUCHSTABEN war
  if (wasAllCaps) {
    text = text
      .toLowerCase()
      .replace(/(^|\s|-)([a-zäöüß])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
  }
  return text;
}

/**
 * Offline-Parser für kopierten oder per lokalem OCR erkannten deutschen Kassenbon-Text (ohne KI-Aufruf).
 * Unterstützt einzeilige ("Milbona Sauerrahm 0,79 A") sowie zweizeilige Lidl/Aldi-Mengenzeilen
 * ("Belbake Mandeln gem." + nächste Zeile "2 x 1,49  2,98 A").
 */
export function parseReceiptTextLocally(
  rawText: string,
  fallbackStoreName = 'Supermarkt',
): ParsedReceiptResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let storeName = fallbackStoreName;
  for (const line of lines.slice(0, 10)) {
    const found = KNOWN_STORES.find(([re]) => re.test(line));
    if (found) {
      storeName = found[1];
      break;
    }
  }

  let explicitTotal: number | null = null;
  const items: ReceiptLineItem[] = [];
  let pendingNameLine: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const sumMatch = line.match(SUM_LINE_RE);
    if (sumMatch) {
      const parsedSum = parseFloat(sumMatch[1].replace(',', '.'));
      if (Number.isFinite(parsedSum) && parsedSum > 0) {
        explicitTotal = Math.round(parsedSum * 100) / 100;
      }
      pendingNameLine = null;
      continue;
    }

    if (SKIP_LINE_RE.test(line)) {
      pendingNameLine = null;
      continue;
    }

    // Zweizeiliges Discounter-Muster: Zeile enthält nur "2 x 1,49   2,98 A" (Artikelname stand eine Zeile drüber)
    const qtyOnlyLine = line.match(
      /^(\d+)\s*[x×*]\s*\d{1,4}[.,]\d{2}\s+(-?\d{1,4}[.,]\d{2})\s*(?:€|EUR)?\s*[AB12*]?\s*$/i,
    );
    if (qtyOnlyLine && pendingNameLine) {
      const qty = parseInt(qtyOnlyLine[1], 10);
      const totalPriceEur = parseFloat(qtyOnlyLine[2].replace(',', '.'));
      if (Number.isFinite(qty) && qty > 0 && Number.isFinite(totalPriceEur) && totalPriceEur > 0) {
        const cleanedRaw = cleanProductName(pendingNameLine);
        items.push({
          id: makeReceiptItemId(items.length),
          rawName: cleanedRaw,
          normalizedName: normalizeReceiptProductName(cleanedRaw),
          quantity: qty,
          unit: '×',
          totalPriceEur: Math.round(totalPriceEur * 100) / 100,
          isPrivate: false,
          includeInHistory: true,
        });
      }
      pendingNameLine = null;
      continue;
    }

    // Preis am Zeilenende extrahieren: z. B. "Bio Haferdrink 1,49 A" oder "2 x Milch 2,98 €"
    const priceMatch = line.match(/(-?\d{1,4}[.,]\d{2})\s*(?:€|EUR)?\s*[AB12*]?\s*$/i);
    if (!priceMatch) {
      // Merken als möglicher Artikelname für eine folgende Mengenzeile ("2 x 1,49  2,98")
      if (/[a-zA-ZäöüÄÖÜ]{3,}/.test(line) && !/^\d{2}[./-]\d{2}[./-]\d{2,4}/.test(line)) {
        pendingNameLine = line;
      } else {
        pendingNameLine = null;
      }
      continue;
    }

    pendingNameLine = null;
    const totalPriceEur = parseFloat(priceMatch[1].replace(',', '.'));
    if (!Number.isFinite(totalPriceEur) || totalPriceEur <= 0) continue;

    let namePart = line.slice(0, priceMatch.index).trim();
    if (!namePart) continue;

    let quantity = 1;
    let unit = '×';

    // Führendes Multiplikator-Muster: "2 x 1,49 Hafermilch" oder "2x Hafermilch"
    const leadingQty = namePart.match(
      /^(\d+)\s*[x×*]\s*(?:\d+[.,]\d{2}\s*)?(.+)$/i,
    );
    if (leadingQty) {
      const q = parseInt(leadingQty[1], 10);
      if (Number.isFinite(q) && q > 0) {
        quantity = q;
        namePart = leadingQty[2].trim();
      }
    } else {
      // Optionales Gewicht/Volumen am Ende des Namens: "Hackfleisch 500 g"
      const unitSuffix = namePart.match(
        /(\d+(?:[.,]\d+)?)\s*(kg|g|l|ml|pkg|fl|dose|glas|becher|bund)\b/i,
      );
      if (unitSuffix) {
        const q = parseFloat(unitSuffix[1].replace(',', '.'));
        if (Number.isFinite(q) && q > 0) {
          quantity = q;
          unit = normalizeUnitCanonical(unitSuffix[2]);
        }
      }
    }

    const cleaned = cleanProductName(namePart);
    if (!cleaned || /^[\d.,€%\s-]+$/.test(cleaned)) continue;

    items.push({
      id: makeReceiptItemId(items.length),
      rawName: cleaned,
      normalizedName: normalizeReceiptProductName(cleaned),
      quantity,
      unit,
      totalPriceEur: Math.round(totalPriceEur * 100) / 100,
      isPrivate: false,
      includeInHistory: true,
    });
  }

  const summedItems =
    Math.round(items.reduce((sum, it) => sum + it.totalPriceEur, 0) * 100) / 100;

  return {
    storeName,
    totalEur: explicitTotal ?? summedItems,
    purchasedAt: Date.now(),
    items,
  };
}

/**
 * Kontrast-Vorbereitung für Thermopapier-Kassenbons (Graustufen + Kontrastanhebung),
 * damit lokale OCR-Erkennung ohne KI möglichst viele Zeilen sauber liest.
 */
async function preprocessReceiptImageForOcr(file: File): Promise<string | File> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return file;
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Bild konnte nicht geladen werden.'));
        el.src = objectUrl;
      });

      const maxDim = 1800;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, targetW, targetH);
      const imgData = ctx.getImageData(0, 0, targetW, targetH);
      const data = imgData.data;

      // Graustufen + sanfte Kontrastspreizung für Thermopapier
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const contrasted = Math.max(0, Math.min(255, (lum - 128) * 1.45 + 135));
        data[i] = contrasted;
        data[i + 1] = contrasted;
        data[i + 2] = contrasted;
      }
      ctx.putImageData(imgData, 0, 0);
      return canvas.toDataURL('image/png');
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

/**
 * Analysiert ein Kassenbon-Foto lokal im Browser per Tesseract.js OCR — komplett ohne KI-API-Key.
 */
export async function parseReceiptWithLocalOcr(
  file: File,
  fallbackStoreName = 'Supermarkt',
  onProgress?: (percent: number) => void,
): Promise<ParsedReceiptResult> {
  onProgress?.(5);
  const prepared = await preprocessReceiptImageForOcr(file);
  onProgress?.(15);

  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('deu', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.min(98, Math.round(20 + m.progress * 78)));
      }
    },
  });

  try {
    const { data } = await worker.recognize(prepared);
    const rawOcrText = data?.text ?? '';
    onProgress?.(100);
    const parsed = parseReceiptTextLocally(rawOcrText, fallbackStoreName);
    return {
      ...parsed,
      rawOcrText,
    };
  } finally {
    await worker.terminate();
  }
}

interface GeminiReceiptResponse {
  storeName?: string;
  totalEur?: number;
  items?: Array<{
    rawName?: string;
    normalizedName?: string;
    quantity?: number;
    unit?: string;
    totalPriceEur?: number;
  }>;
}

/**
 * Analysiert ein Kassenbon-Foto oder ein eBon-PDF per Gemini Multimodal API.
 */
export async function parseReceiptWithGemini(
  file: File,
  config: GeminiConfig,
  fallbackStoreName = 'Supermarkt',
): Promise<ParsedReceiptResult> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error(
      'Kein Gemini API-Key hinterlegt. Bitte unter Einstellungen → Gemini eintragen oder unten eBon-Text direkt einfügen.',
    );
  }

  const { mimeType, base64 } = await prepareFileForGemini(file);
  const model = (config.model || 'gemini-2.5-flash').trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemPrompt = [
    'Du bist ein präziser Kassenbon- & eBon-Parser für deutsche Supermärkte und Drogerien.',
    'Lies alle gekauften Artikel mit ihrem Gesamtpreis (totalPriceEur) aus dem Bild oder PDF aus.',
    'Übersetze kryptische Kassenbon-Abkürzungen in klare, kurze deutsche Produktnamen für normalizedName (z. B. "JA! HAFERDR. BAR." -> "Hafermilch", "GUT&G. BIO EIER 10" -> "Eier", "RINDERHACK 500G" -> "Rinderhackfleisch").',
    'Verwende für unit nur Standard-Einheiten aus: ×, g, kg, Pkg, L, ml, Fl, Becher, Dose, Glas, Bund, Netz, Btl, Rolle.',
    'Ignoriere Pfand-, Leergut-, Rabatt-Storno-, MwSt-/Steuer-, Summen- und Kartenzahlungs-Zeilen.',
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
          parts: [
            { inlineData: { mimeType, data: base64 } },
            { text: 'Analysiere diesen deutschen Kassenbon / eBon vollständig.' },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            storeName: { type: 'STRING' },
            totalEur: { type: 'NUMBER' },
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  rawName: { type: 'STRING' },
                  normalizedName: { type: 'STRING' },
                  quantity: { type: 'NUMBER' },
                  unit: { type: 'STRING' },
                  totalPriceEur: { type: 'NUMBER' },
                },
                required: ['rawName', 'normalizedName', 'quantity', 'unit', 'totalPriceEur'],
              },
            },
          },
          required: ['storeName', 'totalEur', 'items'],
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
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!jsonText) {
    throw new Error('Gemini konnte keinen Kassenbon auf der Datei erkennen.');
  }

  const parsed = JSON.parse(jsonText) as GeminiReceiptResponse;
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];

  const items: ReceiptLineItem[] = rawItems
    .filter((it) => typeof it.normalizedName === 'string' && it.normalizedName.trim().length > 0)
    .map((it, idx) => ({
      id: makeReceiptItemId(idx),
      rawName: (it.rawName || it.normalizedName || '').trim(),
      normalizedName: it.normalizedName!.trim(),
      quantity:
        typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity > 0
          ? Math.round(it.quantity * 100) / 100
          : 1,
      unit: normalizeUnitCanonical(it.unit),
      totalPriceEur:
        typeof it.totalPriceEur === 'number' &&
        Number.isFinite(it.totalPriceEur) &&
        it.totalPriceEur > 0
          ? Math.round(it.totalPriceEur * 100) / 100
          : 0,
      isPrivate: false,
      includeInHistory: true,
    }))
    .filter((it) => it.totalPriceEur > 0);

  const summed =
    Math.round(items.reduce((sum, it) => sum + it.totalPriceEur, 0) * 100) / 100;
  const totalEur =
    typeof parsed.totalEur === 'number' && Number.isFinite(parsed.totalEur) && parsed.totalEur > 0
      ? Math.round(parsed.totalEur * 100) / 100
      : summed;

  return {
    storeName: parsed.storeName?.trim() || fallbackStoreName,
    totalEur,
    purchasedAt: Date.now(),
    items,
  };
}
