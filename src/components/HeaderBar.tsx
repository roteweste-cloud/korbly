import { ChevronDown, PenLine, Settings, ShoppingCart } from 'lucide-react';
import type { SyncStatus } from '../hooks/useAutoSync';
import type { AppMode } from '../types/shopping';

interface HeaderBarProps {
  listName: string;
  listIcon: string;
  openCount: number;
  mode: AppMode;
  syncStatus: SyncStatus;
  onChangeMode: (mode: AppMode) => void;
  onOpenLists: () => void;
  onOpenSettings: () => void;
}

export function HeaderBar({
  listName,
  listIcon,
  openCount,
  mode,
  syncStatus,
  onChangeMode,
  onOpenLists,
  onOpenSettings,
}: HeaderBarProps) {
  const syncDotClass =
    syncStatus === 'syncing'
      ? 'bg-amber-400 animate-pulse'
      : syncStatus === 'idle'
        ? 'bg-emerald-500'
        : syncStatus === 'error'
          ? 'bg-rose-500'
          : syncStatus === 'offline'
            ? 'bg-slate-400'
            : null;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md safe-top dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-13 max-w-2xl items-center justify-between gap-2 px-3 lg:max-w-5xl lg:px-5">
        {/* Listen-Auswahl */}
        <button
          type="button"
          onClick={onOpenLists}
          aria-label="Einkaufslisten verwalten"
          className="flex min-w-0 max-w-[42%] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left transition active:scale-95 dark:border-slate-700 dark:bg-slate-800"
        >
          <span className="text-base leading-none">{listIcon}</span>
          <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
            {listName}
          </span>
          {openCount > 0 && (
            <span className="rounded-full bg-slate-200/90 px-1.5 py-0.5 text-[11px] font-bold leading-none text-slate-700 dark:bg-slate-700 dark:text-slate-200">
              {openCount}
            </span>
          )}
          {syncDotClass && (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${syncDotClass}`}
              title={`Sync: ${syncStatus}`}
            />
          )}
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        {/* 2-Modi-Schalter */}
        <div
          role="tablist"
          aria-label="App-Modus"
          className="flex items-center rounded-full bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'edit'}
            onClick={() => onChangeMode('edit')}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
              mode === 'edit'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Eintragen</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'shop'}
            onClick={() => onChangeMode('shop')}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
              mode === 'shop'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Einkaufen</span>
          </button>
        </div>

        {/* Einstellungen */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Einstellungen öffnen"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <Settings className="h-4.5 w-4.5" />
        </button>
      </div>
    </header>
  );
}
