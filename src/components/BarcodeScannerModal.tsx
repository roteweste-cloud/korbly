import {
  Camera,
  Check,
  Loader2,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  lookupBarcodeProduct,
  type BarcodeLookupResult,
} from '../services/barcode/openFoodFacts';
import type { Category, ProductMemory, ShoppingList } from '../types/shopping';
import { COMMON_UNITS } from '../utils/voiceParser';

interface BarcodeScannerModalProps {
  categories: Category[];
  lists: ShoppingList[];
  activeListId: string;
  productMemories: Record<string, ProductMemory>;
  customIcons: Record<string, string>;
  customCategories: Record<string, string>;
  onAddScannedItem: (
    item: {
      name: string;
      quantity: number;
      unit: string;
      categoryId: string;
      icon: string;
      note?: string;
      listId: string;
    },
    memoryToSave?: {
      ean: string;
      preferredBrand?: string;
      defaultQuantity: number;
      defaultUnit: string;
    },
  ) => void;
  onClose: () => void;
}

interface NativeBarcodeDetector {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => NativeBarcodeDetector;
  }
}

export function BarcodeScannerModal({
  categories,
  lists,
  activeListId,
  productMemories,
  customIcons,
  customCategories,
  onAddScannedItem,
  onClose,
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pauseScanRef = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState('Kamera wird gestartet...');
  const [manualEan, setManualEan] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<BarcodeLookupResult | null>(null);

  // Editierbare Felder für den Treffer / Neuanlage
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('×');
  const [categoryId, setCategoryId] = useState('other');
  const [targetListId, setTargetListId] = useState(activeListId);
  const [rememberMemory, setRememberMemory] = useState(true);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const activeLists = lists.filter((l) => !l.deletedAt);
  const activeCategories = categories
    .filter((c) => !c.deletedAt)
    .sort((a, b) => a.order - b.order);

  const handleBarcodeDetected = useCallback(
    async (rawCode: string) => {
      const clean = rawCode.replace(/\D/g, '');
      if (!clean || pauseScanRef.current) return;

      pauseScanRef.current = true;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }

      setManualEan(clean);
      setLookingUp(true);
      setScanStatus(`Barcode ${clean} erkannt — suche Produkt...`);
      try {
        const res = await lookupBarcodeProduct(
          clean,
          productMemories,
          customIcons,
          customCategories,
        );
        setLookupResult(res);
        setName(res.name);
        setBrand(res.brand ?? '');
        setQuantity(String(res.quantity));
        setUnit(res.unit);
        setCategoryId(res.categoryId);
      } finally {
        setLookingUp(false);
      }
    },
    [productMemories, customIcons, customCategories],
  );

  const resetForNextScan = () => {
    setLookupResult(null);
    setManualEan('');
    setName('');
    setBrand('');
    setQuantity('1');
    setUnit('×');
    setCategoryId('other');
    pauseScanRef.current = false;
    setScanStatus('EAN-Barcode der leeren Packung ins Bild halten...');
  };

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let zxingControls: { stop: () => void } | null = null;

    const startScanner = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Kamera in dieser Umgebung nicht verfügbar. Du kannst den EAN-Code unten eingeben.');
        return;
      }

      try {
        // 1. Native BarcodeDetector (sehr schnell auf Android Chrome / WebView)
        if (typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function') {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } },
            audio: false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          await video.play();
          setScanStatus('EAN-Barcode der leeren Packung ins Bild halten...');

          const detector = new window.BarcodeDetector({
            formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
          });

          const tick = async () => {
            if (cancelled) return;
            const v = videoRef.current;
            if (v && !pauseScanRef.current && v.readyState >= 2) {
              try {
                const codes = await detector.detect(v);
                const first = codes.find((c) => c.rawValue)?.rawValue;
                if (first) {
                  void handleBarcodeDetected(first);
                }
              } catch {
                // einzelnes Frame ignorieren
              }
            }
            rafId = window.requestAnimationFrame(() => void tick());
          };

          rafId = window.requestAnimationFrame(() => void tick());
          return;
        }

        // 2. Fallback: Lazy-Import @zxing/browser
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled || !videoRef.current) return;
        const reader = new BrowserMultiFormatReader();
        setScanStatus('EAN-Barcode der leeren Packung ins Bild halten...');
        zxingControls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          videoRef.current,
          (result) => {
            if (cancelled || pauseScanRef.current) return;
            const text = result?.getText();
            if (text) {
              void handleBarcodeDetected(text);
            }
          },
        );
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? `Kamera nicht verfügbar (${err.message}). EAN unten manuell eingeben.`
              : 'Kamera konnte nicht gestartet werden.',
          );
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (zxingControls) {
        try {
          zxingControls.stop();
        } catch {
          // ignore
        }
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [handleBarcodeDetected]);

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualEan.trim()) return;
    pauseScanRef.current = false;
    void handleBarcodeDetected(manualEan.trim());
  };

  const handleConfirmAdd = (continueScanning: boolean) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const parsedQty = parseFloat(quantity.replace(',', '.'));
    const safeQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1;
    const cleanBrand = brand.trim() || undefined;
    const ean = lookupResult?.ean || manualEan.replace(/\D/g, '');

    onAddScannedItem(
      {
        name: cleanName,
        quantity: safeQty,
        unit: unit.trim() || '×',
        categoryId,
        icon: lookupResult?.icon || '📦',
        note: cleanBrand,
        listId: targetListId,
      },
      rememberMemory && ean
        ? {
            ean,
            preferredBrand: cleanBrand,
            defaultQuantity: safeQty,
            defaultUnit: unit.trim() || '×',
          }
        : undefined,
    );

    if (continueScanning) {
      setAddedBanner(`✓ ${cleanName} hinzugefügt`);
      window.setTimeout(() => setAddedBanner(null), 2500);
      resetForNextScan();
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ScanBarcode className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Barcode-Scan (Leermachen)
              </h2>
              <p className="text-[11px] text-slate-500">
                Leere Packung scannen → Produkt, Marke & Größe direkt auf die Liste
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

        {addedBanner && (
          <div className="mb-2.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            {addedBanner}
          </div>
        )}

        {/* Kamera-Vorschau (ausgeblendet wenn ein Ergebnis geprüft wird) */}
        {!lookupResult && (
          <>
            {cameraError ? (
              <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <Camera className="h-4 w-4" />
                  Kamera-Hinweis
                </div>
                <p className="mt-1">{cameraError}</p>
              </div>
            ) : (
              <div className="relative mb-2.5 overflow-hidden rounded-2xl bg-slate-950">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-24 w-64 rounded-xl border-2 border-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
                </div>
              </div>
            )}

            <p className="mb-3 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
              {lookingUp ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-600">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {scanStatus}
                </span>
              ) : (
                scanStatus
              )}
            </p>

            {/* Manuelle EAN-Eingabe (immer verfügbar, auch offline / Desktop) */}
            <form onSubmit={handleManualLookup} className="flex gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={manualEan}
                onChange={(e) => setManualEan(e.target.value)}
                placeholder="Oder EAN-Nummer eintippen (z. B. 4008400402222)..."
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                disabled={lookingUp || !manualEan.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-indigo-600"
              >
                <Search className="h-3.5 w-3.5" />
                Suchen
              </button>
            </form>
          </>
        )}

        {/* Ergebnis- & Bearbeitungskarte */}
        {lookupResult && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{lookupResult.icon}</span>
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {lookupResult.found
                      ? lookupResult.source === 'local'
                        ? 'Aus deinem Merk-Speicher erkannt'
                        : 'Über OpenFoodFacts erkannt'
                      : 'Unbekannter Barcode — einmal benennen'}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    EAN {lookupResult.ean}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={resetForNextScan}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 shadow-2xs dark:bg-slate-900 dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" />
                Neu scannen
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">
                  Produktname
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="z. B. Hafermilch"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                  autoFocus={!lookupResult.found}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">
                  Marke / Notiz
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="z. B. Oatly Barista"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Menge</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Einheit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  {Array.from(new Set([unit, ...COMMON_UNITS])).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">Liste</label>
                <select
                  value={targetListId}
                  onChange={(e) => setTargetListId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                >
                  {activeLists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.icon} {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-500">Kategorie</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <input
                type="checkbox"
                checked={rememberMemory}
                onChange={(e) => setRememberMemory(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              Als Lieblingsmarke + Barcode (EAN) lokal merken
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => handleConfirmAdd(true)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-600 bg-white py-2.5 text-xs font-bold text-emerald-700 disabled:opacity-40 dark:bg-slate-900 dark:text-emerald-300"
              >
                <Plus className="h-4 w-4" />
                & weiter scannen
              </button>
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => handleConfirmAdd(false)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-40"
              >
                <Check className="h-4 w-4" />
                Auf die Liste
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
