import { Route } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { RouteLearningState, RouteSuggestion, ShoppingList } from '../types/shopping';
import { computeRouteSuggestion } from '../utils/routeLearning';

interface RouteSettingsTabProps {
  lists: ShoppingList[];
  activeListId?: string;
  routeLearning: RouteLearningState;
  onSetEnabled: (enabled: boolean) => void;
  onApply: (listId: string, suggestion: RouteSuggestion) => void;
  onClear: (listId: string) => void;
}

export function RouteSettingsTab({
  lists,
  activeListId,
  routeLearning,
  onSetEnabled,
  onApply,
  onClear,
}: RouteSettingsTabProps) {
  const activeLists = useMemo(() => lists.filter((l) => !l.deletedAt), [lists]);
  const [listId, setListId] = useState(
    () => activeLists.find((l) => l.id === activeListId)?.id ?? activeLists[0]?.id ?? '',
  );
  const [applied, setApplied] = useState(false);

  const list = activeLists.find((l) => l.id === listId);
  const samples = routeLearning.samplesByList[listId] ?? [];

  // Bewusst OHNE dismissedSignature: In den Einstellungen sehe ich immer den aktuellen Stand.
  const suggestion = useMemo(
    () => (list ? computeRouteSuggestion(list.categories, samples) : null),
    [list, samples],
  );

  const currentOrder = useMemo(
    () =>
      (list?.categories ?? [])
        .filter((c) => !c.deletedAt)
        .sort((a, b) => a.order - b.order),
    [list],
  );

  const enabled = routeLearning.enabled !== false;

  return (
    <div className="space-y-3.5">
      <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
        <div>
          <div className="text-sm font-semibold">Laufweg im Hintergrund mitlernen</div>
          <div className="text-[11px] text-slate-500">
            Korbly merkt sich still, in welcher Reihenfolge du abhakst. Keine Pop-ups beim
            Einkaufen.
          </div>
        </div>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onSetEnabled(e.target.checked)}
          className="h-4.5 w-4.5 accent-indigo-600"
        />
      </label>

      {activeLists.length > 1 && (
        <select
          value={listId}
          onChange={(e) => {
            setListId(e.target.value);
            setApplied(false);
          }}
          aria-label="Liste für Laufweg"
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
        >
          {activeLists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.icon} {l.name}
            </option>
          ))}
        </select>
      )}

      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs dark:border-indigo-900/70 dark:bg-indigo-950/30">
        <div className="mb-2 flex items-center gap-1.5 font-bold text-indigo-900 dark:text-indigo-200">
          <Route className="h-4 w-4" />
          {samples.length} Einkäufe ausgewertet
        </div>

        <div className="text-[11px] font-semibold text-slate-500">Aktuelle Route</div>
        <div className="mb-2 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          {currentOrder.map((c, idx) => (
            <span key={c.id} className="inline-flex items-center gap-0.5">
              {idx > 0 && <span className="text-slate-400">→</span>}
              <span>{c.icon}</span>
              <span>{c.name}</span>
            </span>
          ))}
        </div>

        {suggestion ? (
          <>
            <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              Optimale Route ({suggestion.changedCount} Abteilungen verschoben)
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-indigo-900 dark:text-indigo-200">
              {suggestion.previewCategories.map((c, idx) => (
                <span key={c.id} className="inline-flex items-center gap-0.5">
                  {idx > 0 && <span className="text-indigo-400">→</span>}
                  <span>{c.icon}</span>
                  <span>{c.name}</span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onApply(listId, suggestion);
                setApplied(true);
              }}
              className="mt-3 w-full rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white active:scale-95"
            >
              Optimale Route übernehmen
            </button>
          </>
        ) : (
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            {applied
              ? '✓ Route angepasst.'
              : samples.length < 2
                ? 'Noch zu wenig Daten – nach ein bis zwei weiteren Einkäufen gibt es eine Empfehlung.'
                : 'Deine aktuelle Route entspricht bereits deinem Laufweg.'}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={samples.length === 0}
        onClick={() => {
          onClear(listId);
          setApplied(false);
        }}
        className="w-full rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
      >
        Lerndaten dieser Liste zurücksetzen
      </button>
    </div>
  );
}
