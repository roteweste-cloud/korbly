import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  List,
  PenLine,
  Receipt,
  RotateCcw,
  Route,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  Category,
  ProductMemory,
  ProductPriceMemory,
  RouteSuggestion,
  ShopLayout,
  ShoppingItem,
} from '../types/shopping';
import { estimateCartBudget, estimateItemPrice, formatEur } from '../utils/priceMemory';
import { getCanonicalProductKey } from '../utils/quantityMerge';
import { ItemTile } from './ItemTile';
import { QuantityBadge } from './QuantityBadge';

interface ShopModeViewProps {
  categories: Category[];
  items: ShoppingItem[];
  layout: ShopLayout;
  wakeLockActive: boolean;
  listName: string;
  routeSuggestion?: RouteSuggestion | null;
  productMemories?: Record<string, ProductMemory>;
  priceHistory?: Record<string, ProductPriceMemory>;
  onChangeLayout: (layout: ShopLayout) => void;
  onCheckItem: (itemId: string) => void;
  onClearChecked: () => void;
  onUncheckAll: () => void;
  onSwitchToEdit: () => void;
  onApplyRouteSuggestion?: (suggestion: RouteSuggestion) => void;
  onDismissRouteSuggestion?: (signature: string) => void;
  onOpenReceiptScanner?: () => void;
  onInspectMemory?: (item: ShoppingItem, memory: ProductMemory) => void;
}

export function ShopModeView({
  categories,
  items,
  layout,
  wakeLockActive,
  listName,
  routeSuggestion,
  productMemories = {},
  priceHistory = {},
  onChangeLayout,
  onCheckItem,
  onClearChecked,
  onUncheckAll,
  onSwitchToEdit,
  onApplyRouteSuggestion,
  onDismissRouteSuggestion,
  onOpenReceiptScanner,
  onInspectMemory,
}: ShopModeViewProps) {
  const [cartExpanded, setCartExpanded] = useState(false);

  const activeItems = useMemo(() => items.filter((i) => !i.deletedAt), [items]);
  const openItems = useMemo(() => activeItems.filter((i) => !i.checked), [activeItems]);
  const checkedItems = useMemo(
    () =>
      activeItems
        .filter((i) => i.checked)
        .sort((a, b) => (b.checkedAt ?? 0) - (a.checkedAt ?? 0)),
    [activeItems],
  );

  const orderedCategories = useMemo(
    () => categories.filter((c) => !c.deletedAt).sort((a, b) => a.order - b.order),
    [categories],
  );

  const groupedOpen = useMemo(() => {
    const groups: Array<{ category: Category; items: ShoppingItem[] }> = [];
    const byCat = new Map<string, ShoppingItem[]>();
    for (const item of openItems) {
      const arr = byCat.get(item.categoryId) ?? [];
      arr.push(item);
      byCat.set(item.categoryId, arr);
    }
    for (const cat of orderedCategories) {
      const catItems = byCat.get(cat.id);
      if (catItems && catItems.length > 0) {
        groups.push({
          category: cat,
          items: catItems.sort((a, b) => a.order - b.order),
        });
      }
    }
    return groups;
  }, [openItems, orderedCategories]);

  const totalCount = activeItems.length;
  const progressPct = totalCount > 0 ? Math.round((checkedItems.length / totalCount) * 100) : 0;

  const budget = useMemo(
    () => estimateCartBudget(activeItems, priceHistory, listName),
    [activeItems, priceHistory, listName],
  );

  const gridClass =
    layout === 'grid-3'
      ? 'grid grid-cols-3 gap-2 md:grid-cols-4 xl:grid-cols-5'
      : layout === 'grid-2'
        ? 'grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-4'
        : 'grid grid-cols-1 gap-1.5 lg:grid-cols-2';

  return (
    <div className="mx-auto max-w-2xl px-2.5 pb-24 pt-2 lg:max-w-5xl lg:px-5">
      {/* Ultra-schlanke Status- & Layout-Leiste (~34 px) */}
      <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-white/80 px-2.5 py-1.5 shadow-xs ring-1 ring-slate-200/70 dark:bg-slate-900/80 dark:ring-slate-800">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
            {openItems.length} offen
          </span>
          {totalCount > 0 && (
            <div className="h-1.5 flex-1 max-w-[90px] overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
          {budget.knownCount > 0 && onOpenReceiptScanner && (
            <button
              type="button"
              onClick={onOpenReceiptScanner}
              title={`Geschätzter Einkauf (${budget.knownCount}/${budget.totalCount} Artikel bekannt) · Im Wagen: ${formatEur(budget.checkedEstimateEur)}`}
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
            >
              ~{formatEur(budget.totalEstimateEur)}
            </button>
          )}
          {wakeLockActive && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              title="Display bleibt beim Einkaufen an"
            >
              <Sun className="h-3 w-3" />
              An
            </span>
          )}
        </div>

        {/* Layout-Umschalter */}
        <div
          className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
          role="group"
          aria-label="Ansicht im Einkaufsmodus"
        >
          <button
            type="button"
            onClick={() => onChangeLayout('grid-3')}
            aria-label="3-Spalten-Kacheln"
            title="3-Spalten-Kacheln"
            className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
              layout === 'grid-3'
                ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-700 dark:text-emerald-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            3×3
          </button>
          <button
            type="button"
            onClick={() => onChangeLayout('grid-2')}
            aria-label="2-Spalten-Kacheln"
            title="2-Spalten-Kacheln"
            className={`flex items-center gap-0.5 rounded-md px-2 py-1 text-[11px] font-bold transition ${
              layout === 'grid-2'
                ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-700 dark:text-emerald-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutGrid className="h-3 w-3" />
            2×2
          </button>
          <button
            type="button"
            onClick={() => onChangeLayout('compact-list')}
            aria-label="Kompakt-Liste"
            title="Kompakt-Liste"
            className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
              layout === 'compact-list'
                ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-700 dark:text-emerald-300'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Feature #1: Selbstlernender Laufweg-Vorschlag */}
      {routeSuggestion && onApplyRouteSuggestion && (
        <div className="mb-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-3 dark:border-indigo-900/70 dark:bg-indigo-950/35">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-200">
              <Route className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                Laufweg für „{listName}“ gelernt ({routeSuggestion.tripCount} Einkäufe)
              </span>
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-indigo-800 dark:text-indigo-300">
            {routeSuggestion.previewCategories.map((c, idx) => (
              <span key={c.id} className="inline-flex items-center gap-0.5">
                {idx > 0 && <span className="text-indigo-400">→</span>}
                <span>{c.icon}</span>
                <span>{c.name}</span>
              </span>
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onApplyRouteSuggestion(routeSuggestion)}
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition active:scale-95"
            >
              Laufweg übernehmen
            </button>
            {onDismissRouteSuggestion && (
              <button
                type="button"
                onClick={() => onDismissRouteSuggestion(routeSuggestion.signature)}
                className="rounded-xl bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                Ignorieren
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hauptbereich: Entweder erledigt-Zustand oder offene Kategorien */}
      {openItems.length === 0 ? (
        <div className="my-8 flex flex-col items-center rounded-3xl border border-dashed border-emerald-300 bg-emerald-50/60 px-6 py-10 text-center dark:border-emerald-800/70 dark:bg-emerald-950/20">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            {checkedItems.length > 0 ? (
              <CheckCircle2 className="h-8 w-8" />
            ) : (
              <Sparkles className="h-7 w-7" />
            )}
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {checkedItems.length > 0 ? 'Alles eingekauft!' : 'Diese Liste ist leer'}
          </h2>
          <p className="mt-1 max-w-xs text-sm text-slate-600 dark:text-slate-400">
            {checkedItems.length > 0
              ? `Alle ${checkedItems.length} Artikel liegen im Einkaufswagen.`
              : 'Wechsle in den Modus „Eintragen“, um Artikel oder Rezepte hinzuzufügen.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {checkedItems.length > 0 && onOpenReceiptScanner && (
              <button
                type="button"
                onClick={onOpenReceiptScanner}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition active:scale-95"
              >
                <Receipt className="h-4 w-4" />
                Kassenbon scannen
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchToEdit}
              className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition active:scale-95"
            >
              <PenLine className="h-4 w-4" />
              Artikel eintragen
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedOpen.map(({ category, items: catItems }) => (
            <section key={category.id} aria-label={category.name}>
              {/* Kompakte Kategorie-Überschrift */}
              <div className="mb-1.5 flex items-center gap-1.5 px-1">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: category.color }}
                />
                <span className="text-xs leading-none">{category.icon}</span>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {category.name}
                </h2>
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  ({catItems.length})
                </span>
              </div>

              <div className={gridClass}>
                {catItems.map((item) => {
                  const key = getCanonicalProductKey(item.name);
                  const mem = key ? productMemories[key] : undefined;
                  const est = estimateItemPrice(item, priceHistory, listName);
                  return (
                    <ItemTile
                      key={item.id}
                      item={item}
                      categoryColor={category.color}
                      layout={layout}
                      memory={mem}
                      priceHintEur={est?.estimatedEur}
                      onCheck={onCheckItem}
                      onInspectMemory={onInspectMemory}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Einklappbares Fach "Im Wagen" */}
      {checkedItems.length > 0 && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white/70 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between px-3 py-2">
            <button
              type="button"
              onClick={() => setCartExpanded((v) => !v)}
              className="flex flex-1 items-center gap-2 text-left text-xs font-bold text-slate-600 dark:text-slate-300"
            >
              <span>Im Einkaufswagen ({checkedItems.length})</span>
              {cartExpanded ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            <div className="flex items-center gap-1">
              {onOpenReceiptScanner && (
                <button
                  type="button"
                  onClick={onOpenReceiptScanner}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/40"
                  title="Kassenbon scannen"
                >
                  <Receipt className="h-3 w-3" />
                  Bon
                </button>
              )}
              <button
                type="button"
                onClick={onUncheckAll}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                title="Alle zurück auf die Liste"
              >
                <RotateCcw className="h-3 w-3" />
                Zurück
              </button>
              <button
                type="button"
                onClick={onClearChecked}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                title="Abgehakte Artikel löschen"
              >
                <Trash2 className="h-3 w-3" />
                Leeren
              </button>
            </div>
          </div>

          {cartExpanded && (
            <div className="grid grid-cols-2 gap-1.5 border-t border-slate-100 p-2.5 sm:grid-cols-3 dark:border-slate-800">
              {checkedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onCheckItem(item.id)}
                  className="flex items-center gap-1.5 rounded-xl bg-slate-100/80 px-2.5 py-1.5 text-left opacity-70 transition hover:opacity-100 active:scale-95 dark:bg-slate-800/80"
                  title="Antippen zum Zurückholen"
                >
                  <span className="text-base leading-none">{item.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-slate-600 line-through dark:text-slate-300">
                    {item.name}
                  </span>
                  <QuantityBadge
                    quantity={item.quantity}
                    unit={item.unit}
                    size="xs"
                    variant="checked"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
