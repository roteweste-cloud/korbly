import {
  Camera,
  Check,
  Copy,
  FileText,
  Loader2,
  Minus,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  parseReceiptTextLocally,
  parseReceiptWithGemini,
} from '../services/receipt/receiptParser';
import type {
  GeminiConfig,
  ProductPriceMemory,
  ReceiptLineItem,
  SavedReceipt,
} from '../types/shopping';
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
  const [error, setError] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [storeName, setStoreName] = useState(activeListName || 'Supermarkt');
  const [purchasedAt, setPurchasedAt] = useState(() => Date.now());
  const [items, setItems] = useState<ReceiptLineItem[]>([]);
  const [splitPeople, setSplitPeople] = useState(2);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [priceSearch, setPriceSearch] = useState('');

  const hasGeminiKey = Boolean(geminiConfig.apiKey.trim());

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setLoading(true);
    try {
      const result = await parseReceiptWithGemini(
        file,
        geminiConfig,
        activeListName || 'Supermarkt',
      );
      setStoreName(result.storeName);
      setPurchasedAt(result.purchasedAt);
      setItems(result.items);
      if (result.items.length === 0) {
        setError('Keine Artikelzeilen auf dem Kassenbon erkannt.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kassenbon-Analyse fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  };

  const handleParseTextOffline = () => {
    setError(null);
    const parsed = parseReceiptTextLocally(rawText, activeListName || 'Supermarkt');
    if (parsed.items.length === 0) {
      setError(
        'Keine Preiszeilen erkannt (z. B. "Hafermilch 1,49"). Bitte pro Zeile Artikel + Preis angeben.',
      );
      return;
    }
    setStoreName(parsed.storeName);
    setPurchasedAt(parsed.purchasedAt);
    setItems(parsed.items);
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

  const handleSaveAll = () => {
    if (items.length === 0) return;
    onSaveReceipt({
      storeName,
      listId: activeListId,
      purchasedAt,
      items,
      totalEur: totals.total,
    });
    setItems([]);
    setRawText('');
    setTab('history');
    setCopiedMsg('Preise & Bon im Gedächtnis gespeichert!');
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
                Kassenbon, Preise & WG-Split
              </h2>
              <p className="text-[11px] text-slate-500">
                Bon scannen → Preis-Gedächtnis füttern & Kosten aufteilen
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
            📸 Bon scannen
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
            📊 Preise & Verlauf ({receipts.length})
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
                <span>eBon (PDF / Bild)</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => void handleFilePicked(e)}
                  className="hidden"
                />
              </label>
            </div>

            {!hasGeminiKey && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-[11px] text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">
                <span>Für Foto-/PDF-Erkennung wird ein kostenloser Gemini-Key benötigt.</span>
                <button
                  type="button"
                  onClick={onOpenGeminiSettings}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-bold text-white"
                >
                  <Sparkles className="h-3 w-3" />
                  Key
                </button>
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-4 text-xs font-bold text-indigo-600 dark:bg-slate-800">
                <Loader2 className="h-4 w-4 animate-spin" />
                Kassenbon wird ausgewertet...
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
                    'Oder eBon-Text hier einfügen (100 % offline):\nREWE Markt\nHafermilch Barista 1 L 2,19\n2 x Eier Freiland 5,98\nKirschtomaten 500 g 1,99'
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

            {error && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </div>
            )}

            {/* Review & WG-Split Bereich */}
            {items.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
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
                    onClick={() => setItems([])}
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
            <div>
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
                <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {priceEntries.map((entry) => {
                    const latestByStore = new Map<string, typeof entry.records[0]>();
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

            {receipts.length > 0 && (
              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="mb-1.5 text-xs font-bold text-slate-500">
                  Gespeicherte Kassenbons
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-100">
                          {r.storeName} · {formatEur(r.totalEur)}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {new Date(r.purchasedAt).toLocaleDateString('de-DE')} · {r.itemCount} Artikel
                          {r.privateTotalEur > 0
                            ? ` · Gemeinsam: ${formatEur(r.sharedTotalEur)}`
                            : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteReceipt(r.id)}
                        aria-label="Bon löschen"
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
