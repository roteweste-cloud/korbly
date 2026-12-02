import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ClipboardPaste,
  GripVertical,
  Mic,
  MicOff,
  Minus,
  Pencil,
  Plus,
  Receipt,
  Route,
  ScanBarcode,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { CATEGORY_COLORS } from '../data/defaultCategories';
import { searchCatalog } from '../data/productCatalog';
import { useVoiceInput } from '../hooks/useVoiceInput';
import type {
  Category,
  GeminiConfig,
  ProductMemory,
  ProductPriceMemory,
  RecentItem,
  RestockSuggestion,
  RouteSuggestion,
  ShoppingItem,
} from '../types/shopping';
import {
  estimateCartBudget,
  estimateItemPrice,
  formatEur,
  type ItemPriceEstimate,
} from '../utils/priceMemory';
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
  customIcons: Record<string, string>;
  customCategories: Record<string, string>;
  geminiConfig: GeminiConfig;
  listName: string;
  restockSuggestions?: RestockSuggestion[];
  routeSuggestion?: RouteSuggestion | null;
  productMemories?: Record<string, ProductMemory>;
  priceHistory?: Record<string, ProductPriceMemory>;
  onAddItem: (input: {
    name: string;
    quantity?: number;
    unit?: string;
    categoryId?: string;
    icon?: string;
  }) => void;
  onAddParsedText: (text: string, useGeminiIfAvailable: boolean) => Promise<void>;
  onUpdateItem: (itemId: string, patch: Partial<ShoppingItem>) => void;
  onDeleteItem: (itemId: string) => void;
  onEditItem: (item: ShoppingItem) => void;
  onReorderCategories: (activeCatId: string, overCatId: string) => void;
  onMoveCategoryStep: (catId: string, dir: 'up' | 'down') => void;
  onMoveItem: (itemId: string, targetCategoryId: string, overItemId?: string) => void;
  onAddCategory: (name: string, icon: string, color: string) => void;
  onRenameCategory: (catId: string, name: string, icon?: string, color?: string) => void;
  onDeleteCategory: (catId: string) => void;
  onOpenGeminiModal: () => void;
  onAcceptRestock?: (suggestion: RestockSuggestion) => void;
  onSnoozeRestock?: (itemName: string) => void;
  onApplyRouteSuggestion?: (suggestion: RouteSuggestion) => void;
  onDismissRouteSuggestion?: (signature: string) => void;
  onOpenBarcodeScanner?: () => void;
  onOpenReceiptScanner?: () => void;
}

interface SortableItemRowProps {
  item: ShoppingItem;
  canDrag: boolean;
  memory?: ProductMemory;
  priceEstimate?: ItemPriceEstimate | null;
  onStepQty: (item: ShoppingItem, delta: number) => void;
  onEdit: (item: ShoppingItem) => void;
  onDelete: (itemId: string) => void;
}

function SortableItemRow({
  item,
  canDrag,
  memory,
  priceEstimate,
  onStepQty,
  onEdit,
  onDelete,
}: SortableItemRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `item:${item.id}`,
    disabled: !canDrag,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const stepAmount = item.unit === 'g' || item.unit === 'ml' ? 50 : 1;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs transition dark:border-slate-800 dark:bg-slate-900 ${
        isDragging ? 'z-20 opacity-40 ring-2 ring-indigo-500' : ''
      }`}
    >
      {/* Touch-optimierter Drag-Handle (nur im Bearbeitungsmodus sichtbar) */}
      {canDrag && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`${item.name} verschieben`}
          className="flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-400 touch-none hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      )}

      {/* Symbol + Name (Antippen öffnet Detail-Sheet) */}
      <button
        type="button"
        onClick={() => onEdit(item)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center text-2xl leading-none select-none">
          <ItemVisual
            icon={item.icon}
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

interface SortableCategoryBlockProps {
  category: Category;
  items: ShoppingItem[];
  sortCategoriesOnly: boolean;
  canDragCategory: boolean;
  canDragItems: boolean;
  isFirst: boolean;
  isLast: boolean;
  listName: string;
  productMemories: Record<string, ProductMemory>;
  priceHistory: Record<string, ProductPriceMemory>;
  onStepQty: (item: ShoppingItem, delta: number) => void;
  onEditItem: (item: ShoppingItem) => void;
  onDeleteItem: (itemId: string) => void;
  onMoveCategoryStep: (catId: string, dir: 'up' | 'down') => void;
  onRenameCategory: (catId: string, name: string) => void;
  onDeleteCategory: (catId: string) => void;
}

function SortableCategoryBlock({
  category,
  items,
  sortCategoriesOnly,
  canDragCategory,
  canDragItems,
  isFirst,
  isLast,
  listName,
  productMemories,
  priceHistory,
  onStepQty,
  onEditItem,
  onDeleteItem,
  onMoveCategoryStep,
  onRenameCategory,
  onDeleteCategory,
}: SortableCategoryBlockProps) {
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(category.name);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `cat:${category.id}`,
    disabled: !canDragCategory,
  });

  const style: CSSProperties & { '--cat-rgb'?: string } = {
    transform: CSS.Transform.toString(transform),
    transition,
    '--cat-rgb': hexToRgbTriplet(category.color),
  };

  return (
    <section
      ref={setNodeRef}
      style={style}
      data-category-id={category.id}
      className={`category-tinted-card rounded-2xl border p-2 transition-colors ${
        isDragging ? 'z-20 opacity-45 ring-2 ring-indigo-500' : ''
      }`}
    >
      {/* Kategorie-Kopf mit optionalem Drag-Handle im Bearbeitungsmodus */}
      <div className="flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {canDragCategory && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Kategorie ${category.name} verschieben`}
              className="flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-500 touch-none hover:bg-white/80 hover:text-slate-800 active:cursor-grabbing dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <GripVertical className="h-4 w-4" />
            </button>
          )}
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: category.color }}
          />
          <span className="text-sm leading-none">{category.icon}</span>
          {renaming ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draftName.trim()) {
                  onRenameCategory(category.id, draftName.trim());
                }
                setRenaming(false);
              }}
              className="flex flex-1 items-center gap-1"
            >
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-lg border border-indigo-400 bg-white px-2 py-0.5 text-xs font-bold dark:bg-slate-800"
                autoFocus
              />
              <button
                type="submit"
                aria-label="Kategorienamen speichern"
                className="rounded-lg bg-emerald-600 p-1 text-white"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </form>
          ) : (
            <>
              <h3 className="truncate text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {category.name}
              </h3>
              <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                {items.length}
              </span>
            </>
          )}
        </div>

        {sortCategoriesOnly && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setDraftName(category.name);
                setRenaming((v) => !v);
              }}
              aria-label={`${category.name} umbenennen`}
              className="rounded-lg bg-white p-1.5 text-slate-600 shadow-2xs dark:bg-slate-800 dark:text-slate-300"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {category.id !== 'other' && (
              <button
                type="button"
                onClick={() => onDeleteCategory(category.id)}
                aria-label={`${category.name} löschen`}
                className="rounded-lg bg-white p-1.5 text-rose-500 shadow-2xs dark:bg-slate-800 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={isFirst}
              onClick={() => onMoveCategoryStep(category.id, 'up')}
              aria-label={`${category.name} nach oben`}
              className="rounded-lg bg-white p-1.5 text-slate-600 shadow-2xs disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={() => onMoveCategoryStep(category.id, 'down')}
              aria-label={`${category.name} nach unten`}
              className="rounded-lg bg-white p-1.5 text-slate-600 shadow-2xs disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Items innerhalb der Kategorie */}
      {!sortCategoriesOnly && (
        <SortableContext
          items={items.map((it) => `item:${it.id}`)}
          strategy={verticalListSortingStrategy}
        >
          <div className="mt-1 space-y-1.5">
            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300/80 py-2 text-center text-[11px] text-slate-400 dark:border-slate-700">
                Artikel hierher ziehen
              </div>
            ) : (
              items.map((item) => {
                const key = getCanonicalProductKey(item.name);
                const mem = key ? productMemories[key] : undefined;
                const est = estimateItemPrice(item, priceHistory, listName);
                return (
                  <SortableItemRow
                    key={item.id}
                    item={item}
                    canDrag={canDragItems}
                    memory={mem}
                    priceEstimate={est}
                    onStepQty={onStepQty}
                    onEdit={onEditItem}
                    onDelete={onDeleteItem}
                  />
                );
              })
            )}
          </div>
        </SortableContext>
      )}
    </section>
  );
}

export function EditModeView({
  categories,
  items,
  recentItems,
  customIcons,
  customCategories,
  geminiConfig,
  listName,
  restockSuggestions = [],
  routeSuggestion,
  productMemories = {},
  priceHistory = {},
  onAddItem,
  onAddParsedText,
  onUpdateItem,
  onDeleteItem,
  onEditItem,
  onReorderCategories,
  onMoveCategoryStep,
  onMoveItem,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onOpenGeminiModal,
  onAcceptRestock,
  onSnoozeRestock,
  onApplyRouteSuggestion,
  onDismissRouteSuggestion,
  onOpenBarcodeScanner,
  onOpenReceiptScanner,
}: EditModeViewProps) {
  const [query, setQuery] = useState('');
  const [sortCategoriesOnly, setSortCategoriesOnly] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🏷️');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0]);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Saubere Trennung der Kollisionserkennung zwischen Kategorien & Artikeln
  const customCollisionDetection: CollisionDetection = (args) => {
    const activeId = String(args.active.id);
    if (activeId.startsWith('cat:')) {
      return closestCorners({
        ...args,
        droppableContainers: args.droppableContainers.filter((c) =>
          String(c.id).startsWith('cat:'),
        ),
      });
    }
    return closestCorners(args);
  };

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

  const visibleCategories = useMemo(() => {
    if (sortCategoriesOnly || activeDragId?.startsWith('item:')) {
      return orderedCategories;
    }
    return orderedCategories.filter((c) => (itemsByCategory.get(c.id)?.length ?? 0) > 0);
  }, [orderedCategories, itemsByCategory, sortCategoriesOnly, activeDragId]);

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

  const handleDragStart = (event: DragStartEvent) => {
    if (!reorderMode && !sortCategoriesOnly) return;
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over || (!reorderMode && !sortCategoriesOnly)) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    if (activeId.startsWith('cat:') && overId.startsWith('cat:')) {
      onReorderCategories(activeId.slice(4), overId.slice(4));
      return;
    }

    if (activeId.startsWith('item:')) {
      const movingItemId = activeId.slice(5);
      if (overId.startsWith('item:')) {
        const overItemId = overId.slice(5);
        const overItem = openItems.find((it) => it.id === overItemId);
        if (overItem) {
          onMoveItem(movingItemId, overItem.categoryId, overItem.id);
        }
      } else if (overId.startsWith('cat:')) {
        onMoveItem(movingItemId, overId.slice(4));
      }
    }
  };

  const draggedItem =
    activeDragId?.startsWith('item:')
      ? openItems.find((i) => i.id === activeDragId.slice(5))
      : null;
  const draggedCategory =
    activeDragId?.startsWith('cat:')
      ? orderedCategories.find((c) => c.id === activeDragId.slice(4))
      : null;

  const openNames = new Set(openItems.map((i) => i.name.toLowerCase()));
  const quickRecent = recentItems.filter((r) => !openNames.has(r.name.toLowerCase())).slice(0, 8);
  const budget = useMemo(
    () => estimateCartBudget(openItems, priceHistory, listName),
    [openItems, priceHistory, listName],
  );

  return (
    <div className="mx-auto max-w-2xl px-3 pb-24 pt-2.5">
      {/* Eingabeleiste: Text + Autocomplete + Barcode + Mikrofon + Gemini */}
      <div className="relative z-20 mb-2.5">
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

          {/* Barcode-Scan (Leermachen) */}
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

          {/* Gemini KI-Assistent */}
          <button
            type="button"
            onClick={onOpenGeminiModal}
            aria-label="Mit Gemini hinzufügen"
            title="Rezept oder Text mit Gemini hinzufügen"
            className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 px-2.5 text-xs font-bold text-white shadow-xs transition active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden xs:inline sm:inline">Gemini</span>
          </button>
        </form>

        {/* Live-Vorschau während Spracheingabe */}
        {(voice.isListening || voiceBusy) && (
          <div className="mt-2 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/50">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-bold text-rose-700 dark:text-rose-300">
                  {voiceBusy ? 'Wird hinzugefügt...' : '🎙️ Sprich jetzt (z. B. „3 Kartoffeln, 5 Bananen, 500g Mehl“)'}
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
                    <span>{p.icon}</span>
                    <QuantityBadge quantity={p.quantity} unit={p.unit} size="xs" />
                    <span>{p.name}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {voiceFeedback && !voice.isListening && (
          <div className="mt-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
            ✓ {voiceFeedback}
          </div>
        )}

        {voice.error && (
          <div className="mt-1.5 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            <span>{voice.error}</span>
            <button
              type="button"
              onClick={voice.clearError}
              className="ml-2 font-bold underline"
            >
              OK
            </button>
          </div>
        )}

        {/* Autocomplete-Vorschläge */}
        {suggestions.length > 0 && (
          <div className="absolute inset-x-0 top-full mt-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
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
                    });
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left transition last:border-b-0 hover:bg-indigo-50/70 dark:border-slate-800 dark:hover:bg-indigo-950/40"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ItemVisual icon={sug.icon} name={sug.name} sizePx={22} className="text-xl" />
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
      </div>

      {/* Feature #2: Smarte Nachkauf-Vorhersage ("Bald leer?") */}
      {restockSuggestions.length > 0 && onAcceptRestock && (
        <div className="mb-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              🧠 Bald leer? (Nachkauf-Vorschläge)
            </span>
            {restockSuggestions.length >= 2 && (
              <button
                type="button"
                onClick={() => restockSuggestions.forEach((s) => onAcceptRestock(s))}
                className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-2xs transition active:scale-95"
              >
                Alle ({restockSuggestions.length}) drauf
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {restockSuggestions.map((sug) => (
              <div
                key={sug.name}
                className="inline-flex shrink-0 items-center overflow-hidden rounded-full border border-emerald-200 bg-white shadow-2xs dark:border-emerald-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => onAcceptRestock(sug)}
                  className="flex items-center gap-1.5 py-1 pl-2.5 pr-1.5 text-left transition active:scale-95"
                >
                  <ItemVisual icon={sug.icon} name={sug.name} sizePx={16} className="text-sm" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    + {sug.name}
                  </span>
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                    {formatQuantityLabel(sug.quantity, sug.unit)}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    {sug.reasonLabel}
                  </span>
                </button>
                {onSnoozeRestock && (
                  <button
                    type="button"
                    onClick={() => onSnoozeRestock(sug.name)}
                    aria-label={`${sug.name} hab ich noch`}
                    title="Hab noch — später wieder vorschlagen"
                    className="flex h-full items-center border-l border-slate-100 px-1.5 text-slate-400 hover:bg-slate-50 hover:text-slate-700 dark:border-slate-800 dark:hover:bg-slate-800"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Zuletzt gekauft Schnell-Chips */}
      {quickRecent.length > 0 && (
        <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <span className="shrink-0 text-[11px] font-bold text-slate-400">Schnell:</span>
          {quickRecent.map((r) => (
            <button
              key={r.name}
              type="button"
              onClick={() =>
                onAddItem({
                  name: r.name,
                  quantity: r.typicalQuantity ?? 1,
                  unit: r.defaultUnit,
                  categoryId: r.categoryId,
                  icon: r.icon,
                })
              }
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ItemVisual icon={r.icon} name={r.name} sizePx={16} className="text-sm" />
              <span>+ {r.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Feature #1: Laufweg-Vorschlag im Bearbeiten-Modus */}
      {routeSuggestion && onApplyRouteSuggestion && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/75 px-3 py-2 text-xs dark:border-indigo-900/70 dark:bg-indigo-950/35">
          <div className="flex min-w-0 items-center gap-1.5 font-semibold text-indigo-900 dark:text-indigo-200">
            <Route className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span className="truncate">
              Laufweg gelernt ({routeSuggestion.tripCount} Einkäufe)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onApplyRouteSuggestion(routeSuggestion)}
              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              Übernehmen
            </button>
            {onDismissRouteSuggestion && (
              <button
                type="button"
                onClick={() => onDismissRouteSuggestion(routeSuggestion.signature)}
                className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Später
              </button>
            )}
          </div>
        </div>
      )}

      {/* Laufweg-/Kategorie-Werkzeugleiste */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSortCategoriesOnly((v) => !v);
              setReorderMode(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              sortCategoriesOnly
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
            }`}
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortCategoriesOnly ? 'Laufweg fertig' : 'Kategorien'}
          </button>

          <button
            type="button"
            onClick={() => {
              setReorderMode((v) => !v);
              setSortCategoriesOnly(false);
            }}
            aria-pressed={reorderMode}
            title="Kategorien und Artikel per Drag & Drop sortieren"
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              reorderMode
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'
            }`}
          >
            {reorderMode ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
            {reorderMode ? 'Fertig' : 'Bearbeiten'}
          </button>

          {budget.knownCount > 0 && (
            <span className="rounded-xl bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900">
              ca. {formatEur(budget.openEstimateEur)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onOpenReceiptScanner && (
            <button
              type="button"
              onClick={onOpenReceiptScanner}
              className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-slate-900 dark:text-amber-300 dark:ring-amber-900"
            >
              <Receipt className="h-3.5 w-3.5" />
              Bon & Preise
            </button>
          )}

          <button
            type="button"
            onClick={onOpenGeminiModal}
            className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-900"
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Liste einfügen
          </button>

          <button
            type="button"
            onClick={() => setShowNewCategory((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Kategorie
          </button>
        </div>
      </div>

      {/* Neue Kategorie Formular */}
      {showNewCategory && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newCatName.trim()) return;
            onAddCategory(newCatName.trim(), newCatIcon || '🏷️', newCatColor);
            setNewCatName('');
            setShowNewCategory(false);
          }}
          className="mb-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={newCatIcon}
              onChange={(e) => setNewCatIcon(e.target.value)}
              className="w-12 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-center text-lg dark:border-slate-700 dark:bg-slate-900"
              maxLength={4}
              aria-label="Kategorie-Symbol"
            />
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="z. B. Feinkost oder Baumarkt"
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              required
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              Anlegen
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CATEGORY_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setNewCatColor(col)}
                className={`h-5 w-5 rounded-full transition ${
                  newCatColor === col ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                }`}
                style={{ backgroundColor: col }}
              />
            ))}
          </div>
        </form>
      )}

      {/* Drag-and-Drop Bereich für Kategorien & Artikel */}
      <DndContext
        sensors={sensors}
        collisionDetection={customCollisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={visibleCategories.map((c) => `cat:${c.id}`)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-2.5">
            {visibleCategories.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Noch keine offenen Artikel in dieser Liste.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Tippe oben einen Artikel ein, nutze das Mikrofon 🎙️ oder ✨ Gemini!
                </p>
              </div>
            ) : (
              visibleCategories.map((cat, index) => (
                <SortableCategoryBlock
                  key={cat.id}
                  category={cat}
                  items={itemsByCategory.get(cat.id) ?? []}
                  sortCategoriesOnly={sortCategoriesOnly}
                  canDragCategory={reorderMode || sortCategoriesOnly}
                  canDragItems={reorderMode}
                  isFirst={index === 0}
                  isLast={index === visibleCategories.length - 1}
                  listName={listName}
                  productMemories={productMemories}
                  priceHistory={priceHistory}
                  onStepQty={handleStepQty}
                  onEditItem={onEditItem}
                  onDeleteItem={onDeleteItem}
                  onMoveCategoryStep={onMoveCategoryStep}
                  onRenameCategory={onRenameCategory}
                  onDeleteCategory={onDeleteCategory}
                />
              ))
            )}
          </div>
        </SortableContext>

        <DragOverlay>
          {draggedItem ? (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-400 bg-white px-3 py-2 shadow-xl dark:bg-slate-900">
              <ItemVisual
                icon={draggedItem.icon}
                name={draggedItem.name}
                customIcon={draggedItem.customIcon}
                sizePx={24}
                className="text-2xl"
              />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {draggedItem.name}
              </span>
              <QuantityBadge quantity={draggedItem.quantity} unit={draggedItem.unit} size="sm" />
            </div>
          ) : draggedCategory ? (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-400 bg-white px-3 py-2 shadow-xl dark:bg-slate-900">
              <span>{draggedCategory.icon}</span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                {draggedCategory.name}
              </span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
