import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ICON_CATEGORY_LABELS,
  ICON_REGISTRY,
  searchIcons,
  type IconEntry,
} from '../data/iconRegistry';
import { IconGlyph } from './ItemVisual';

interface IconPickerProps {
  /** Artikelname — wird als Startsuche genutzt, damit passende Symbole oben stehen. */
  itemName: string;
  selectedEmoji?: string;
  selectedIconId?: string;
  onSelect: (choice: { emoji: string; iconId?: string }) => void;
}

const PAGE = 72;

export function IconPicker({
  itemName,
  selectedEmoji,
  selectedIconId,
  onSelect,
}: IconPickerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [visible, setVisible] = useState(PAGE);
  const [customEmoji, setCustomEmoji] = useState('');

  const suggestions = useMemo(
    () => (itemName.trim() ? searchIcons(itemName.split(/\s+/).pop() ?? '', 'all', 8) : []),
    [itemName],
  );
  const results = useMemo(() => searchIcons(query, category, 1200), [query, category]);

  const renderButton = (entry: IconEntry) => {
    const isSelected = selectedIconId ? selectedIconId === entry.id : selectedEmoji === entry.emoji;
    return (
      <button
        key={entry.id}
        type="button"
        title={entry.label}
        aria-label={entry.label}
        onClick={() => onSelect({ emoji: entry.emoji, iconId: entry.id })}
        className={`flex h-11 items-center justify-center rounded-xl transition hover:bg-white dark:hover:bg-slate-700 ${
          isSelected ? 'bg-indigo-100 ring-2 ring-indigo-500 dark:bg-indigo-950' : ''
        }`}
      >
        <IconGlyph entry={entry} sizePx={32} />
      </button>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisible(PAGE);
          }}
          placeholder={`${ICON_REGISTRY.length} Korbly-Symbole suchen (z. B. Drachenfrucht, Sahne, Pilz)…`}
          aria-label="Symbol suchen"
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-2 pl-8 text-xs dark:border-slate-700 dark:bg-slate-900"
        />
      </div>

      {!query && suggestions.length > 0 && (
        <div className="mb-2">
          <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Passend zu „{itemName}“
          </div>
          <div className="grid grid-cols-7 gap-1">{suggestions.map(renderButton)}</div>
        </div>
      )}

      <div className="mb-2 flex gap-1 overflow-x-auto pb-1">
        {[['all', 'Alle'], ...Object.entries(ICON_CATEGORY_LABELS)].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setCategory(id);
              setVisible(PAGE);
            }}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              category === id
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid max-h-56 grid-cols-7 gap-1 overflow-y-auto pr-1" data-testid="icon-grid">
        {results.slice(0, visible).map(renderButton)}
        {results.length === 0 && (
          <div className="col-span-7 py-4 text-center text-xs text-slate-500">
            Kein Symbol gefunden.
          </div>
        )}
      </div>
      {results.length > visible && (
        <button
          type="button"
          onClick={() => setVisible((v) => v + PAGE)}
          className="mt-2 w-full rounded-lg bg-white py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-900 dark:text-slate-300"
        >
          Mehr anzeigen ({results.length - visible})
        </button>
      )}

      <div className="mt-2 flex gap-1.5">
        <input
          type="text"
          value={customEmoji}
          onChange={(e) => setCustomEmoji(e.target.value)}
          maxLength={8}
          placeholder="Eigenes Emoji"
          aria-label="Eigenes Emoji"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="button"
          disabled={!customEmoji.trim()}
          onClick={() => onSelect({ emoji: customEmoji.trim() })}
          className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-bold text-white disabled:opacity-40 dark:bg-slate-700"
        >
          Nehmen
        </button>
      </div>
    </div>
  );
}
