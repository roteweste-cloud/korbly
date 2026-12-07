import { Undo2, X } from 'lucide-react';
import { useEffect } from 'react';
import { APP_CONFIG } from '../config/app';
import type { UndoEntry } from '../types/shopping';

interface UndoToastProps {
  entry: UndoEntry | null;
  lifted?: boolean;
  onUndo: () => void;
  onDismiss: () => void;
}

export function UndoToast({ entry, lifted = false, onUndo, onDismiss }: UndoToastProps) {
  useEffect(() => {
    if (!entry) return;
    const timer = window.setTimeout(onDismiss, APP_CONFIG.undoDurationMs);
    return () => window.clearTimeout(timer);
  }, [entry, onDismiss]);

  if (!entry) return null;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 safe-bottom ${
        lifted ? 'bottom-20' : 'bottom-4'
      }`}
    >
      <div className="animate-pop-in pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl bg-slate-900/95 px-3.5 py-2.5 text-white shadow-xl backdrop-blur-md dark:bg-slate-800">
        <span className="truncate text-sm font-medium">{entry.label}</span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white transition active:scale-95"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Rückgängig
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hinweis schließen"
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
