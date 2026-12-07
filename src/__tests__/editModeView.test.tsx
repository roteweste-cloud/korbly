import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EditModeView } from '../components/EditModeView';
import { createDefaultCategories } from '../data/defaultCategories';
import type { InputBarPosition, ShoppingItem, SmartHistoryItem } from '../types/shopping';

function renderEditView(options?: {
  inputBarPosition?: InputBarPosition;
  smartHistory?: SmartHistoryItem[];
  onAddItem?: ReturnType<typeof vi.fn>;
  onOpenCategoryManager?: ReturnType<typeof vi.fn>;
  onOpenGeminiModal?: ReturnType<typeof vi.fn>;
  onSnoozeRestock?: ReturnType<typeof vi.fn>;
}) {
  const categories = createDefaultCategories(1);
  const items: ShoppingItem[] = [
    {
      id: 'i1',
      name: 'Sauerrahm',
      quantity: 1,
      unit: 'Becher',
      categoryId: 'dairy',
      icon: '🥣',
      order: 0,
      checked: false,
      updatedAt: 1,
    },
    {
      id: 'i2',
      name: 'Äpfel',
      quantity: 6,
      unit: '×',
      categoryId: 'produce',
      icon: '🍎',
      order: 0,
      checked: false,
      updatedAt: 1,
    },
  ];

  const onAddItem = options?.onAddItem ?? vi.fn();
  const onOpenCategoryManager = options?.onOpenCategoryManager ?? vi.fn();
  const onOpenGeminiModal = options?.onOpenGeminiModal ?? vi.fn();
  const onSnoozeRestock = options?.onSnoozeRestock ?? vi.fn();

  const view = render(
    <EditModeView
      categories={categories}
      items={items}
      recentItems={[]}
      smartHistory={options?.smartHistory ?? []}
      inputBarPosition={options?.inputBarPosition ?? 'top'}
      customIcons={{}}
      customCategories={{}}
      geminiConfig={{ apiKey: '', model: 'gemini-2.5-flash', useForVoice: false }}
      listName="Lidl"
      onAddItem={onAddItem}
      onAddParsedText={vi.fn().mockResolvedValue(undefined)}
      onUpdateItem={vi.fn()}
      onDeleteItem={vi.fn()}
      onEditItem={vi.fn()}
      onOpenCategoryManager={onOpenCategoryManager}
      onOpenGeminiModal={onOpenGeminiModal}
      onSnoozeRestock={onSnoozeRestock}
    />,
  );

  return {
    ...view,
    onAddItem,
    onOpenCategoryManager,
    onOpenGeminiModal,
    onSnoozeRestock,
  };
}

describe('EditModeView — Aufgeräumte Ansicht, Eingabeleiste & Historie', () => {
  it('entfernt den gesamten alten Mittelbereich zwischen Eingabeleiste und Einkaufsliste', () => {
    renderEditView();

    expect(screen.queryByText(/Bald leer\?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Schnell:/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Kategorien$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Bearbeiten$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bon & Preise/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\+ Kategorie/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Gemini$/i)).not.toBeInTheDocument();
  });

  it('bietet „Liste einfügen“ ausschließlich über das Einfügen-Symbol in der Eingabeleiste an', () => {
    const { onOpenGeminiModal } = renderEditView();

    const pasteButtons = screen.getAllByRole('button', { name: /Liste einfügen/i });
    expect(pasteButtons).toHaveLength(1);
    fireEvent.click(pasteButtons[0]);
    expect(onOpenGeminiModal).toHaveBeenCalledTimes(1);
  });

  it('unterstützt flexible Positionierung der Eingabeleiste (oben vs. unten)', () => {
    const { container, rerender } = renderEditView({ inputBarPosition: 'top' });
    expect(container.querySelector('[data-input-bar-position="top"]')).not.toBeNull();

    const categories = createDefaultCategories(1);
    rerender(
      <EditModeView
        categories={categories}
        items={[]}
        recentItems={[]}
        smartHistory={[]}
        inputBarPosition="bottom"
        customIcons={{}}
        customCategories={{}}
        geminiConfig={{ apiKey: '', model: 'gemini-2.5-flash', useForVoice: false }}
        listName="Lidl"
        onAddItem={vi.fn()}
        onAddParsedText={vi.fn().mockResolvedValue(undefined)}
        onUpdateItem={vi.fn()}
        onDeleteItem={vi.fn()}
        onEditItem={vi.fn()}
        onOpenCategoryManager={vi.fn()}
        onOpenGeminiModal={vi.fn()}
      />,
    );
    const bottomBar = container.querySelector('[data-input-bar-position="bottom"]');
    expect(bottomBar).not.toBeNull();
    expect(bottomBar?.className).toContain('fixed');
    expect(bottomBar?.className).toContain('bottom-0');
  });

  it('gibt Kategorien einen dezenten farblichen Hintergrund und ein Stift-Symbol für die Kategorien-Verwaltung', () => {
    const { container, onOpenCategoryManager } = renderEditView();
    const dairySection = container.querySelector('section[data-category-id="dairy"]') as HTMLElement;
    expect(dairySection).not.toBeNull();
    expect(dairySection.className).toContain('category-tinted-card');
    expect(dairySection.style.getPropertyValue('--cat-rgb')).toBe('2, 132, 199');

    const editCatBtn = screen.getByRole('button', {
      name: /Kategorien verwalten \(Milch & Kühlregal\)/i,
    });
    fireEvent.click(editCatBtn);
    expect(onOpenCategoryManager).toHaveBeenCalledWith('dairy');
  });

  it('zeigt die einheitliche Historie unterhalb der Liste an und erlaubt Hinzufügen sowie Snoozen', () => {
    const history: SmartHistoryItem[] = [
      {
        name: 'Hafermilch',
        categoryId: 'dairy',
        icon: '🥛',
        quantity: 2,
        unit: 'L',
        score: 10,
        tier: 'regular-due',
        isDue: true,
        isSeasonal: false,
        hintLabel: 'alle ~7 T.',
        snoozed: false,
      },
      {
        name: 'Mandarinen',
        categoryId: 'produce',
        icon: '🍊',
        quantity: 1,
        unit: 'Netz',
        score: 6,
        tier: 'seasonal',
        isDue: false,
        isSeasonal: true,
        hintLabel: 'Saison',
        snoozed: false,
      },
    ];

    const { onAddItem, onSnoozeRestock } = renderEditView({ smartHistory: history });

    expect(screen.getByRole('heading', { name: /Bereits gekauft/i })).toBeInTheDocument();
    expect(screen.getByText('alle ~7 T.')).toBeInTheDocument();
    expect(screen.getByText('Saison')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Hafermilch'));
    expect(onAddItem).toHaveBeenCalledWith({
      name: 'Hafermilch',
      quantity: 2,
      unit: 'L',
      categoryId: 'dairy',
      icon: '🥛',
    });

    fireEvent.click(screen.getByRole('button', { name: /Hafermilch später vorschlagen/i }));
    expect(onSnoozeRestock).toHaveBeenCalledWith('Hafermilch');
  });
});
