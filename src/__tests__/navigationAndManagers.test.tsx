import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoryManagerModal } from '../components/CategoryManagerModal';
import { ListsDrawer } from '../components/ListsDrawer';
import { SettingsModal } from '../components/SettingsModal';
import { createDefaultCategories } from '../data/defaultCategories';
import type { ShoppingList } from '../types/shopping';

describe('ListsDrawer, CategoryManagerModal & SettingsModal', () => {
  it('ListsDrawer bietet Bon & Preise sowie Kategorien & Laufweg an, aber kein doppeltes Liste einfügen', () => {
    const onOpenReceiptScanner = vi.fn();
    const onOpenCategoryManager = vi.fn();
    const onClose = vi.fn();
    const lists: ShoppingList[] = [
      {
        id: 'list_1',
        name: 'Rewe',
        icon: '🛒',
        categories: createDefaultCategories(1),
        items: [],
        recentItems: [],
        updatedAt: 1,
      },
    ];

    render(
      <ListsDrawer
        lists={lists}
        activeListId="list_1"
        onSelectList={vi.fn()}
        onCreateList={vi.fn()}
        onRenameList={vi.fn()}
        onDeleteList={vi.fn()}
        onCopyOrder={vi.fn()}
        onOpenReceiptScanner={onOpenReceiptScanner}
        onOpenCategoryManager={onOpenCategoryManager}
        onClose={onClose}
      />,
    );

    expect(screen.queryByText(/Liste einfügen/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bon & Preise/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenReceiptScanner).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Kategorien & Laufweg/i }));
    expect(onOpenCategoryManager).toHaveBeenCalledTimes(1);
  });

  it('CategoryManagerModal erlaubt Verschieben, Umbenennen und Neuanlegen von Kategorien', () => {
    const onMoveCategoryStep = vi.fn();
    const onAddCategory = vi.fn();
    const onRenameCategory = vi.fn();
    const categories = createDefaultCategories(1);

    render(
      <CategoryManagerModal
        categories={categories}
        listName="Rewe"
        onReorderCategories={vi.fn()}
        onMoveCategoryStep={onMoveCategoryStep}
        onAddCategory={onAddCategory}
        onRenameCategory={onRenameCategory}
        onDeleteCategory={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Backwaren nach oben/i }));
    expect(onMoveCategoryStep).toHaveBeenCalledWith('bakery', 'up');

    fireEvent.click(screen.getByRole('button', { name: /Backwaren bearbeiten/i }));
    const nameInput = screen.getByLabelText('Kategoriename');
    fireEvent.change(nameInput, { target: { value: 'Bäcker' } });
    fireEvent.click(screen.getByRole('button', { name: /Kategorie speichern/i }));
    expect(onRenameCategory).toHaveBeenCalledWith('bakery', 'Bäcker', '🥖', '#d97706');

    fireEvent.change(screen.getByPlaceholderText(/Feinkost oder Baumarkt/i), {
      target: { value: 'Feinkost' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Anlegen/i }));
    expect(onAddCategory).toHaveBeenCalledWith('Feinkost', '🏷️', '#16a34a');
  });

  it('SettingsModal erlaubt Umschalten der Eingabeleisten-Position zwischen Oben und Unten', () => {
    const onSetInputBarPosition = vi.fn();

    render(
      <SettingsModal
        initialTab="general"
        theme="light"
        shopLayout="grid-3"
        inputBarPosition="top"
        wakeLockEnabled={true}
        autoUpdateEnabled={true}
        updater={{
          status: 'idle',
          strategy: 'up-to-date',
          currentVersion: '2.2.0',
          latestVersion: null,
          progressPercent: 0,
          error: null,
          lastCheckedAt: null,
          bannerDismissed: false,
          isNative: false,
          isDesktop: false,
          desktopRuntimeLabel: null,
          checkForUpdates: vi.fn().mockResolvedValue(undefined),
          triggerInstall: vi.fn().mockResolvedValue(undefined),
          openInstallSettings: vi.fn().mockResolvedValue(undefined),
          dismissBanner: vi.fn(),
        }}
        customPantryStaples={[]}
        geminiConfig={{ apiKey: '', model: 'gemini-2.5-flash', useForVoice: false }}
        syncConfig={{ enabled: false, workerUrl: '', roomCode: '', token: '' }}
        syncStatus="idle"
        syncLastError={null}
        lists={[]}
        onSetTheme={vi.fn()}
        onSetShopLayout={vi.fn()}
        onSetInputBarPosition={onSetInputBarPosition}
        onSetWakeLock={vi.fn()}
        onSetAutoUpdate={vi.fn()}
        onAddPantryStaple={vi.fn()}
        onRemovePantryStaple={vi.fn()}
        onSetGeminiConfig={vi.fn()}
        onSetSyncConfig={vi.fn()}
        onJoinRoom={vi.fn().mockResolvedValue({ ok: true })}
        onSyncNow={vi.fn().mockResolvedValue(undefined)}
        onExportJson={() => '{}'}
        onImportJson={() => true}
        onClose={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /^Unten$/i }));
    expect(onSetInputBarPosition).toHaveBeenCalledWith('bottom');
  });
});
