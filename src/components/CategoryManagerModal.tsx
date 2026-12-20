import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  type DragEndEvent,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Route,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_COLORS } from '../data/defaultCategories';
import type { Category, RouteSuggestion } from '../types/shopping';
import { IconPicker } from './IconPicker';

interface CategoryManagerModalProps {
  categories: Category[];
  listName: string;
  initialFocusCategoryId?: string | null;
  routeSuggestion?: RouteSuggestion | null;
  onReorderCategories: (activeCatId: string, overCatId: string) => void;
  onMoveCategoryStep: (catId: string, dir: 'up' | 'down') => void;
  onAddCategory: (name: string, icon: string, color: string) => void;
  onRenameCategory: (catId: string, name: string, icon?: string, color?: string) => void;
  onDeleteCategory: (catId: string) => void;
  onApplyRouteSuggestion?: (suggestion: RouteSuggestion) => void;
  onDismissRouteSuggestion?: (signature: string) => void;
  onClose: () => void;
}

interface SortableCategoryRowProps {
  category: Category;
  isFirst: boolean;
  isLast: boolean;
  isFocused: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (name: string, icon: string, color: string) => void;
  onMoveStep: (dir: 'up' | 'down') => void;
  onDelete: () => void;
}

function SortableCategoryRow({
  category,
  isFirst,
  isLast,
  isFocused,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onMoveStep,
  onDelete,
}: SortableCategoryRowProps) {
  const [draftName, setDraftName] = useState(category.name);
  const [draftIcon, setDraftIcon] = useState(category.icon);
  const [draftColor, setDraftColor] = useState(category.color);
  const rowRef = useRef<HTMLDivElement | null>(null);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: category.id,
  });

  useEffect(() => {
    if (isFocused && rowRef.current?.scrollIntoView) {
      rowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [isFocused]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        rowRef.current = node;
      }}
      style={style}
      className={`rounded-2xl border p-2.5 transition ${
        isDragging
          ? 'z-20 border-indigo-400 bg-white opacity-70 shadow-lg dark:bg-slate-800'
          : isFocused
            ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-500 dark:bg-indigo-950/30'
            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      {isEditing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draftName.trim()) return;
            onSaveEdit(draftName.trim(), draftIcon.trim() || category.icon, draftColor);
          }}
          className="space-y-2"
        >
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={draftIcon}
              onChange={(e) => setDraftIcon(e.target.value)}
              maxLength={4}
              aria-label="Kategorie-Symbol"
              className="w-11 rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-1.5 text-center text-base dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              aria-label="Kategoriename"
              className="min-w-0 flex-1 rounded-xl border border-indigo-400 bg-white px-2.5 py-1.5 text-sm font-semibold outline-none dark:bg-slate-800"
              autoFocus
              required
            />
            <button
              type="submit"
              aria-label="Kategorie speichern"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              aria-label="Bearbeitung abbrechen"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pl-1">
            {CATEGORY_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setDraftColor(col)}
                aria-label={`Farbe ${col}`}
                className={`h-5 w-5 rounded-full transition ${
                  draftColor === col ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                }`}
                style={{ backgroundColor: col }}
              />
            ))}
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Kategorie ${category.name} verschieben`}
              className="flex h-8 w-6 shrink-0 cursor-grab items-center justify-center rounded-md text-slate-400 touch-none hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
            >
              <GripVertical className="h-4 w-4" />
            </button>
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: category.color }}
            />
            <span className="text-base leading-none">{category.icon}</span>
            <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
              {category.name}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setDraftName(category.name);
                setDraftIcon(category.icon);
                setDraftColor(category.color);
                onStartEdit();
              }}
              aria-label={`${category.name} bearbeiten`}
              className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {category.id !== 'other' && (
              <button
                type="button"
                onClick={onDelete}
                aria-label={`${category.name} löschen`}
                className="rounded-lg bg-slate-100 p-1.5 text-rose-500 transition hover:bg-rose-50 dark:bg-slate-800 dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={isFirst}
              onClick={() => onMoveStep('up')}
              aria-label={`${category.name} nach oben`}
              className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition hover:bg-slate-200 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={() => onMoveStep('down')}
              aria-label={`${category.name} nach unten`}
              className="rounded-lg bg-slate-100 p-1.5 text-slate-600 transition hover:bg-slate-200 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-300"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CategoryManagerModal({
  categories,
  listName,
  initialFocusCategoryId,
  routeSuggestion,
  onReorderCategories,
  onMoveCategoryStep,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onApplyRouteSuggestion,
  onDismissRouteSuggestion,
  onClose,
}: CategoryManagerModalProps) {
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🏷️');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0]);
  const [showNewCatPicker, setShowNewCatPicker] = useState(false);

  const orderedCategories = useMemo(
    () => categories.filter((c) => !c.deletedAt).sort((a, b) => a.order - b.order),
    [categories],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    onReorderCategories(String(active.id), String(over.id));
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    onAddCategory(newCatName.trim(), newCatIcon.trim() || '🏷️', newCatColor);
    setNewCatName('');
    setNewCatIcon('🏷️');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-pop-in flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Kopfzeile */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Kategorien & Laufweg
            </h2>
            <p className="text-[11px] text-slate-500">
              Reihenfolge für „{listName}“ verschieben, bearbeiten oder neue anlegen
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollbarer Inhalt */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {routeSuggestion && onApplyRouteSuggestion && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/75 px-3 py-2 text-xs dark:border-indigo-900/70 dark:bg-indigo-950/35">
              <div className="flex min-w-0 items-center gap-1.5 font-semibold text-indigo-900 dark:text-indigo-200">
                <Route className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span className="truncate">
                  Laufweg gelernt ({routeSuggestion.tripCount} Einkäufe)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onApplyRouteSuggestion(routeSuggestion)}
                  className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  Übernehmen
                </button>
                {onDismissRouteSuggestion && (
                  <button
                    type="button"
                    onClick={() => onDismissRouteSuggestion(routeSuggestion.signature)}
                    className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    Später
                  </button>
                )}
              </div>
            </div>
          )}

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={orderedCategories.map((c) => c.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-1.5">
                {orderedCategories.map((cat, index) => (
                  <SortableCategoryRow
                    key={cat.id}
                    category={cat}
                    isFirst={index === 0}
                    isLast={index === orderedCategories.length - 1}
                    isFocused={initialFocusCategoryId === cat.id}
                    isEditing={editingCatId === cat.id}
                    onStartEdit={() => setEditingCatId(cat.id)}
                    onCancelEdit={() => setEditingCatId(null)}
                    onSaveEdit={(name, icon, color) => {
                      onRenameCategory(cat.id, name, icon, color);
                      setEditingCatId(null);
                    }}
                    onMoveStep={(dir) => onMoveCategoryStep(cat.id, dir)}
                    onDelete={() => onDeleteCategory(cat.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Neue Kategorie anlegen */}
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
          >
            <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              Neue Kategorie anlegen
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowNewCatPicker((v) => !v)}
                className="flex h-10 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg dark:border-slate-700 dark:bg-slate-900"
                aria-label="Symbol für neue Kategorie"
                title="Symbol aus Datenbank wählen"
              >
                {newCatIcon}
              </button>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="z. B. Feinkost oder Baumarkt"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
                required
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Anlegen
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CATEGORY_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setNewCatColor(col)}
                  aria-label={`Farbe ${col} wählen`}
                  className={`h-5 w-5 rounded-full transition ${
                    newCatColor === col ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            {showNewCatPicker && (
              <div className="mt-2.5">
                <IconPicker
                  itemName={newCatName}
                  selectedEmoji={newCatIcon}
                  onSelect={({ emoji }) => {
                    setNewCatIcon(emoji);
                    setShowNewCatPicker(false);
                  }}
                />
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
