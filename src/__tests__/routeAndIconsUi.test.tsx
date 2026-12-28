import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IconPicker } from '../components/IconPicker';
import { ItemVisual } from '../components/ItemVisual';
import { SettingsModal } from '../components/SettingsModal';
import { ShopModeView } from '../components/ShopModeView';
import { createDefaultCategories } from '../data/defaultCategories';
import type { RouteLearningState, ShoppingList } from '../types/shopping';

const dummyUpdater = {
  status: 'idle' as const,
  strategy: 'up-to-date' as const,
  currentVersion: '2.4.1',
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
};

describe('Laufweg ohne Pop-up, Einstellungen-Tab & Icon-Picker UI', () => {
  it('ShopModeView zeigt kein blaues Laufweg-Banner mehr an', () => {
    render(
      <ShopModeView
        categories={createDefaultCategories(1)}
        items={[
          {
            id: '1',
            name: 'Champignons',
            quantity: 2,
            unit: '×',
            categoryId: 'produce',
            icon: '🍄', // Altbestand mit Fliegenpilz
            order: 0,
            checked: false,
            updatedAt: 1,
          },
        ]}
        layout="grid-3"
        wakeLockActive={false}
        listName="Lidl"
        onChangeLayout={vi.fn()}
        onCheckItem={vi.fn()}
        onClearChecked={vi.fn()}
        onUncheckAll={vi.fn()}
        onSwitchToEdit={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Laufweg.*gelernt/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Laufweg übernehmen/i })).not.toBeInTheDocument();
  });

  it('ItemVisual korrigiert gespeicherten Fliegenpilz bei Champignons automatisch zum braunen Pilz', () => {
    const { container } = render(<ItemVisual icon="🍄" name="Champignons" sizePx={32} />);
    expect(container.querySelector('[data-icon-id="kb:champignon-braun"]')).not.toBeNull();
    expect(container.querySelector('[data-icon-id="fe:mushroom"]')).toBeNull();
  });

  it('ItemVisual korrigiert Altbestand mit fälschlichem customIcon=true (Sahnesteif, Wiener, Tomatenmark, Passierte Tomaten)', () => {
    const cases: Array<[string, string, string]> = [
      ['Sahnesteif', '🧁', 'kb:backpulver'],
      ['Wiener Würstchen', '🌭', 'kb:wiener'],
      ['Tomatenmark', '🍅', 'kb:tomatenmark'],
      ['Passierte Tomaten', '🍅', 'kb:passierte-tomaten'],
    ];
    for (const [name, oldEmoji, expectedId] of cases) {
      const { container } = render(
        <ItemVisual icon={oldEmoji} name={name} customIcon={true} sizePx={36} />,
      );
      expect(container.querySelector(`[data-icon-id="${expectedId}"]`)).not.toBeNull();
    }

    // Echte manuelle Emoji-Wahl (z. B. ⭐) bleibt erhalten
    const { container: manual } = render(
      <ItemVisual icon="⭐" name="Wiener Würstchen" customIcon={true} sizePx={36} />,
    );
    expect(manual.textContent).toBe('⭐');
    expect(manual.querySelector('[data-icon-id]')).toBeNull();
  });

  it('IconPicker durchsucht 404 Korbly-Symbole und gibt Emoji + kb:-iconId zurück', () => {
    const onSelect = vi.fn();
    render(<IconPicker itemName="Champignons" onSelect={onSelect} />);

    fireEvent.change(screen.getByLabelText('Symbol suchen'), {
      target: { value: 'blumenkohl' },
    });
    const btn = screen.getByRole('button', { name: 'Blumenkohl' });
    fireEvent.click(btn);
    expect(onSelect).toHaveBeenCalledWith({
      emoji: '🥦',
      iconId: 'kb:blumenkohl',
    });
  });

  it('SettingsModal bietet den Tab Laufweg mit Vergleich, Toggle, Übernehmen und Zurücksetzen', () => {
    const onSetRouteLearningEnabled = vi.fn();
    const onApplyLearnedRoute = vi.fn();
    const onClearRouteSamples = vi.fn();
    const list: ShoppingList = {
      id: 'l1',
      name: 'Edeka',
      icon: '🛒',
      categories: createDefaultCategories(1),
      items: [],
      recentItems: [],
      updatedAt: 1,
    };
    const routeLearning: RouteLearningState = {
      enabled: true,
      dismissedSignatureByList: { l1: 'old' },
      samplesByList: {
        l1: [
          {
            id: 't1',
            completedAt: 1000,
            categorySequence: ['dairy', 'bakery', 'produce'],
            itemSequenceByCategory: {},
          },
          {
            id: 't2',
            completedAt: 2000,
            categorySequence: ['dairy', 'bakery', 'produce'],
            itemSequenceByCategory: {},
          },
        ],
      },
    };

    render(
      <SettingsModal
        initialTab="route"
        theme="light"
        shopLayout="grid-3"
        inputBarPosition="top"
        wakeLockEnabled={true}
        autoUpdateEnabled={true}
        updater={dummyUpdater}
        customPantryStaples={[]}
        geminiConfig={{ apiKey: '', model: 'gemini-2.5-flash', useForVoice: false }}
        syncConfig={{ enabled: false, workerUrl: '', roomCode: '', token: '' }}
        syncStatus="idle"
        syncLastError={null}
        lists={[list]}
        activeListId="l1"
        routeLearning={routeLearning}
        onSetRouteLearningEnabled={onSetRouteLearningEnabled}
        onApplyLearnedRoute={onApplyLearnedRoute}
        onClearRouteSamples={onClearRouteSamples}
        onSetTheme={vi.fn()}
        onSetShopLayout={vi.fn()}
        onSetInputBarPosition={vi.fn()}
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

    expect(screen.getByText(/2 Einkäufe ausgewertet/i)).toBeInTheDocument();
    expect(screen.getByText(/Optimale Route \(2 Abteilungen verschoben\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Optimale Route übernehmen/i }));
    expect(onApplyLearnedRoute).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText(/Laufweg im Hintergrund mitlernen/i));
    expect(onSetRouteLearningEnabled).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByRole('button', { name: /Lerndaten dieser Liste zurücksetzen/i }));
    expect(onClearRouteSamples).toHaveBeenCalledWith('l1');
  });
});
