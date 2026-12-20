import { useEffect, useMemo, useState } from 'react';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { EditModeView } from './components/EditModeView';
import { GeminiImportModal } from './components/GeminiImportModal';
import { HeaderBar } from './components/HeaderBar';
import { ItemEditorSheet } from './components/ItemEditorSheet';
import { ListsDrawer } from './components/ListsDrawer';
import { ListsSidebar } from './components/ListsSidebar';
import { ProductMemoryModal } from './components/ProductMemoryModal';
import { ReceiptScannerModal } from './components/ReceiptScannerModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModeView } from './components/ShopModeView';
import { UndoToast } from './components/UndoToast';
import { UpdateBanner } from './components/UpdateBanner';
import { useAppUpdater } from './hooks/useAppUpdater';
import { useAutoSync } from './hooks/useAutoSync';
import { useDesktopShortcuts } from './hooks/useDesktopShortcuts';
import { useImportFromUrl } from './hooks/useImportFromUrl';
import { useWakeLock } from './hooks/useWakeLock';
import { parseWithGemini } from './services/gemini/geminiParser';
import { useShoppingStore } from './store/useShoppingStore';
import type { ProductMemory, ShoppingItem } from './types/shopping';
import { getCanonicalProductKey } from './utils/quantityMerge';
import { getSmartHistoryItems } from './utils/restockPredictor';
import { computeRouteSuggestion, extractTripRouteSample } from './utils/routeLearning';
import { syncSystemBars } from './utils/systemBars';
import { parseGermanVoiceInput } from './utils/voiceParser';

export function App() {
  const lists = useShoppingStore((s) => s.lists);
  const activeListId = useShoppingStore((s) => s.activeListId);
  const mode = useShoppingStore((s) => s.mode);
  const shopLayout = useShoppingStore((s) => s.shopLayout);
  const inputBarPosition = useShoppingStore((s) => s.inputBarPosition);
  const theme = useShoppingStore((s) => s.theme);
  const wakeLockEnabled = useShoppingStore((s) => s.wakeLockEnabled);
  const autoUpdateEnabled = useShoppingStore((s) => s.autoUpdateEnabled);
  const customIcons = useShoppingStore((s) => s.customIcons);
  const customCategories = useShoppingStore((s) => s.customCategories);
  const customPantryStaples = useShoppingStore((s) => s.customPantryStaples);
  const routeLearning = useShoppingStore((s) => s.routeLearning);
  const productMemories = useShoppingStore((s) => s.productMemories);
  const priceHistory = useShoppingStore((s) => s.priceHistory);
  const receipts = useShoppingStore((s) => s.receipts);
  const geminiConfig = useShoppingStore((s) => s.geminiConfig);
  const syncConfig = useShoppingStore((s) => s.syncConfig);
  const undoEntry = useShoppingStore((s) => s.undoEntry);

  const setMode = useShoppingStore((s) => s.setMode);
  const setShopLayout = useShoppingStore((s) => s.setShopLayout);
  const setInputBarPosition = useShoppingStore((s) => s.setInputBarPosition);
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
  const addCustomCategory = useShoppingStore((s) => s.addCustomCategory);
  const renameCategory = useShoppingStore((s) => s.renameCategory);
  const deleteCategory = useShoppingStore((s) => s.deleteCategory);
  const setCustomIconOverride = useShoppingStore((s) => s.setCustomIconOverride);
  const addCustomPantryStaple = useShoppingStore((s) => s.addCustomPantryStaple);
  const removeCustomPantryStaple = useShoppingStore((s) => s.removeCustomPantryStaple);
  const applyLearnedRoute = useShoppingStore((s) => s.applyLearnedRoute);
  const setRouteLearningEnabled = useShoppingStore((s) => s.setRouteLearningEnabled);
  const clearRouteSamplesForList = useShoppingStore((s) => s.clearRouteSamplesForList);
  const dismissRouteSuggestion = useShoppingStore((s) => s.dismissRouteSuggestion);
  const snoozeRestockSuggestion = useShoppingStore((s) => s.snoozeRestockSuggestion);
  const setProductMemory = useShoppingStore((s) => s.setProductMemory);
  const removeProductPhoto = useShoppingStore((s) => s.removeProductPhoto);
  const saveReceiptAndPrices = useShoppingStore((s) => s.saveReceiptAndPrices);
  const recordSingleItemPrice = useShoppingStore((s) => s.recordSingleItemPrice);
  const deleteReceipt = useShoppingStore((s) => s.deleteReceipt);
  const exportBackupJson = useShoppingStore((s) => s.exportBackupJson);
  const importBackupJson = useShoppingStore((s) => s.importBackupJson);

  const [listsOpen, setListsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'route' | 'gemini' | 'sync' | null>(null);
  const [geminiModalOpen, setGeminiModalOpen] = useState(false);
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [categoryManagerState, setCategoryManagerState] = useState<{
    open: boolean;
    focusCategoryId?: string;
  }>({ open: false });
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [inspectingMemory, setInspectingMemory] = useState<{
    item: ShoppingItem;
    memory: ProductMemory;
  } | null>(null);

  const activeList = useMemo(
    () =>
      lists.find((l) => l.id === activeListId && !l.deletedAt) ??
      lists.find((l) => !l.deletedAt) ??
      lists[0],
    [lists, activeListId],
  );

  // Dark/Light Theme & System-Statusleiste anwenden
  useEffect(() => {
    const root = document.documentElement;
    const apply = (isDark: boolean) => {
      root.classList.toggle('dark', isDark);
      void syncSystemBars(isDark);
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

  useDesktopShortcuts({
    hasUndo: Boolean(undoEntry),
    onChangeMode: setMode,
    onFocusInput: () => {
      window.dispatchEvent(new CustomEvent('korbly:focus-input'));
    },
    onUndo: undoLastAction,
    onSyncNow: () => void sync.pullNow(),
    onOpenSettings: () => setSettingsTab('general'),
    onEscape: () => {
      if (inspectingMemory) setInspectingMemory(null);
      else if (editingItem) setEditingItem(null);
      else if (barcodeModalOpen) setBarcodeModalOpen(false);
      else if (receiptModalOpen) setReceiptModalOpen(false);
      else if (categoryManagerState.open) setCategoryManagerState({ open: false });
      else if (geminiModalOpen) {
        setGeminiModalOpen(false);
        urlImport.clearPendingImport();
      } else if (settingsTab) setSettingsTab(null);
      else if (listsOpen) setListsOpen(false);
    },
  });

  useEffect(() => {
    if (urlImport.pendingImportItems && urlImport.pendingImportItems.length > 0) {
      setGeminiModalOpen(true);
    }
  }, [urlImport.pendingImportItems]);

  const openCount = useMemo(
    () => activeList.items.filter((i) => !i.deletedAt && !i.checked).length,
    [activeList.items],
  );

  const routeSuggestion = useMemo(() => {
    const stored = routeLearning.samplesByList[activeList.id] ?? [];
    const liveSample = extractTripRouteSample(activeList.items);
    const combined = [...stored];
    if (liveSample) {
      const lastStored = stored[stored.length - 1];
      if (
        !lastStored ||
        lastStored.categorySequence.join(',') !== liveSample.categorySequence.join(',')
      ) {
        combined.push(liveSample);
      }
    }
    return computeRouteSuggestion(
      activeList.categories,
      combined,
      routeLearning.dismissedSignatureByList[activeList.id],
    );
  }, [activeList.id, activeList.categories, activeList.items, routeLearning]);

  const smartHistory = useMemo(
    () => getSmartHistoryItems(activeList.recentItems, activeList.items),
    [activeList.recentItems, activeList.items],
  );

  const editingItemKey = editingItem ? getCanonicalProductKey(editingItem.name) : '';
  const editingProductMemory = editingItemKey ? productMemories[editingItemKey] : undefined;
  const editingPriceMemory = editingItemKey ? priceHistory[editingItemKey] : undefined;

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
    <div className="min-h-dvh bg-slate-50 text-slate-900 lg:flex dark:bg-slate-950 dark:text-slate-100">
      <ListsSidebar
        lists={lists}
        activeListId={activeList.id}
        syncStatus={sync.status}
        roomCode={syncConfig.roomCode}
        onSelectList={setActiveList}
        onCreateList={createList}
        onRenameList={renameList}
        onDeleteList={deleteList}
        onCopyOrder={copyCategoryOrder}
        onOpenReceiptScanner={() => setReceiptModalOpen(true)}
        onOpenCategoryManager={() => setCategoryManagerState({ open: true })}
        onOpenSyncSettings={() => setSettingsTab('sync')}
        onOpenSettings={() => setSettingsTab('general')}
        onSyncNow={() => void sync.pullNow()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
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
          <div className="mx-auto mt-2 flex max-w-2xl items-center justify-between gap-2 rounded-2xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm lg:max-w-5xl">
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

        <main className="flex-1">
        {mode === 'shop' ? (
          <ShopModeView
            categories={activeList.categories}
            items={activeList.items}
            layout={shopLayout}
            wakeLockActive={wakeLockActive}
            listName={activeList.name}
            productMemories={productMemories}
            priceHistory={priceHistory}
            onChangeLayout={setShopLayout}
            onCheckItem={toggleCheckItem}
            onClearChecked={clearCheckedItems}
            onUncheckAll={uncheckAllItems}
            onSwitchToEdit={() => setMode('edit')}
            onOpenReceiptScanner={() => setReceiptModalOpen(true)}
            onInspectMemory={(item, memory) => setInspectingMemory({ item, memory })}
          />
        ) : (
          <EditModeView
            categories={activeList.categories}
            items={activeList.items}
            recentItems={activeList.recentItems}
            smartHistory={smartHistory}
            inputBarPosition={inputBarPosition}
            customIcons={customIcons}
            customCategories={customCategories}
            geminiConfig={geminiConfig}
            listName={activeList.name}
            productMemories={productMemories}
            priceHistory={priceHistory}
            onAddItem={addItem}
            onAddParsedText={handleParsedVoiceText}
            onUpdateItem={updateItem}
            onDeleteItem={deleteItem}
            onEditItem={setEditingItem}
            onOpenCategoryManager={(categoryId) =>
              setCategoryManagerState({ open: true, focusCategoryId: categoryId })
            }
            onOpenGeminiModal={() => setGeminiModalOpen(true)}
            onSnoozeRestock={snoozeRestockSuggestion}
            onOpenBarcodeScanner={() => setBarcodeModalOpen(true)}
          />
        )}
        </main>
      </div>

      <UndoToast
        entry={undoEntry}
        lifted={mode === 'edit' && inputBarPosition === 'bottom'}
        onUndo={undoLastAction}
        onDismiss={clearUndo}
      />

      {editingItem && (
        <ItemEditorSheet
          item={editingItem}
          categories={activeList.categories}
          listName={activeList.name}
          productMemory={editingProductMemory}
          priceMemory={editingPriceMemory}
          onAddCategory={addCustomCategory}
          onSaveProductMemory={setProductMemory}
          onRemoveProductPhoto={removeProductPhoto}
          onRecordPrice={(itemName, priceEur, quantity, unit, storeName) =>
            recordSingleItemPrice(itemName, priceEur, quantity, unit, storeName, activeList.id)
          }
          onSave={(patch, rememberIcon) => {
            if (rememberIcon && (patch.iconId || patch.icon)) {
              setCustomIconOverride(patch.name ?? editingItem.name, patch.iconId ?? patch.icon!);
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

      {inspectingMemory && (
        <ProductMemoryModal
          item={inspectingMemory.item}
          memory={inspectingMemory.memory}
          onEditItem={(it) => {
            setMode('edit');
            setEditingItem(it);
          }}
          onClose={() => setInspectingMemory(null)}
        />
      )}

      {barcodeModalOpen && (
        <BarcodeScannerModal
          categories={activeList.categories}
          lists={lists}
          activeListId={activeList.id}
          productMemories={productMemories}
          customIcons={customIcons}
          customCategories={customCategories}
          onAddScannedItem={(itemInput, memoryToSave) => {
            if (memoryToSave) {
              setProductMemory(itemInput.name, memoryToSave);
            }
            addItem(itemInput);
          }}
          onClose={() => setBarcodeModalOpen(false)}
        />
      )}

      {receiptModalOpen && (
        <ReceiptScannerModal
          activeListId={activeList.id}
          activeListName={activeList.name}
          geminiConfig={geminiConfig}
          priceHistory={priceHistory}
          receipts={receipts}
          onSaveReceipt={saveReceiptAndPrices}
          onDeleteReceipt={deleteReceipt}
          onOpenGeminiSettings={() => {
            setReceiptModalOpen(false);
            setSettingsTab('gemini');
          }}
          onClose={() => setReceiptModalOpen(false)}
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
          onOpenReceiptScanner={() => setReceiptModalOpen(true)}
          onOpenCategoryManager={() => setCategoryManagerState({ open: true })}
          onClose={() => setListsOpen(false)}
        />
      )}

      {categoryManagerState.open && (
        <CategoryManagerModal
          categories={activeList.categories}
          listName={activeList.name}
          initialFocusCategoryId={categoryManagerState.focusCategoryId}
          routeSuggestion={routeSuggestion}
          onReorderCategories={reorderCategories}
          onMoveCategoryStep={moveCategoryStep}
          onAddCategory={addCustomCategory}
          onRenameCategory={renameCategory}
          onDeleteCategory={deleteCategory}
          onApplyRouteSuggestion={(sug) => applyLearnedRoute(activeList.id, sug)}
          onDismissRouteSuggestion={(sig) => dismissRouteSuggestion(activeList.id, sig)}
          onClose={() => setCategoryManagerState({ open: false })}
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
          routeLearning={routeLearning}
          activeListId={activeList.id}
          onSetRouteLearningEnabled={setRouteLearningEnabled}
          onApplyLearnedRoute={applyLearnedRoute}
          onClearRouteSamples={clearRouteSamplesForList}
          theme={theme}
          shopLayout={shopLayout}
          inputBarPosition={inputBarPosition}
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
          onSetInputBarPosition={setInputBarPosition}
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
