import {
  Camera,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  Loader2,
  Minus,
  Plus,
  Receipt,
  ScanText,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  parseReceiptTextLocally,
  parseReceiptWithGemini,
  parseReceiptWithLocalOcr,
} from '../services/receipt/receiptParser';
import type {
  GeminiConfig,
  ProductPriceMemory,
  ReceiptLineItem,
  SavedReceipt,
} from '../types/shopping';
import { compressImageToDataUrl } from '../utils/imageUtils';
import { buildSplitSummaryText, formatEur } from '../utils/priceMemory';
import { COMMON_UNITS } from '../utils/voiceParser';

interface ReceiptScannerModalProps {
  activeListId: string;
  activeListName: string;
  geminiConfig: GeminiConfig;
  priceHistory: Record<string, ProductPriceMemory>;
  receipts: SavedReceipt[];
  onSaveReceipt: (payload: {
    storeName: string;
    listId?: string;
    purchasedAt?: number;
    items: ReceiptLineItem[];
    totalEur: number;
    photoDataUrl?: string;
    note?: string;
  }) => void;
  onDeleteReceipt: (receiptId: string) => void;
  onOpenGeminiSettings: () => void;
  onClose: () => void;
}

export function ReceiptScannerModal({
  activeListId,
  activeListName,
  geminiConfig,
  priceHistory,
  receipts,
  onSaveReceipt,
  onDeleteReceipt,
  onOpenGeminiSettings,
  onClose,
}: ReceiptScannerModalProps) {
  const [tab, setTab] = useState<'scan' | 'history'>('scan');
  const [loading, setLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [statusInfo, setStatusInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [storeName, setStoreName] = useState(activeListName || 'Supermarkt');
  const [purchasedAt, setPurchasedAt] = useState(() => Date.now());
  const [items, setItems] = useState<ReceiptLineItem[]>([]);
  const [receiptPhotoDataUrl, setReceiptPhotoDataUrl] = useState<string | undefined>(undefined);
  const [manualTotalEur, setManualTotalEur] = useState('');
  const [receiptNote, setReceiptNote] = useState('');
  const [splitPeople, setSplitPeople] = useState(2);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [priceSearch, setPriceSearch] = useState('');
  const [viewingReceipt, setViewingReceipt] = useState<SavedReceipt | null>(null);

  const hasGeminiKey = Boolean(geminiConfig.apiKey.trim());

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setStatusInfo(null);
    setOcrProgress(null);

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    // 1. Foto immer sofort lokal komprimieren & als Bon-Nachweis bereithalten
    let savedPhoto: string | undefined;
    if (!isPdf) {
      try {
        savedPhoto = await compressImageToDataUrl(file, 1200, 0.78);
        setReceiptPhotoDataUrl(savedPhoto);
      } catch {
        // Falls Kompression fehlschlägt, versuchen wir trotzdem OCR/Gemini
      }
    }

    // 2. PDF ohne Gemini kann nicht als Foto angezeigt/OCR-gescannt werden
    if (isPdf && !hasGeminiKey) {
      setError(
        'PDF-eBons benötigen einen Gemini-Key — oder kopiere den eBon-Text unten direkt ins Textfeld.',
      );
      return;
    }

    setLoading(true);
    try {
      if (hasGeminiKey) {
        const result = await parseReceiptWithGemini(
          file,
          geminiConfig,
          activeListName || 'Supermarkt',
        );
        setStoreName(result.storeName);
        setPurchasedAt(result.purchasedAt);
        setItems(result.items);
        if (result.totalEur > 0) {
          setManualTotalEur(result.totalEur.toFixed(2));
        }
        if (result.items.length === 0) {
          setStatusInfo(
            'Keine einzelnen Artikel erkannt — du kannst das Bon-Foto trotzdem direkt ablegen.',
          );
        }
      } else {
        // 100 % lokale Texterkennung ohne KI-API (Tesseract.js im Browser)
        setOcrProgress(5);
        const result = await parseReceiptWithLocalOcr(
          file,
          activeListName || 'Supermarkt',
          (pct) => setOcrProgress(pct),
        );
        setStoreName(result.storeName);
        setPurchasedAt(result.purchasedAt);
        if (result.totalEur > 0) {
          setManualTotalEur(result.totalEur.toFixed(2));
        }
        if (result.items.length > 0) {
          setItems(result.items);
          setStatusInfo(
            `${result.items.length} Positionen ohne KI erkannt — bitte kurz prüfen oder direkt speichern.`,
          );
        } else {
          if (result.rawOcrText?.trim()) {
            setRawText(result.rawOcrText.trim());
          }
          setStatusInfo(
            'Bon-Foto bereit! Automatische Texterkennung fand keine klaren Preiszeilen — du kannst das Foto einfach direkt ablegen.',
          );
        }
      }
    } catch (err) {
      if (savedPhoto) {
        setStatusInfo(
          'Texterkennung war gerade nicht möglich (z. B. offline). Dein Bon-Foto ist aber bereit und kann direkt gespeichert werden!',
        );
      } else {
        setError(err instanceof Error ? err.message : 'Kassenbon-Analyse fehlgeschlagen.');
      }
    } finally {
      setLoading(false);
      setOcrProgress(null);
    }
  };

  const handleParseTextOffline = () => {
    setError(null);
    setStatusInfo(null);
    const parsed = parseReceiptTextLocally(rawText, activeListName || 'Supermarkt');
    if (parsed.items.length === 0) {
      setError(
        'Keine Preiszeilen erkannt (z. B. "Sauerrahm 0,79"). Bitte pro Zeile Artikel + Preis angeben.',
      );
      return;
    }
    setStoreName(parsed.storeName);
    setPurchasedAt(parsed.purchasedAt);
    setItems(parsed.items);
    if (parsed.totalEur > 0) {
      setManualTotalEur(parsed.totalEur.toFixed(2));
    }
  };

  const updateLine = (id: string, patch: Partial<ReceiptLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeLine = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const addEmptyLine = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `rcpt_manual_${Date.now()}`,
        rawName: '',
        normalizedName: 'Neuer Artikel',
        quantity: 1,
        unit: '×',
        totalPriceEur: 1.0,
        isPrivate: false,
        includeInHistory: true,
      },
    ]);
  };

  const totals = useMemo(() => {
    const shared = items
      .filter((i) => !i.isPrivate)
      .reduce((s, i) => s + (Number.isFinite(i.totalPriceEur) ? i.totalPriceEur : 0), 0);
    const priv = items
      .filter((i) => i.isPrivate)
      .reduce((s, i) => s + (Number.isFinite(i.totalPriceEur) ? i.totalPriceEur : 0), 0);
    return {
      total: Math.round((shared + priv) * 100) / 100,
      shared: Math.round(shared * 100) / 100,
      priv: Math.round(priv * 100) / 100,
      perPerson: Math.round((shared / Math.max(1, splitPeople)) * 100) / 100,
    };
  }, [items, splitPeople]);

  const handleCopySplit = async () => {
    const text = buildSplitSummaryText(storeName, items, splitPeople, purchasedAt);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg('Split-Zusammenfassung kopiert!');
      window.setTimeout(() => setCopiedMsg(null), 2200);
    } catch {
      setCopiedMsg('Kopieren fehlgeschlagen');
    }
  };

  const resetDraft = () => {
    setItems([]);
    setRawText('');
    setReceiptPhotoDataUrl(undefined);
    setManualTotalEur('');
    setReceiptNote('');
    setStatusInfo(null);
    setError(null);
  };

  const handleSaveAll = () => {
    if (items.length === 0 && !receiptPhotoDataUrl) return;
    const parsedManualTotal = parseFloat(manualTotalEur.replace(',', '.'));
    const finalTotal =
      items.length > 0
        ? totals.total
        : Number.isFinite(parsedManualTotal) && parsedManualTotal > 0
          ? Math.round(parsedManualTotal * 100) / 100
          : 0;

    onSaveReceipt({
      storeName,
      listId: activeListId,
      purchasedAt,
      items,
      totalEur: finalTotal,
      photoDataUrl: receiptPhotoDataUrl,
      note: receiptNote.trim() || undefined,
    });
    resetDraft();
    setTab('history');
    setCopiedMsg(
      items.length > 0 ? 'Preise & Bon gespeichert!' : 'Kassenbon-Foto im Archiv gespeichert!',
    );
    window.setTimeout(() => setCopiedMsg(null), 2500);
  };

  const priceEntries = useMemo(() => {
    const q = priceSearch.trim().toLowerCase();
    return Object.values(priceHistory)
      .filter((m) => !q || m.displayName.toLowerCase().includes(q))
      .sort((a, b) => {
        const aLast = a.records[0]?.recordedAt ?? 0;
        const bLast = b.records[0]?.recordedAt ?? 0;
        return bLast - aLast;
      });
  }, [priceHistory, priceSearch]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white">
              <Receipt className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Kassenbons, Preise & WG-Split
              </h2>
              <p className="text-[11px] text-slate-500">
                Bon abfotografieren → ablegen & Preise ohne KI erkennen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('scan')}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'scan'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            📸 Bon erfassen
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'history'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            🗂️ Kassenbons & Preise ({receipts.length})
          </button>
        </div>

        {copiedMsg && (
          <div className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            ✓ {copiedMsg}
          </div>
        )}

        {tab === 'scan' && (
          <div className="space-y-3">
            {/* Foto / eBon Upload */}
            <div className="grid grid-cols-2 gap-2">
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3 py-3 text-center text-xs font-bold text-indigo-700 transition active:scale-95 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300">
                <Camera className="h-5 w-5" />
                <span>Bon abfotografieren</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFilePicked(e)}
                  className="hidden"
                />
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-center text-xs font-bold text-slate-700 transition active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <FileText className="h-5 w-5" />
                <span>Foto / eBon wählen</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => void handleFilePicked(e)}
                  className="hidden"
                />
              </label>
            </div>

            {!hasGeminiKey && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200">
                <span className="flex items-center gap-1.5">
                  <ScanText className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    Funktioniert ohne KI: Fotos werden direkt archiviert & lokal per OCR ausgelesen.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onOpenGeminiSettings}
                  title="Optional: Gemini-Key für noch präzisere Abkürzungs-Erkennung"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200 dark:bg-slate-800 dark:text-indigo-300 dark:ring-indigo-900"
                >
                  <Sparkles className="h-3 w-3" />
                  Optional KI
                </button>
              </div>
            )}

            {loading && (
              <div className="space-y-1.5 rounded-2xl bg-slate-50 px-3 py-3.5 text-xs font-bold text-indigo-600 dark:bg-slate-800">
                <div className="flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {ocrProgress !== null
                    ? `Texterkennung ohne KI läuft… ${ocrProgress} %`
                    : 'Kassenbon wird ausgewertet…'}
                </div>
                {ocrProgress !== null && (
                  <div className="mx-auto h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                      style={{ width: `${ocrProgress}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {statusInfo && !loading && (
              <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {statusInfo}
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </div>
            )}

            {/* Bon-Foto Vorschau & Direkt-Ablage (auch ganz ohne einzelne Artikelzeilen!) */}
            {receiptPhotoDataUrl && items.length === 0 && !loading && (
              <div className="space-y-2.5 rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="flex items-start gap-3">
                  <img
                    src={receiptPhotoDataUrl}
                    alt="Kassenbon-Vorschau"
                    className="h-24 w-20 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-xs dark:border-slate-700"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder="Laden (z. B. Lidl)"
                      aria-label="Ladenname"
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={manualTotalEur}
                        onChange={(e) => setManualTotalEur(e.target.value)}
                        placeholder="Gesamt € (optional)"
                        aria-label="Gesamtbetrag in Euro"
                        className="w-32 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        type="text"
                        value={receiptNote}
                        onChange={(e) => setReceiptNote(e.target.value)}
                        placeholder="Notiz (optional)"
                        aria-label="Notiz zum Bon"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={resetDraft}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    Verwerfen
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
                  >
                    <Check className="h-4 w-4" />
                    Bon-Foto im Archiv speichern
                  </button>
                </div>
              </div>
            )}

            {/* Offline Text-Parser Fallback */}
            {items.length === 0 && !loading && (
              <div className="space-y-2">
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={4}
                  placeholder={
                    'Oder eBon-Text hier einfügen (100 % offline):\nLidl\nMilbona Sauerrahm 0,79 A\nBelbake Mandeln gem. 1,49 A\nHimbeergelee 1,89 A'
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={!rawText.trim()}
                  onClick={handleParseTextOffline}
                  className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white disabled:opacity-40 dark:bg-slate-700"
                >
                  eBon-Text offline erkennen
                </button>
              </div>
            )}

            {/* Review & WG-Split Bereich */}
            {items.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  {receiptPhotoDataUrl && (
                    <img
                      src={receiptPhotoDataUrl}
                      alt="Angehängtes Bon-Foto"
                      className="h-9 w-8 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                    />
                  )}
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    aria-label="Ladenname"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={addEmptyLine}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Zeile
                  </button>
                </div>

                <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {items.map((line) => (
                    <div
                      key={line.id}
                      className={`rounded-xl border p-2 ${
                        line.isPrivate
                          ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={line.includeInHistory}
                          onChange={(e) =>
                            updateLine(line.id, { includeInHistory: e.target.checked })
                          }
                          title="Ins Preisgedächtnis übernehmen"
                          className="h-3.5 w-3.5 rounded accent-emerald-600"
                        />
                        <input
                          type="text"
                          value={line.normalizedName}
                          onChange={(e) =>
                            updateLine(line.id, { normalizedName: e.target.value })
                          }
                          className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-0.5 text-xs font-semibold text-slate-900 outline-none focus:bg-slate-100 dark:text-slate-100 dark:focus:bg-slate-800"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={line.totalPriceEur}
                          onChange={(e) =>
                            updateLine(line.id, {
                              totalPriceEur: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          aria-label="Preis in Euro"
                          className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-right text-xs font-bold tabular-nums dark:border-slate-700 dark:bg-slate-800"
                        />
                        <span className="text-[11px] font-bold text-slate-500">€</span>
                        <button
                          type="button"
                          onClick={() => removeLine(line.id)}
                          aria-label="Zeile löschen"
                          className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-2 pl-5">
                        <div className="flex items-center gap-1 text-[11px]">
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={line.quantity}
                            onChange={(e) =>
                              updateLine(line.id, {
                                quantity: Math.max(0.1, parseFloat(e.target.value) || 1),
                              })
                            }
                            className="w-12 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-center font-semibold dark:border-slate-700 dark:bg-slate-800"
                          />
                          <select
                            value={line.unit}
                            onChange={(e) => updateLine(line.id, { unit: e.target.value })}
                            className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-semibold dark:border-slate-700 dark:bg-slate-800"
                          >
                            {Array.from(new Set([line.unit, ...COMMON_UNITS])).map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => updateLine(line.id, { isPrivate: !line.isPrivate })}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                            line.isPrivate
                              ? 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-200'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}
                        >
                          {line.isPrivate ? 'Privat' : 'Gemeinsam'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* WG-/Paar-Split Rechner */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Gesamt: </span>
                      <strong className="text-slate-900 dark:text-white">
                        {formatEur(totals.total)}
                      </strong>
                      {totals.priv > 0 && (
                        <span className="ml-2 text-[11px] text-amber-700 dark:text-amber-300">
                          (Privat: {formatEur(totals.priv)})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-500" />
                      <button
                        type="button"
                        onClick={() => setSplitPeople((p) => Math.max(1, p - 1))}
                        aria-label="Personen verringern"
                        className="rounded-lg bg-white p-1 shadow-2xs dark:bg-slate-700"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[46px] text-center font-bold">
                        {splitPeople} Pers.
                      </span>
                      <button
                        type="button"
                        onClick={() => setSplitPeople((p) => Math.min(12, p + 1))}
                        aria-label="Personen erhöhen"
                        className="rounded-lg bg-white p-1 shadow-2xs dark:bg-slate-700"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs dark:border-slate-700">
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      Gemeinsam: {formatEur(totals.shared)} → je {formatEur(totals.perPerson)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySplit()}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-2xs dark:bg-slate-700 dark:text-slate-100"
                    >
                      <Copy className="h-3 w-3" />
                      Split kopieren
                    </button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={resetDraft}
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Zurück
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-sm"
                  >
                    <Check className="h-4 w-4" />
                    Preise & Bon speichern
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-4">
            {/* Gespeicherte Kassenbons (inkl. Foto-Archiv) */}
            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-500">
                Gespeicherte Kassenbons ({receipts.length})
              </div>
              {receipts.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400 dark:border-slate-800">
                  Noch keine Kassenbons abgelegt. Fotografiere links deinen nächsten Bon ab!
                </p>
              ) : (
                <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <button
                        type="button"
                        disabled={!r.photoDataUrl}
                        onClick={() => r.photoDataUrl && setViewingReceipt(r)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default"
                      >
                        {r.photoDataUrl ? (
                          <img
                            src={r.photoDataUrl}
                            alt={`Kassenbon ${r.storeName}`}
                            className="h-11 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-cover shadow-2xs dark:border-slate-700"
                          />
                        ) : (
                          <span className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-slate-400 dark:bg-slate-800">
                            <ImageIcon className="h-4 w-4" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold text-slate-800 dark:text-slate-100">
                            {r.storeName}
                            {r.totalEur > 0 ? ` · ${formatEur(r.totalEur)}` : ''}
                          </div>
                          <div className="truncate text-[10px] text-slate-500">
                            {new Date(r.purchasedAt).toLocaleDateString('de-DE')}
                            {r.itemCount > 0 ? ` · ${r.itemCount} Artikel` : ' · Bon-Foto'}
                            {r.note ? ` · ${r.note}` : ''}
                            {r.privateTotalEur > 0
                              ? ` · Gemeinsam: ${formatEur(r.sharedTotalEur)}`
                              : ''}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReceipt(r.id)}
                        aria-label="Bon löschen"
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Preis-Gedächtnis */}
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <input
                type="text"
                value={priceSearch}
                onChange={(e) => setPriceSearch(e.target.value)}
                placeholder="Produkt im Preis-Gedächtnis suchen..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />

              {priceEntries.length === 0 ? (
                <p className="mt-3 text-center text-xs text-slate-400">
                  Noch keine Preise gespeichert. Scanne einen Bon oder trage beim Artikel einen Preis ein.
                </p>
              ) : (
                <div className="mt-2 max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {priceEntries.map((entry) => {
                    const latestByStore = new Map<string, (typeof entry.records)[0]>();
                    for (const rec of entry.records) {
                      const k = rec.storeName.toLowerCase();
                      if (!latestByStore.has(k)) latestByStore.set(k, rec);
                    }
                    const stores = Array.from(latestByStore.values()).sort(
                      (a, b) => a.priceEur - b.priceEur,
                    );
                    return (
                      <div
                        key={entry.canonicalKey}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {entry.displayName}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {stores.map((st, idx) => (
                            <span
                              key={st.storeName}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                idx === 0 && stores.length > 1
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {st.storeName}: {formatEur(st.priceEur)} ({st.quantity} {st.unit})
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Vollbild-Lightbox für gespeicherte Bon-Fotos */}
      {viewingReceipt?.photoDataUrl && (
        <div
          className="fixed inset-0 z-60 flex flex-col items-center justify-center bg-slate-950/90 p-4"
          onClick={(e) => {
            e.stopPropagation();
            setViewingReceipt(null);
          }}
        >
          <div
            className="mb-3 flex w-full max-w-lg items-center justify-between text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="text-sm font-bold">
                {viewingReceipt.storeName}
                {viewingReceipt.totalEur > 0 ? ` · ${formatEur(viewingReceipt.totalEur)}` : ''}
              </div>
              <div className="text-xs text-slate-300">
                {new Date(viewingReceipt.purchasedAt).toLocaleDateString('de-DE')}
                {viewingReceipt.note ? ` · ${viewingReceipt.note}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setViewingReceipt(null)}
              aria-label="Foto schließen"
              className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <img
            src={viewingReceipt.photoDataUrl}
            alt={`Kassenbon ${viewingReceipt.storeName}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] max-w-full rounded-2xl bg-white object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
