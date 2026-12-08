import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListsSidebar } from '../components/ListsSidebar';
import { useDesktopShortcuts } from '../hooks/useDesktopShortcuts';
import type { ShoppingList } from '../types/shopping';

function ShortcutHarness(props: {
  hasUndo: boolean;
  onChangeMode: (m: 'edit' | 'shop') => void;
  onFocusInput: () => void;
  onUndo: () => void;
  onSyncNow: () => void;
  onOpenSettings: () => void;
  onEscape: () => void;
}) {
  useDesktopShortcuts(props);
  return <input aria-label="Testfeld" />;
}

describe('Desktop-Funktionen (Tastenkürzel & Seitenleiste)', () => {
  it('reagiert auf Strg+K, Strg+1, Strg+2, Strg+Z (außerhalb von Inputs) und Escape', () => {
    vi.useFakeTimers();
    const onChangeMode = vi.fn();
    const onFocusInput = vi.fn();
    const onUndo = vi.fn();
    const onSyncNow = vi.fn();
    const onOpenSettings = vi.fn();
    const onEscape = vi.fn();

    render(
      <ShortcutHarness
        hasUndo={true}
        onChangeMode={onChangeMode}
        onFocusInput={onFocusInput}
        onUndo={onUndo}
        onSyncNow={onSyncNow}
        onOpenSettings={onOpenSettings}
        onEscape={onEscape}
      />,
    );

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    vi.runAllTimers();
    expect(onChangeMode).toHaveBeenCalledWith('edit');
    expect(onFocusInput).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: '2', ctrlKey: true });
    expect(onChangeMode).toHaveBeenCalledWith('shop');

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(onUndo).toHaveBeenCalledTimes(1);

    // Innerhalb eines Textfelds darf Strg+Z kein App-Undo abfangen
    const input = screen.getByLabelText('Testfeld');
    fireEvent.keyDown(input, { key: 'z', ctrlKey: true });
    expect(onUndo).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: ',', ctrlKey: true });
    expect(onOpenSettings).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });

  it('rendert die Desktop-Listen-Seitenleiste mit Sync-Status und Listenauswahl', () => {
    const lists: ShoppingList[] = [
      {
        id: 'list_1',
        name: 'Supermarkt',
        icon: '🛒',
        categories: [],
        items: [],
        recentItems: [],
        updatedAt: 1,
      },
      {
        id: 'list_2',
        name: 'Drogerie',
        icon: '🧴',
        categories: [],
        items: [],
        recentItems: [],
        updatedAt: 1,
      },
    ];
    const onSelectList = vi.fn();
    const onSyncNow = vi.fn();

    render(
      <ListsSidebar
        lists={lists}
        activeListId="list_1"
        syncStatus="idle"
        roomCode="ABC-123"
        onSelectList={onSelectList}
        onCreateList={vi.fn()}
        onRenameList={vi.fn()}
        onDeleteList={vi.fn()}
        onCopyOrder={vi.fn()}
        onOpenSyncSettings={vi.fn()}
        onOpenSettings={vi.fn()}
        onSyncNow={onSyncNow}
      />,
    );

    expect(screen.getByText('Sync: ABC-123')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Drogerie'));
    expect(onSelectList).toHaveBeenCalledWith('list_2');

    fireEvent.click(screen.getByLabelText('Jetzt synchronisieren'));
    expect(onSyncNow).toHaveBeenCalledTimes(1);
  });
});
