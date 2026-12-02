import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EditModeView } from '../components/EditModeView';
import { createDefaultCategories } from '../data/defaultCategories';
import type { ShoppingItem } from '../types/shopping';

function renderEditView() {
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

  return render(
    <EditModeView
      categories={categories}
      items={items}
      recentItems={[]}
      customIcons={{}}
      customCategories={{}}
      geminiConfig={{ apiKey: '', model: 'gemini-2.5-flash', useForVoice: false }}
      listName="Lidl"
      onAddItem={vi.fn()}
      onAddParsedText={vi.fn().mockResolvedValue(undefined)}
      onUpdateItem={vi.fn()}
      onDeleteItem={vi.fn()}
      onEditItem={vi.fn()}
      onReorderCategories={vi.fn()}
      onMoveCategoryStep={vi.fn()}
      onMoveItem={vi.fn()}
      onAddCategory={vi.fn()}
      onRenameCategory={vi.fn()}
      onDeleteCategory={vi.fn()}
      onOpenGeminiModal={vi.fn()}
    />,
  );
}

describe('EditModeView — Drag-and-Drop-Sperre & Kategorie-Farbhintergrund', () => {
  it('sperrt Verschieben standardmäßig und schaltet es erst über den Bearbeiten-Button frei', () => {
    renderEditView();

    // Standardmäßig keine Drag-Handles für Kategorien oder Artikel sichtbar
    expect(screen.queryByLabelText(/Kategorie .* verschieben/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Sauerrahm verschieben/i)).not.toBeInTheDocument();

    // Bearbeiten-Button neben Kategorien drücken
    fireEvent.click(screen.getByRole('button', { name: /Bearbeiten/i }));

    expect(screen.getByLabelText(/Kategorie Milch & Kühlregal verschieben/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Sauerrahm verschieben/i)).toBeInTheDocument();

    // Wieder ausschalten über Fertig
    fireEvent.click(screen.getByRole('button', { name: /Fertig/i }));
    expect(screen.queryByLabelText(/Sauerrahm verschieben/i)).not.toBeInTheDocument();
  });

  it('gibt Kategorien einen dezenten farblichen Hintergrund passend zur Kategoriefarbe', () => {
    const { container } = renderEditView();
    const dairySection = container.querySelector('section[data-category-id="dairy"]') as HTMLElement;
    expect(dairySection).not.toBeNull();
    expect(dairySection.className).toContain('category-tinted-card');
    expect(dairySection.style.getPropertyValue('--cat-rgb')).toBe('2, 132, 199');
  });
});
