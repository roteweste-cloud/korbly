import {
  ClipboardPaste,
  History,
  Mic,
  MicOff,
  Minus,
  Pencil,
  Plus,
  ScanBarcode,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { searchCatalog } from '../data/productCatalog';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type {
  Category,
  GeminiConfig,
  InputBarPosition,
  ProductMemory,
  ProductPriceMemory,
  RecentItem,
  ShoppingItem,
  SmartHistoryItem,
} from '../types/shopping';
import { estimateItemPrice, formatEur, type ItemPriceEstimate } from '../utils/priceMemory';
import { getCanonicalProductKey } from '../utils/quantityMerge';
import { formatQuantityLabel, parseGermanVoiceInput } from '../utils/voiceParser';
import { ItemVisual } from './ItemVisual';
import { QuantityBadge } from './QuantityBadge';

function hexToRgbTriplet(hex: string): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return '100, 116, 139';
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

interface EditModeViewProps {
  categories: Category[];
  items: ShoppingItem[];
  recentItems: RecentItem[];
  smartHistory?: SmartHistoryItem[];
  inputBarPosition?: InputBarPosition;
  customIcons: Record<string, string>;
  customCategories: Record<string, string>;
  geminiConfig: GeminiConfig;
  listName: string;
  productMemories?: Record<string, ProductMemory>;
  priceHistory?: Record<string, ProductPriceMemory>;
  onAddItem: (input: {
    name: string;
    quantity?: number;
    unit?: string;
    categoryId?: string;
    icon?: string;
    iconId?: string;
  }) => void;
  onAddParsedText: (text: string, useGeminiIfAvailable: boolean) => Promise<void>;
  onUpdateItem: (itemId: string, patch: Partial<ShoppingItem>) => void;
  onDeleteItem: (itemId: string) => void;
  onEditItem: (item: ShoppingItem) => void;
  onOpenCategoryManager: (categoryId?: string) => void;
  onOpenGeminiModal: () => void;
  onSnoozeRestock?: (itemName: string) => void;
  onOpenBarcodeScanner?: () => void;
}

interface ItemRowProps {
  item: ShoppingItem;
  memory?: ProductMemory;
  priceEstimate?: ItemPriceEstimate | null;
  onStepQty: (item: ShoppingItem, delta: number) => void;
  onEdit: (item: ShoppingItem) => void;
  onDelete: (itemId: string) => void;
}

function ItemRow({ item, memory, priceEstimate, onStepQty, onEdit, onDelete }: ItemRowProps) {
  const stepAmount = item.unit === 'g' || item.unit === 'ml' ? 50 : 1;

  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs transition dark:border-slate-800 dark:bg-slate-900">
      {/* Symbol + Name (Antippen öffnet Detail-Sheet) */}
      <button
        type="button"
        onClick={() => onEdit(item)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center text-2xl leading-none select-none">
          <ItemVisual
            icon={item.icon}
            iconId={item.iconId}
            name={item.name}
            customIcon={item.customIcon}
            sizePx={26}
            className="text-2xl"
          />
          {memory?.photoDataUrl && (
            <img
              src={memory.photoDataUrl}
              alt=""
              className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full border border-white object-cover shadow-2xs dark:border-slate-900"
            />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {item.name}
          </div>
          {(item.note || priceEstimate) && (
            <div className="flex flex-wrap items-center gap-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {item.note && <span className="truncate">{item.note}</span>}
              {priceEstimate && (
                <span className="font-semibold text-slate-400 dark:text-slate-500">
                  {item.note ? '· ' : ''}~{formatEur(priceEstimate.estimatedEur)}
                </span>
              )}
              {priceEstimate?.cheaperAt && (
                <span className="rounded bg-emerald-100 px-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  💡 {priceEstimate.cheaperAt.storeName}:{' '}
                  {formatEur(priceEstimate.cheaperAt.estimatedEur)}
                </span>
              )}
            </div>
          )}
        </div>
      </button>

      {/* Mengen-Stepper */}
      <div className="flex shrink-0 items-center gap-1 rounded-xl bg-emerald-50/90 p-0.5 ring-1 ring-emerald-200/80 dark:bg-emerald-950/40 dark:ring-emerald-800/70">
        <button
          type="button"
          onClick={() => onStepQty(item, -stepAmount)}
          aria-label={`Menge von ${item.name} verringern`}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-800 transition hover:bg-white active:scale-90 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onEdit(item)}
          className="min-w-[44px] rounded-lg bg-emerald-600 px-2 py-1 text-center text-xs font-extrabold text-white tabular-nums shadow-xs dark:bg-emerald-500"
        >
          {formatQuantityLabel(item.quantity, item.unit)}
        </button>
        <button
          type="button"
          onClick={() => onStepQty(item, stepAmount)}
          aria-label={`Menge von ${item.name} erhöhen`}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-emerald-800 transition hover:bg-white active:scale-90 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onDelete(item.id)}
        aria-label={`${item.name} löschen`}
        className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface CategoryCardProps {
  category: Category;
  items: ShoppingItem[];
  listName: string;
  productMemories: Record<string, ProductMemory>;
  priceHistory: Record<string, ProductPriceMemory>;
  onStepQty: (item: ShoppingItem, delta: number) => void;
  onEditItem: (item: ShoppingItem) => void;
  onDeleteItem: (itemId: string) => void;
  onOpenCategoryManager: (categoryId: string) => void;
}

function CategoryCard({
  category,
  items,
  listName,
  productMemories,
  priceHistory,
  onStepQty,
  onEditItem,
  onDeleteItem,
  onOpenCategoryManager,
}: CategoryCardProps) {
  const style: CSSProperties & { '--cat-rgb'?: string } = {
    '--cat-rgb': hexToRgbTriplet(category.color),
  };

  return (
    <section
      style={style}
      data-category-id={category.id}
      className="category-tinted-card rounded-2xl border p-2 transition-colors"
    >
      {/* Kategorie-Kopf mit dezentem Stift-Symbol oben rechts */}
      <div className="flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: category.color }}
          />
          <span className="text-sm leading-none">{category.icon}</span>
          <h3 className="truncate text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {category.name}
          </h3>
          <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            {items.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenCategoryManager(category.id)}
          aria-label={`Kategorien verwalten (${category.name})`}
          title="Kategorien & Laufweg verwalten"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/80 hover:text-slate-700 active:scale-95 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Artikel innerhalb der Kategorie */}
      <div className="mt-1 space-y-1.5">
        {items.map((item) => {
          const key = getCanonicalProductKey(item.name);
          const mem = key ? productMemories[key] : undefined;
          const est = estimateItemPrice(item, priceHistory, listName);
          return (
            <ItemRow
              key={item.id}
              item={item}
              memory={mem}
              priceEstimate={est}
              onStepQty={onStepQty}
              onEdit={onEditItem}
              onDelete={onDeleteItem}
            />
          );
        })}
      </div>
    </section>
  );
}

const HISTORY_INITIAL_VISIBLE = 12;

export function EditModeView({
  categories,
  items,
  recentItems,
  smartHistory = [],
  inputBarPosition = 'top',
  customIcons,
  customCategories,
  geminiConfig,
  listName,
  productMemories = {},
  priceHistory = {},
  onAddItem,
  onAddParsedText,
  onUpdateItem,
  onDeleteItem,
  onEditItem,
  onOpenCategoryManager,
  onOpenGeminiModal,
  onSnoozeRestock,
  onOpenBarcodeScanner,
}: EditModeViewProps) {
  const [query, setQuery] = useState('');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onFocusInput = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('korbly:focus-input', onFocusInput);
    return () => window.removeEventListener('korbly:focus-input', onFocusInput);
  }, []);

  const isBottomInput = inputBarPosition === 'bottom';

  const voice = useVoiceInput(async (transcript) => {
    setVoiceBusy(true);
    try {
      const preview = parseGermanVoiceInput(transcript, { customIcons, customCategories });
      await onAddParsedText(transcript, geminiConfig.useForVoice && Boolean(geminiConfig.apiKey));
      if (preview.length > 0) {
        const names = preview.map((p) => p.name).join(', ');
        setVoiceFeedback(`${preview.length} Artikel hinzugefügt: ${names}`);
      } else if (transcript.trim()) {
        setVoiceFeedback(`Hinzugefügt: ${transcript.trim()}`);
      }
      window.setTimeout(() => setVoiceFeedback(null), 3500);
    } finally {
      setVoiceBusy(false);
    }
  });

  const liveVoicePreview = useMemo(() => {
    if (!voice.interimTranscript.trim()) return [];
    return parseGermanVoiceInput(voice.interimTranscript, { customIcons, customCategories });
  }, [voice.interimTranscript, customIcons, customCategories]);

  const openItems = useMemo(
    () => items.filter((i) => !i.deletedAt && !i.checked),
    [items],
  );

  const orderedCategories = useMemo(
    () => categories.filter((c) => !c.deletedAt).sort((a, b) => a.order - b.order),
    [categories],
  );

  const suggestions = useMemo(
    () => searchCatalog(query, recentItems, customIcons, 6, customCategories),
    [query, recentItems, customIcons, customCategories],
  );

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>();
    for (const item of openItems) {
      const list = map.get(item.categoryId) ?? [];
      list.push(item);
      map.set(item.categoryId, list);
    }
    for (const [, arr] of map) {
      arr.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [openItems]);

  const visibleCategories = useMemo(
    () => orderedCategories.filter((c) => (itemsByCategory.get(c.id)?.length ?? 0) > 0),
    [orderedCategories, itemsByCategory],
  );

  const visibleHistory = useMemo(
    () => (showAllHistory ? smartHistory : smartHistory.slice(0, HISTORY_INITIAL_VISIBLE)),
    [smartHistory, showAllHistory],
  );

  const handleSubmitInput = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const parsed = parseGermanVoiceInput(trimmed, { customIcons, customCategories });
    if (parsed.length > 0) {
      for (const p of parsed) {
        onAddItem(p);
      }
    } else {
      onAddItem({ name: trimmed });
    }
    setQuery('');
    inputRef.current?.focus();
  };

  const handleStepQty = (item: ShoppingItem, delta: number) => {
    const next = Math.max(0.5, Math.round((item.quantity + delta) * 100) / 100);
    onUpdateItem(item.id, { quantity: next });
  };

  const voiceAndStatusPanels = (
    <>
      {(voice.isListening || voiceBusy) && (
        <div
          className={`${isBottomInput ? 'mb-2' : 'mt-2'} rounded-2xl border border-rose-200 bg-rose-50/95 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/80`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-bold text-rose-700 dark:text-rose-300">
                {voiceBusy
                  ? 'Wird hinzugefügt...'
                  : '🎙️ Sprich jetzt (z. B. „3 Kartoffeln, 5 Bananen, 500g Mehl“)'}
              </div>
              <div className="mt-0.5 truncate text-slate-700 dark:text-slate-200">
                {voice.interimTranscript || 'Ich höre zu...'}
              </div>
            </div>
            {voice.isListening && (
              <button
                type="button"
                onClick={voice.stop}
                className="shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95"
              >
                Fertig & Hinzufügen
              </button>
            )}
          </div>

          {liveVoicePreview.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {liveVoicePreview.map((p, idx) => (
                <span
                  key={`${p.name}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-800 shadow-2xs dark:bg-slate-800 dark:text-slate-100"
                >
                  <ItemVisual icon={p.icon} iconId={p.iconId} name={p.name} sizePx={16} />
                  <QuantityBadge quantity={p.quantity} unit={p.unit} size="xs" />
                  <span>{p.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {voiceFeedback && !voice.isListening && (
        <div
          className={`${isBottomInput ? 'mb-1.5' : 'mt-1.5'} rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200`}
        >
          ✓ {voiceFeedback}
        </div>
      )}

      {voice.error && (
        <div
          className={`${isBottomInput ? 'mb-1.5' : 'mt-1.5'} flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200`}
        >
          <span>{voice.error}</span>
          <button type="button" onClick={voice.clearError} className="ml-2 font-bold underline">
            OK
          </button>
        </div>
      )}
    </>
  );

  const inputBarBlock = (
    <div
      data-input-bar-position={inputBarPosition}
      className={
        isBottomInput
          ? 'fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/95 backdrop-blur-md safe-bottom dark:border-slate-800 dark:bg-slate-900/95'
          : 'relative z-20 mb-3'
      }
    >
      <div className={isBottomInput ? 'relative mx-auto max-w-2xl px-3 pt-2 pb-2.5' : 'relative'}>
        {isBottomInput && voiceAndStatusPanels}

        {/* Autocomplete-Vorschläge */}
        {suggestions.length > 0 && (
          <div
            className={`absolute inset-x-0 z-30 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 ${
              isBottomInput ? 'bottom-full mb-1.5 mx-3' : 'top-full mt-1'
            }`}
          >
            {suggestions.map((sug) => {
              const cat = categories.find((c) => c.id === sug.categoryId);
              return (
                <button
                  key={sug.name}
                  type="button"
                  onClick={() => {
                    onAddItem({
                      name: sug.name,
                      quantity: 1,
                      unit: sug.defaultUnit,
                      categoryId: sug.categoryId,
                      icon: sug.icon,
                      iconId: sug.iconId,
                    });
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-b-0 hover:bg-indigo-50/70 dark:border-slate-800 dark:hover:bg-indigo-950/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ItemVisual icon={sug.icon} iconId={sug.iconId} name={sug.name} sizePx={22} className="text-xl" />
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sug.name}
                    </span>
                    {sug.isRecent && (
                      <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        Oft
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {cat?.name ?? 'Sonstiges'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <form
          onSubmit={handleSubmitInput}
          className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900"
        >
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Artikel oder z. B. 2 kg Kartoffeln..."
            className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none dark:text-slate-100"
          />

          {query.trim() && (
            <button
              type="submit"
              aria-label="Hinzufügen"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs transition active:scale-95"
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          )}

          {/* Barcode-Scan */}
          {onOpenBarcodeScanner && (
            <button
              type="button"
              onClick={onOpenBarcodeScanner}
              aria-label="Barcode scannen"
              title="Leere Packung per Barcode scannen"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
            >
              <ScanBarcode className="h-4.5 w-4.5" />
            </button>
          )}

          {/* Spracheingabe */}
          <button
            type="button"
            onClick={() => (voice.isListening ? voice.stop() : voice.start())}
            aria-label={voice.isListening ? 'Spracheingabe stoppen' : 'Spracheingabe starten'}
            title={
              voice.isSupported
                ? 'Artikel einsprechen (z. B. "2 Kilo Kartoffeln und 6 Äpfel")'
                : 'Spracherkennung in diesem Browser nicht verfügbar'
            }
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
              voice.isListening
                ? 'animate-pulse bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {voice.isListening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
          </button>

          {/* Liste einfügen (Rezept-Import mit automatischer Gewürz-/Basis-Filterung) */}
          <button
            type="button"
            onClick={onOpenGeminiModal}
            aria-label="Liste einfügen"
            title="Liste oder Rezept einfügen (filtert Gewürze & Basis-Zutaten)"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition hover:bg-indigo-100 active:scale-95 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            <ClipboardPaste className="h-4.5 w-4.5" />
          </button>
        </form>

        {!isBottomInput && voiceAndStatusPanels}
      </div>
    </div>
  );

  return (
    <div
      className={`mx-auto max-w-2xl px-3 pt-2.5 lg:max-w-4xl lg:px-5 ${isBottomInput ? 'pb-28' : 'pb-24'}`}
    >
      {!isBottomInput && inputBarBlock}

      {/* Nach Kategorien gruppierte Einkaufsliste */}
      <div className="space-y-2.5">
        {visibleCategories.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Noch keine offenen Artikel in dieser Liste.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tippe einen Artikel ein, nutze das Mikrofon oder füge eine Liste ein.
            </p>
          </div>
        ) : (
          visibleCategories.map((cat) => (
            <CategoryCard
              key={cat.id}
              category={cat}
              items={itemsByCategory.get(cat.id) ?? []}
              listName={listName}
              productMemories={productMemories}
              priceHistory={priceHistory}
              onStepQty={handleStepQty}
              onEditItem={onEditItem}
              onDeleteItem={onDeleteItem}
              onOpenCategoryManager={onOpenCategoryManager}
            />
          ))
        )}
      </div>

      {/* Einheitliche intelligente Historie unterhalb der Einkaufsliste */}
      {smartHistory.length > 0 && (
        <section aria-label="Bereits gekauft" className="mt-6">
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5">
              <History className="h-3.5 w-3.5 text-slate-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Bereits gekauft
              </h2>
              <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {smartHistory.length}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            {visibleHistory.map((entry) => (
              <div
                key={entry.name}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition ${
                  entry.isDue
                    ? 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                    : 'border-slate-200/70 bg-white/75 dark:border-slate-800/80 dark:bg-slate-900/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onAddItem({
                      name: entry.name,
                      quantity: entry.quantity,
                      unit: entry.unit,
                      categoryId: entry.categoryId,
                      icon: entry.icon,
                    })
                  }
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition active:scale-[0.99]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <Plus className="h-4 w-4" />
                  </span>
                  <ItemVisual icon={entry.icon} name={entry.name} sizePx={22} className="text-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                        {entry.name}
                      </span>
                      {(entry.quantity > 1 || (entry.unit && entry.unit !== '×')) && (
                        <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {formatQuantityLabel(entry.quantity, entry.unit)}
                        </span>
                      )}
                    </div>
                  </div>
                  {entry.hintLabel && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        entry.isDue
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-amber-100/80 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {entry.hintLabel}
                    </span>
                  )}
                </button>

                {entry.isDue && onSnoozeRestock && (
                  <button
                    type="button"
                    onClick={() => onSnoozeRestock(entry.name)}
                    aria-label={`${entry.name} später vorschlagen`}
                    title="Hab ich noch — später wieder vorschlagen"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {smartHistory.length > HISTORY_INITIAL_VISIBLE && (
            <button
              type="button"
              onClick={() => setShowAllHistory((v) => !v)}
              className="mt-2 w-full rounded-xl border border-slate-200/80 bg-white/70 py-2 text-xs font-semibold text-slate-500 transition hover:bg-white hover:text-slate-800 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400"
            >
              {showAllHistory
                ? 'Weniger anzeigen'
                : `Weitere ${smartHistory.length - HISTORY_INITIAL_VISIBLE} Artikel anzeigen`}
            </button>
          )}
        </section>
      )}

      {isBottomInput && inputBarBlock}
    </div>
  );
}
