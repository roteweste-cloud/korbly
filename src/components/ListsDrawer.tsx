import { ArrowUpDown, Check, Copy, Plus, Receipt, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { ShoppingList } from '../types/shopping';

interface ListsDrawerProps {
  lists: ShoppingList[];
  activeListId: string;
  onSelectList: (listId: string) => void;
  onCreateList: (name: string, icon: string, copyFromListId?: string) => void;
  onRenameList: (listId: string, name: string) => void;
  onDeleteList: (listId: string) => void;
  onCopyOrder: (fromListId: string, toListId: string) => void;
  onOpenReceiptScanner?: () => void;
  onOpenCategoryManager?: () => void;
  onClose: () => void;
}

const LIST_ICONS = ['🛒', '🥦', '🧴', '🥖', '🛠️', '🎉', '🐾', '🏡'];

export function ListsDrawer({
  lists,
  activeListId,
  onSelectList,
  onCreateList,
  onRenameList,
  onDeleteList,
  onCopyOrder,
  onOpenReceiptScanner,
  onOpenCategoryManager,
  onClose,
}: ListsDrawerProps) {
  const activeLists = lists.filter((l) => !l.deletedAt);
  const activeList = activeLists.find((l) => l.id === activeListId) ?? activeLists[0];
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('🛒');
  const [copyFromId, setCopyFromId] = useState(activeListId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateList(newName.trim(), newIcon, copyFromId || undefined);
    setNewName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Meine Einkaufslisten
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

        <div className="space-y-2">
          {activeLists.map((list) => {
            const openCount = list.items.filter((i) => !i.deletedAt && !i.checked).length;
            const isActive = list.id === activeListId;
            return (
              <div
                key={list.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 transition ${
                  isActive
                    ? 'border-emerald-500 bg-emerald-50/70 dark:border-emerald-600 dark:bg-emerald-950/30'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {editingId === list.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onRenameList(list.id, editValue);
                      setEditingId(null);
                    }}
                    className="flex flex-1 items-center gap-2"
                  >
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 px-2 py-1 text-sm dark:border-slate-700 dark:bg-slate-800"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-emerald-600 p-1.5 text-white"
                      aria-label="Speichern"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectList(list.id);
                      onClose();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="text-xl">{list.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {list.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {openCount} offen
                      </div>
                    </div>
                  </button>
                )}

                <div className="flex shrink-0 items-center gap-1">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onCopyOrder(list.id, activeListId)}
                      title="Laufweg von dieser Liste in aktuelle übernehmen"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(list.id);
                      setEditValue(list.name);
                    }}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Name
                  </button>
                  {activeLists.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteList(list.id)}
                      aria-label={`${list.name} löschen`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Werkzeuge für die aktuelle Liste */}
        {(onOpenReceiptScanner || onOpenCategoryManager) && (
          <div className="mt-4 space-y-1.5">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Werkzeuge{activeList ? ` · ${activeList.name}` : ''}
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {onOpenReceiptScanner && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReceiptScanner();
                  }}
                  className="flex items-center gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/60 p-2.5 text-left transition hover:bg-amber-50 active:scale-[0.99] dark:border-amber-900/60 dark:bg-amber-950/25"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                    <Receipt className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Bon & Preise
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      Kassenbon & Verlauf
                    </div>
                  </div>
                </button>
              )}

              {onOpenCategoryManager && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCategoryManager();
                  }}
                  className="flex items-center gap-2.5 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-2.5 text-left transition hover:bg-indigo-50 active:scale-[0.99] dark:border-indigo-900/60 dark:bg-indigo-950/25"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                    <ArrowUpDown className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Kategorien & Laufweg
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      Sortieren & anlegen
                    </div>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Neue Liste anlegen */}
        <form
          onSubmit={handleCreate}
          className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
        >
          <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            Neue Liste anlegen (z. B. Drogerie, Aldi, Baumarkt)
          </div>
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
            {LIST_ICONS.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => setNewIcon(ic)}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base ${
                  newIcon === ic
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-800'
                }`}
              >
                {ic}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name der Liste..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
              required
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Erstellen
            </button>
          </div>
          {activeLists.length > 0 && (
            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
              <span>Laufweg übernehmen:</span>
              <select
                value={copyFromId}
                onChange={(e) => setCopyFromId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="">Standard-Reihenfolge</option>
                {activeLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    wie „{l.name}“
                  </option>
                ))}
              </select>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
