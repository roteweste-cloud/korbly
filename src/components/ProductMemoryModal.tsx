import { Pencil, ScanBarcode, Tag, X } from 'lucide-react';
import type { ProductMemory, ShoppingItem } from '../types/shopping';
import { formatQuantityLabel } from '../utils/voiceParser';

interface ProductMemoryModalProps {
  item: ShoppingItem;
  memory: ProductMemory;
  onEditItem?: (item: ShoppingItem) => void;
  onClose: () => void;
}

export function ProductMemoryModal({
  item,
  memory,
  onEditItem,
  onClose,
}: ProductMemoryModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-sm overflow-hidden rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-2xl leading-none">{item.icon}</span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
                {item.name}
              </h2>
              <span className="inline-block rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {formatQuantityLabel(item.quantity, item.unit)}
              </span>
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

        {memory.photoDataUrl && (
          <div className="mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
            <img
              src={memory.photoDataUrl}
              alt={`Merk-Foto von ${item.name}`}
              className="max-h-72 w-full object-contain"
            />
          </div>
        )}

        <div className="space-y-1.5 text-xs">
          {(memory.preferredBrand || item.note) && (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <Tag className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="font-semibold">
                {memory.preferredBrand || item.note}
              </span>
            </div>
          )}
          {memory.ean && (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <ScanBarcode className="h-3.5 w-3.5 shrink-0" />
              <span>EAN {memory.ean}</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          {onEditItem && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditItem(item);
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              <Pencil className="h-3.5 w-3.5" />
              Bearbeiten
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white dark:bg-emerald-600"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}
