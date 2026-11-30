import { Check, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { ICON_PICKER_GROUPS } from '../data/itemIcons';
import type { Category, ShoppingItem } from '../types/shopping';
import { COMMON_UNITS } from '../utils/voiceParser';

interface ItemEditorSheetProps {
  item: ShoppingItem;
  categories: Category[];
  onSave: (patch: Partial<ShoppingItem>, rememberIconForName: boolean) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function ItemEditorSheet({
  item,
  categories,
  onSave,
  onDelete,
  onClose,
}: ItemEditorSheetProps) {
  const [name, setName] = useState(item.name);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [unit, setUnit] = useState(item.unit);
  const [note, setNote] = useState(item.note ?? '');
  const [categoryId, setCategoryId] = useState(item.categoryId);
  const [icon, setIcon] = useState(item.icon);
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [rememberIcon, setRememberIcon] = useState(true);

  const sortedCategories = [...categories]
    .filter((c) => !c.deletedAt)
    .sort((a, b) => a.order - b.order);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedQty = parseFloat(quantity.replace(',', '.'));
    onSave(
      {
        name: name.trim() || item.name,
        quantity: Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 1,
        unit: unit.trim() || '×',
        note: note.trim() || undefined,
        categoryId,
        icon,
        customIcon: icon !== item.icon || item.customIcon,
      },
      icon !== item.icon && rememberIcon,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Artikel bearbeiten
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Icon + Name */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowIconPicker((v) => !v)}
              className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-3xl transition active:scale-95 dark:border-slate-700 dark:bg-slate-800"
              title="Symbol ändern"
            >
              <span>{icon}</span>
              <span className="text-[9px] font-semibold text-indigo-600 dark:text-indigo-400">
                Symbol
              </span>
            </button>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                Artikelname
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                required
              />
            </div>
          </div>

          {/* Visueller Icon-Picker */}
          {showIconPicker && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Symbol auswählen
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberIcon}
                    onChange={(e) => setRememberIcon(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  Für „{name || item.name}“ merken
                </label>
              </div>
              <div className="max-h-48 space-y-2.5 overflow-y-auto pr-1">
                {ICON_PICKER_GROUPS.map((grp) => (
                  <div key={grp.title}>
                    <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {grp.title}
                    </div>
                    <div className="grid grid-cols-8 gap-1">
                      {grp.icons.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => {
                            setIcon(ic);
                            setShowIconPicker(false);
                          }}
                          className={`flex h-9 items-center justify-center rounded-lg text-xl transition hover:bg-white dark:hover:bg-slate-700 ${
                            icon === ic
                              ? 'bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-950'
                              : ''
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Menge & Einheit */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Menge</label>
              <input
                type="text"
                inputMode="decimal"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-500">Einheit</label>
              <div className="flex flex-wrap gap-1">
                {COMMON_UNITS.slice(0, 10).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
                      unit === u
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Notiz */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">
              Notiz (optional, z. B. Sorte oder Marke)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Elstar, Bio, festkochend..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {/* Kategorie */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">
              Kategorie (Abteilung)
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {sortedCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                    categoryId === cat.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span className="truncate">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Aktionen */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
              Löschen
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition active:scale-95"
            >
              <Check className="h-4 w-4" />
              Speichern
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
