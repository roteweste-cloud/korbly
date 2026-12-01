import type { ShopLayout, ShoppingItem } from '../types/shopping';
import { formatQuantityLabel } from '../utils/voiceParser';
import { QuantityBadge } from './QuantityBadge';

interface ItemTileProps {
  item: ShoppingItem;
  categoryColor: string;
  layout: ShopLayout;
  onCheck: (itemId: string) => void;
}

export function ItemTile({ item, categoryColor, layout, onCheck }: ItemTileProps) {
  const qtyLabel = formatQuantityLabel(item.quantity, item.unit);

  const handleTap = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(14);
    }
    onCheck(item.id);
  };

  if (layout === 'compact-list') {
    return (
      <button
        type="button"
        onClick={handleTap}
        aria-label={`${item.name} (${qtyLabel}) abhaken`}
        className="group flex w-full items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-2.5 py-2 text-left shadow-xs transition active:scale-[0.98] active:bg-emerald-50 dark:border-slate-800 dark:bg-slate-900 dark:active:bg-emerald-950/40"
      >
        <span
          className="h-7 w-1 shrink-0 rounded-full"
          style={{ backgroundColor: categoryColor }}
        />
        <span className="text-2xl leading-none select-none" aria-hidden="true">
          {item.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
            {item.name}
          </div>
          {item.note && (
            <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {item.note}
            </div>
          )}
        </div>
        <QuantityBadge quantity={item.quantity} unit={item.unit} size="md" className="rounded-lg" />
      </button>
    );
  }

  const isTwoCol = layout === 'grid-2';

  return (
    <button
      type="button"
      onClick={handleTap}
      aria-label={`${item.name} (${qtyLabel}) abhaken`}
      className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-center shadow-xs transition duration-150 hover:border-emerald-300 active:scale-95 active:bg-emerald-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700 dark:active:bg-emerald-950/40 ${
        isTwoCol ? 'min-h-[112px] p-2.5 pt-3.5' : 'min-h-[96px] p-2 pt-3'
      }`}
    >
      {/* Kategorie-Farbakzent oben */}
      <span
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: categoryColor }}
      />

      {/* Kontrastreiches, immer farbiges Mengen-Badge oben rechts (auch bei 1×) */}
      <QuantityBadge
        quantity={item.quantity}
        unit={item.unit}
        size={isTwoCol ? 'md' : 'sm'}
        className="absolute top-1.5 right-1.5"
      />

      {/* Großes visuelles Artikel-Symbol */}
      <span
        className={`mt-1 select-none leading-none ${
          isTwoCol ? 'text-[44px]' : 'text-[36px]'
        }`}
        aria-hidden="true"
      >
        {item.icon}
      </span>

      {/* Kurzer Artikelname + optionale Notiz */}
      <div className="mt-1 w-full">
        <div
          className={`line-clamp-2 font-semibold leading-tight text-slate-900 dark:text-slate-100 ${
            isTwoCol ? 'text-[13px]' : 'text-[12px]'
          }`}
        >
          {item.name}
        </div>
        {item.note && (
          <div className="mt-0.5 truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {item.note}
          </div>
        )}
      </div>
    </button>
  );
}
