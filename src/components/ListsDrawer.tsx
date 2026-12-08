import { X } from 'lucide-react';
import type { ShoppingList } from '../types/shopping';
import { ListsPanel } from './ListsPanel';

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
          onAfterAction={onClose}
        />
      </div>
    </div>
  );
}
