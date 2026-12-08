import { RefreshCw, Settings } from 'lucide-react';
import type { SyncStatus } from '../hooks/useAutoSync';
import type { ShoppingList } from '../types/shopping';
import { ListsPanel } from './ListsPanel';

interface ListsSidebarProps {
  lists: ShoppingList[];
  activeListId: string;
  syncStatus: SyncStatus;
  roomCode?: string;
  onSelectList: (listId: string) => void;
  onCreateList: (name: string, icon: string, copyFromListId?: string) => void;
  onRenameList: (listId: string, name: string) => void;
  onDeleteList: (listId: string) => void;
  onCopyOrder: (fromListId: string, toListId: string) => void;
  onOpenReceiptScanner?: () => void;
  onOpenCategoryManager?: () => void;
  onOpenSyncSettings: () => void;
  onOpenSettings: () => void;
  onSyncNow: () => void;
}

export function ListsSidebar({
  lists,
  activeListId,
  syncStatus,
  roomCode,
  onSelectList,
  onCreateList,
  onRenameList,
  onDeleteList,
  onCopyOrder,
  onOpenReceiptScanner,
  onOpenCategoryManager,
  onOpenSyncSettings,
  onOpenSettings,
  onSyncNow,
}: ListsSidebarProps) {
  const syncBadgeColor =
    syncStatus === 'syncing'
      ? 'bg-amber-400 animate-pulse'
      : syncStatus === 'idle'
        ? 'bg-emerald-500'
        : syncStatus === 'error'
          ? 'bg-rose-500'
          : 'bg-slate-400';

  return (
    <aside
      aria-label="Einkaufslisten-Seitenleiste"
      className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200/80 lg:bg-white/95 dark:lg:border-slate-800 dark:lg:bg-slate-900/95"
    >
      <div className="flex h-13 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-600 text-sm text-white shadow-2xs">
            🛒
          </span>
          <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Korbly
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          title="Einstellungen (Strg+,)"
          aria-label="Einstellungen öffnen"
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {/* Sync-Schnellstatus */}
      <div className="border-b border-slate-200/70 px-3 py-2.5 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-2 text-xs dark:bg-slate-800/60">
          <button
            type="button"
            onClick={onOpenSyncSettings}
            className="flex min-w-0 flex-1 items-center gap-2 text-left font-semibold text-slate-700 hover:text-emerald-700 dark:text-slate-200 dark:hover:text-emerald-300"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${syncBadgeColor}`} />
            <span className="truncate">
              {syncStatus === 'off'
                ? 'Smartphone koppeln...'
                : roomCode
                  ? `Sync: ${roomCode}`
                  : 'Sync aktiv'}
            </span>
          </button>
          {syncStatus !== 'off' && (
            <button
              type="button"
              onClick={onSyncNow}
              title="Jetzt synchronisieren (Strg+R)"
              aria-label="Jetzt synchronisieren"
              className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-emerald-600 dark:hover:bg-slate-700 dark:hover:text-emerald-300"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Listen & Werkzeuge */}
      <div className="flex-1 overflow-y-auto p-3">
        <ListsPanel
          lists={lists}
          activeListId={activeListId}
          onSelectList={onSelectList}
          onCreateList={onCreateList}
          onRenameList={onRenameList}
          onDeleteList={onDeleteList}
          onCopyOrder={onCopyOrder}
          onOpenReceiptScanner={onOpenReceiptScanner}
          onOpenCategoryManager={onOpenCategoryManager}
          compact
        />
      </div>

      {/* Kompakte Tastenkürzel-Legende */}
      <div className="border-t border-slate-200/70 px-3 py-2 text-[10px] text-slate-400 dark:border-slate-800">
        <div className="flex flex-wrap gap-x-2.5 gap-y-1">
          <span>
            <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Strg+K
            </kbd>{' '}
            Eingabe
          </span>
          <span>
            <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Strg+1/2
            </kbd>{' '}
            Modus
          </span>
          <span>
            <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Strg+Z
            </kbd>{' '}
            Undo
          </span>
        </div>
      </div>
    </aside>
  );
}
