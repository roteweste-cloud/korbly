import type { ProductMemory, ShopLayout, ShoppingItem } from '../types/shopping';
import { formatEur } from '../utils/priceMemory';
import { formatQuantityLabel } from '../utils/voiceParser';
import { ItemVisual } from './ItemVisual';
import { QuantityBadge } from './QuantityBadge';

interface ItemTileProps {
  item: ShoppingItem;
  categoryColor: string;
  layout: ShopLayout;
  memory?: ProductMemory;
  priceHintEur?: number;
  onCheck: (itemId: string) => void;
  onInspectMemory?: (item: ShoppingItem, memory: ProductMemory) => void;
}

export function ItemTile({
  item,
  categoryColor,
  layout,
  memory,
  priceHintEur,
  onCheck,
  onInspectMemory,
}: ItemTileProps) {
  const qtyLabel = formatQuantityLabel(item.quantity, item.unit);
  const hasPhoto = Boolean(memory?.photoDataUrl);

  const handleTap = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(14);
    }
    onCheck(item.id);
  };

  if (layout === 'compact-list') {
    return (
      <div className="relative flex w-full items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white pr-2.5 shadow-xs transition dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={handleTap}
          aria-label={`${item.name} (${qtyLabel}) abhaken`}
          className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition active:scale-[0.98] active:bg-emerald-50 dark:active:bg-emerald-950/40"
        >
          <span
            className="h-7 w-1 shrink-0 rounded-full"
            style={{ backgroundColor: categoryColor }}
          />
          <ItemVisual
            icon={item.icon}
            iconId={item.iconId}
            name={item.name}
            customIcon={item.customIcon}
            sizePx={26}
            className="text-2xl"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {item.name}
            </div>
            {(item.note || priceHintEur !== undefined) && (
              <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {item.note}
                {item.note && priceHintEur !== undefined ? ' · ' : ''}
                {priceHintEur !== undefined ? `~${formatEur(priceHintEur)}` : ''}
              </div>
            )}
          </div>
          <QuantityBadge quantity={item.quantity} unit={item.unit} size="md" className="rounded-lg" />
        </button>

        {hasPhoto && memory && (
          <button
            type="button"
            onClick={() => onInspectMemory?.(item, memory)}
            aria-label={`Merk-Foto von ${item.name} ansehen`}
            title="Merk-Foto ansehen"
            className="h-7 w-7 shrink-0 overflow-hidden rounded-lg border border-slate-200 shadow-2xs transition active:scale-90 dark:border-slate-700"
          >
            <img
              src={memory.photoDataUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          </button>
        )}
      </div>
    );
  }

  const isTwoCol = layout === 'grid-2';

  const mainButton = (
    <button
      type="button"
      onClick={handleTap}
      aria-label={`${item.name} (${qtyLabel}) abhaken`}
      className={`relative flex w-full flex-col items-center justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-center shadow-xs transition duration-150 hover:border-emerald-300 active:scale-95 active:bg-emerald-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700 dark:active:bg-emerald-950/40 ${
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
      <ItemVisual
        icon={item.icon}
        iconId={item.iconId}
        name={item.name}
        customIcon={item.customIcon}
        sizePx={isTwoCol ? 44 : 36}
        className={`mt-1 ${isTwoCol ? 'text-[44px]' : 'text-[36px]'}`}
      />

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
        {isTwoCol && priceHintEur !== undefined && (
          <div className="mt-0.5 truncate text-[10px] font-semibold text-slate-400 dark:text-slate-500">
            ~{formatEur(priceHintEur)}
          </div>
        )}
      </div>
    </button>
  );

  if (!hasPhoto || !memory) {
    return mainButton;
  }

  return (
    <div className="relative">
      {mainButton}
      <button
        type="button"
        onClick={() => onInspectMemory?.(item, memory)}
        aria-label={`Merk-Foto von ${item.name} ansehen`}
        title="Merk-Foto ansehen"
        className="absolute top-2 left-1.5 z-10 h-6 w-6 overflow-hidden rounded-lg border border-white bg-white shadow-sm ring-1 ring-slate-200 transition active:scale-90 dark:border-slate-800 dark:ring-slate-700"
      >
        <img
          src={memory.photoDataUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      </button>
    </div>
  );
}
