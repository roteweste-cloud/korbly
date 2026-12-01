import { useEffect, useMemo, useState } from 'react';
import { EditModeView } from './components/EditModeView';
import { GeminiImportModal } from './components/GeminiImportModal';
import { HeaderBar } from './components/HeaderBar';
import { ItemEditorSheet } from './components/ItemEditorSheet';
import { ListsDrawer } from './components/ListsDrawer';
import { SettingsModal } from './components/SettingsModal';
import { ShopModeView } from './components/ShopModeView';
import { UndoToast } from './components/UndoToast';
import { UpdateBanner } from './components/UpdateBanner';
import { useAppUpdater } from './hooks/useAppUpdater';
import { useAutoSync } from './hooks/useAutoSync';
import { useImportFromUrl } from './hooks/useImportFromUrl';
import { useWakeLock } from './hooks/useWakeLock';
import { parseWithGemini } from './services/gemini/geminiParser';
import { useShoppingStore } from './store/useShoppingStore';
import type { ShoppingItem } from './types/shopping';
import { parseGermanVoiceInput } from './utils/voiceParser';

export function App() {
  const lists = useShoppingStore((s) => s.lists);
  const activeListId = useShoppingStore((s) => s.activeListId);
  const mode = useShoppingStore((s) => s.mode);
  const shopLayout = useShoppingStore((s) => s.shopLayout);
  const theme = useShoppingStore((s) => s.theme);
  const wakeLockEnabled = useShoppingStore((s) => s.wakeLockEnabled);
  const autoUpdateEnabled = useShoppingStore((s) => s.autoUpdateEnabled);
  const customIcons = useShoppingStore((s) => s.customIcons);
  const customCategories = useShoppingStore((s) => s.customCategories);
  const customPantryStaples = useShoppingStore((s) => s.customPantryStaples);
  const geminiConfig = useShoppingStore((s) => s.geminiConfig);
  const syncConfig = useShoppingStore((s) => s.syncConfig);
  const undoEntry = useShoppingStore((s) => s.undoEntry);

  const setMode = useShoppingStore((s) => s.setMode);
  const setShopLayout = useShoppingStore((s) => s.setShopLayout);
  const setTheme = useShoppingStore((s) => s.setTheme);
  const setWakeLockEnabled = useShoppingStore((s) => s.setWakeLockEnabled);
  const setAutoUpdateEnabled = useShoppingStore((s) => s.setAutoUpdateEnabled);
  const setGeminiConfig = useShoppingStore((s) => s.setGeminiConfig);
  const setSyncConfig = useShoppingStore((s) => s.setSyncConfig);
  const setActiveList = useShoppingStore((s) => s.setActiveList);
  const createList = useShoppingStore((s) => s.createList);
  const renameList = useShoppingStore((s) => s.renameList);
  const deleteList = useShoppingStore((s) => s.deleteList);
  const copyCategoryOrder = useShoppingStore((s) => s.copyCategoryOrder);
  const addItem = useShoppingStore((s) => s.addItem);
  const addItemsBatch = useShoppingStore((s) => s.addItemsBatch);
  const updateItem = useShoppingStore((s) => s.updateItem);
  const toggleCheckItem = useShoppingStore((s) => s.toggleCheckItem);
  const deleteItem = useShoppingStore((s) => s.deleteItem);
  const clearCheckedItems = useShoppingStore((s) => s.clearCheckedItems);
  const uncheckAllItems = useShoppingStore((s) => s.uncheckAllItems);
  const undoLastAction = useShoppingStore((s) => s.undoLastAction);
  const clearUndo = useShoppingStore((s) => s.clearUndo);
  const reorderCategories = useShoppingStore((s) => s.reorderCategories);
  const moveCategoryStep = useShoppingStore((s) => s.moveCategoryStep);
  const moveItem = useShoppingStore((s) => s.moveItem);
  const addCustomCategory = useShoppingStore((s) => s.addCustomCategory);
  const renameCategory = useShoppingStore((s) => s.renameCategory);
  const deleteCategory = useShoppingStore((s) => s.deleteCategory);
  const setCustomIconOverride = useShoppingStore((s) => s.setCustomIconOverride);
  const addCustomPantryStaple = useShoppingStore((s) => s.addCustomPantryStaple);
  const removeCustomPantryStaple = useShoppingStore((s) => s.removeCustomPantryStaple);
  const exportBackupJson = useShoppingStore((s) => s.exportBackupJson);
  const importBackupJson = useShoppingStore((s) => s.importBackupJson);

  const [listsOpen, setListsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'gemini' | 'sync' | null>(null);
  const [geminiModalOpen, setGeminiModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);

  const activeList = useMemo(
    () =>
      lists.find((l) => l.id === activeListId && !l.deletedAt) ??
      lists.find((l) => !l.deletedAt) ??
      lists[0],
    [lists, activeListId],
  );

  // Dark/Light Theme anwenden
  useEffect(() => {
    const root = document.documentElement;
    const apply = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
    };
    if (theme === 'dark') {
      apply(true);
      return;
    }
    if (theme === 'light') {
      apply(false);
      return;
    }
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    apply(Boolean(mq?.matches));
    const listener = (e: MediaQueryListEvent) => apply(e.matches);
    mq?.addEventListener?.('change', listener);
    return () => mq?.removeEventListener?.('change', listener);
  }, [theme]);

  const wakeLockActive = useWakeLock(mode === 'shop' && wakeLockEnabled);
  const sync = useAutoSync();
  const updater = useAppUpdater(autoUpdateEnabled);
  const urlImport = useImportFromUrl(sync.joinRoom);

  useEffect(() => {
    if (urlImport.pendingImportItems && urlImport.pendingImportItems.length > 0) {
      setGeminiModalOpen(true);
    }
  }, [urlImport.pendingImportItems]);

  const openCount = useMemo(
    () => activeList.items.filter((i) => !i.deletedAt && !i.checked).length,
    [activeList.items],
  );

  const handleParsedVoiceText = async (text: string, useGeminiIfAvailable: boolean) => {
    if (useGeminiIfAvailable && geminiConfig.apiKey.trim()) {
      try {
        const aiItems = await parseWithGemini(
          text,
          activeList.categories,
          geminiConfig,
          customIcons,
        );
        if (aiItems.length > 0) {
          addItemsBatch(aiItems);
          return;
        }
      } catch {
        // Fallback auf schnellen lokalen Parser
      }
    }
    const localParsed = parseGermanVoiceInput(text, {
      customIcons,
      customCategories,
    });
    if (localParsed.length > 0) {
      addItemsBatch(localParsed);
    } else if (text.trim()) {
      addItem({ name: text.trim() });
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderBar
        listName={activeList.name}
        listIcon={activeList.icon}
        openCount={openCount}
        mode={mode}
        syncStatus={sync.status}
        onChangeMode={setMode}
        onOpenLists={() => setListsOpen(true)}
        onOpenSettings={() => setSettingsTab('general')}
      />

      {urlImport.joinedRoomMsg && (
        <div className="mx-auto mt-2 flex max-w-2xl items-center justify-between gap-2 rounded-2xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm">
          <span>{urlImport.joinedRoomMsg}</span>
          <button
            type="button"
            onClick={urlImport.clearJoinedRoom}
            className="shrink-0 rounded-lg bg-white/20 px-2 py-0.5"
          >
            OK
          </button>
        </div>
      )}

      <UpdateBanner updater={updater} />

      <main>
        {mode === 'shop' ? (
          <ShopModeView
            categories={activeList.categories}
            items={activeList.items}
            layout={shopLayout}
            wakeLockActive={wakeLockActive}
            onChangeLayout={setShopLayout}
            onCheckItem={toggleCheckItem}
            onClearChecked={clearCheckedItems}
            onUncheckAll={uncheckAllItems}
            onSwitchToEdit={() => setMode('edit')}
          />
        ) : (
          <EditModeView
            categories={activeList.categories}
            items={activeList.items}
            recentItems={activeList.recentItems}
            customIcons={customIcons}
            customCategories={customCategories}
            geminiConfig={geminiConfig}
            onAddItem={addItem}
            onAddParsedText={handleParsedVoiceText}
            onUpdateItem={updateItem}
            onDeleteItem={deleteItem}
            onEditItem={setEditingItem}
            onReorderCategories={reorderCategories}
            onMoveCategoryStep={moveCategoryStep}
            onMoveItem={moveItem}
            onAddCategory={addCustomCategory}
            onRenameCategory={renameCategory}
            onDeleteCategory={deleteCategory}
            onOpenGeminiModal={() => setGeminiModalOpen(true)}
          />
        )}
      </main>

      <UndoToast entry={undoEntry} onUndo={undoLastAction} onDismiss={clearUndo} />

      {editingItem && (
        <ItemEditorSheet
          item={editingItem}
          categories={activeList.categories}
          onAddCategory={addCustomCategory}
          onSave={(patch, rememberIcon) => {
            if (rememberIcon && patch.icon) {
              setCustomIconOverride(patch.name ?? editingItem.name, patch.icon);
            }
            updateItem(editingItem.id, patch);
            setEditingItem(null);
          }}
          onDelete={() => {
            deleteItem(editingItem.id);
            setEditingItem(null);
          }}
          onClose={() => setEditingItem(null)}
        />
      )}

      {listsOpen && (
        <ListsDrawer
          lists={lists}
          activeListId={activeList.id}
          onSelectList={setActiveList}
          onCreateList={createList}
          onRenameList={renameList}
          onDeleteList={deleteList}
          onCopyOrder={copyCategoryOrder}
          onClose={() => setListsOpen(false)}
        />
      )}

      {geminiModalOpen && (
        <GeminiImportModal
          initialItems={urlImport.pendingImportItems}
          categories={activeList.categories}
          lists={lists}
          activeListId={activeList.id}
          geminiConfig={geminiConfig}
          customIcons={customIcons}
          customCategories={customCategories}
          customPantryStaples={customPantryStaples}
          onImport={(importedItems, targetListId) => {
            addItemsBatch(importedItems, targetListId);
            urlImport.clearPendingImport();
          }}
          onOpenGeminiSettings={() => {
            setGeminiModalOpen(false);
            setSettingsTab('gemini');
          }}
          onClose={() => {
            setGeminiModalOpen(false);
            urlImport.clearPendingImport();
          }}
        />
      )}

      {settingsTab && (
        <SettingsModal
          initialTab={settingsTab}
          theme={theme}
          shopLayout={shopLayout}
          wakeLockEnabled={wakeLockEnabled}
          autoUpdateEnabled={autoUpdateEnabled}
          updater={updater}
          customPantryStaples={customPantryStaples}
          geminiConfig={geminiConfig}
          syncConfig={syncConfig}
          syncStatus={sync.status}
          syncLastError={sync.lastError}
          lists={lists}
          onSetTheme={setTheme}
          onSetShopLayout={setShopLayout}
          onSetWakeLock={setWakeLockEnabled}
          onSetAutoUpdate={setAutoUpdateEnabled}
          onAddPantryStaple={addCustomPantryStaple}
          onRemovePantryStaple={removeCustomPantryStaple}
          onSetGeminiConfig={setGeminiConfig}
          onSetSyncConfig={setSyncConfig}
          onJoinRoom={sync.joinRoom}
          onSyncNow={sync.pullNow}
          onExportJson={exportBackupJson}
          onImportJson={importBackupJson}
          onClose={() => setSettingsTab(null)}
        />
      )}
    </div>
  );
}

export default App;
