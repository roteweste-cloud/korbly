import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { parseWithGemini } from '../services/gemini/geminiParser';
import type { Category, GeminiConfig, ParsedItem, ShoppingList } from '../types/shopping';
import { parseSharedText } from '../utils/importCodec';
import { prepareRecipeItemsForShopping } from '../utils/packageRounding';
import { previewMergeWithList } from '../utils/quantityMerge';
import { formatQuantityLabel } from '../utils/voiceParser';
import { ItemVisual } from './ItemVisual';
import { QuantityBadge } from './QuantityBadge';

interface GeminiImportModalProps {
  initialItems: ParsedItem[] | null;
  categories: Category[];
  lists: ShoppingList[];
  activeListId: string;
  geminiConfig: GeminiConfig;
  customIcons: Record<string, string>;
  customCategories: Record<string, string>;
  customPantryStaples: string[];
  onImport: (items: ParsedItem[], targetListId: string) => void;
  onOpenGeminiSettings: () => void;
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  '80 ml Milch\n100 g Hackfleisch\n2 Zwiebeln\n1 Dose Passierte Tomaten\n500 g Spaghetti\n200 ml Wasser\n1 TL Paprika (edelsüß)\n1 EL Olivenöl\nSalz und Pfeffer',
  'Spaghetti Bolognese für 4 Personen',
];

type PreviewItem = ParsedItem & { selected: boolean };

function buildPreviewItems(
  rawItems: ParsedItem[],
  excludePantry: boolean,
  roundToPacks: boolean,
  prevSelectionMap?: Map<string, boolean>,
): PreviewItem[] {
  const prepared = prepareRecipeItemsForShopping(rawItems, {
    roundToRetailPacks: roundToPacks,
  });

  return prepared.map((it) => {
    const key = `${it.name.toLowerCase()}::${Boolean(it.isPantryStaple)}`;
    const defaultSelected = excludePantry ? !it.isPantryStaple : true;
    const prevSelected = prevSelectionMap?.get(key);
    return {
      ...it,
      selected:
        it.isPantryStaple && excludePantry
          ? prevSelected ?? false
          : prevSelected ?? defaultSelected,
    };
  });
}

export function GeminiImportModal({
  initialItems,
  categories,
  lists,
  activeListId,
  geminiConfig,
  customIcons,
  customCategories,
  customPantryStaples,
  onImport,
  onOpenGeminiSettings,
  onClose,
}: GeminiImportModalProps) {
  const [promptText, setPromptText] = useState('');
  const [targetListId, setTargetListId] = useState(activeListId);
  const [excludePantry, setExcludePantry] = useState(true);
  const [roundToPacks, setRoundToPacks] = useState(true);
  const [showSkipped, setShowSkipped] = useState(false);
  const [rawParsedItems, setRawParsedItems] = useState<ParsedItem[]>(() => initialItems ?? []);
  const [selectionOverrides, setSelectionOverrides] = useState<Map<string, boolean>>(
    () => new Map(),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialItems && initialItems.length > 0) {
      setRawParsedItems(initialItems);
      setSelectionOverrides(new Map());
    }
  }, [initialItems]);

  const previewItems = useMemo(
    () => buildPreviewItems(rawParsedItems, excludePantry, roundToPacks, selectionOverrides),
    [rawParsedItems, excludePantry, roundToPacks, selectionOverrides],
  );

  const activeLists = useMemo(() => lists.filter((l) => !l.deletedAt), [lists]);
  const targetListItems = useMemo(
    () => activeLists.find((l) => l.id === targetListId)?.items ?? [],
    [activeLists, targetListId],
  );

  const voice = useVoiceInput((transcript) => {
    setPromptText((prev) => (prev ? `${prev}\n${transcript}` : transcript));
  });

  const runLocalParse = (text: string) => {
    const clean = text.trim();
    if (!clean) {
      setRawParsedItems([]);
      setSelectionOverrides(new Map());
      return;
    }
    const localItems = parseSharedText(clean, {
      customIcons,
      customCategories,
      customPantryStaples,
    });
    if (localItems.length === 0) {
      setError('Keine Artikel erkannt. Bitte Zutaten durch Komma oder Zeilenumbruch trennen.');
      return;
    }
    setError(null);
    setRawParsedItems(localItems);
    setSelectionOverrides(new Map());
  };

  const handleAnalyze = async (useAi: boolean) => {
    const clean = promptText.trim();
    if (!clean) return;
    setError(null);

    if (useAi && geminiConfig.apiKey.trim()) {
      setLoading(true);
      try {
        const items = await parseWithGemini(
          clean,
          categories,
          geminiConfig,
          customIcons,
          customPantryStaples,
          customCategories,
        );
        setRawParsedItems(items);
        setSelectionOverrides(new Map());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gemini-Anfrage fehlgeschlagen.');
      } finally {
        setLoading(false);
      }
      return;
    }

    runLocalParse(clean);
  };

  const handlePasteClipboard = async () => {
    setError(null);
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setError('Die Zwischenablage ist aktuell leer.');
        return;
      }
      setPromptText(clip);
      runLocalParse(clip);
    } catch {
      setError('Direktes Einfügen blockiert — bitte einfach ins Textfeld lange drücken und „Einfügen“ wählen.');
    }
  };

  const handleToggleExcludePantry = (checked: boolean) => {
    setExcludePantry(checked);
    setSelectionOverrides(new Map());
  };

  const toggleItemSelection = (item: PreviewItem) => {
    const key = `${item.name.toLowerCase()}::${Boolean(item.isPantryStaple)}`;
    setSelectionOverrides((prev) => {
      const next = new Map(prev);
      next.set(key, !item.selected);
      return next;
    });
  };

  const regularItems = previewItems.filter((item) => !item.isPantryStaple || !excludePantry);
  const skippedPantryItems = previewItems.filter(
    (item) => Boolean(item.isPantryStaple) && excludePantry,
  );

  const selectedCount = previewItems.filter((i) => i.selected).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-pop-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Liste einfügen & Smart-Import
              </h2>
              <p className="text-[11px] text-slate-500">
                Rezepte einfügen, Vorrat filtern & auf Packungsgrößen runden
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Eingabe-Bereich */}
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handlePasteClipboard()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 py-2 text-xs font-bold text-indigo-700 transition active:scale-95 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <ClipboardPaste className="h-4 w-4" />
              Aus Zwischenablage einfügen & erkennen
            </button>
          </div>

          <div className="relative">
            <textarea
              value={promptText}
              onChange={(e) => {
                const val = e.target.value;
                setPromptText(val);
                if (val.includes('\n')) {
                  runLocalParse(val);
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text');
                if (pasted && pasted.trim()) {
                  window.setTimeout(() => runLocalParse(pasted), 0);
                }
              }}
              rows={4}
              placeholder={'Zutaten- oder Einkaufsliste hier einfügen...\nz. B.\n80 ml Milch\n100 g Hackfleisch\n200 ml Wasser\n1 TL Paprika (edelsüß)\nSalz und Pfeffer'}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 pr-11 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => (voice.isListening ? voice.stop() : voice.start())}
              aria-label="Per Sprache diktieren"
              className={`absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-xl transition ${
                voice.isListening
                  ? 'animate-pulse bg-rose-600 text-white'
                  : 'bg-white text-slate-700 shadow-xs ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-600'
              }`}
            >
              {voice.isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          </div>

          {/* Vorrats-Filter & Supermarkt-Rundung */}
          <div className="space-y-1.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Vorrats-Basics konsequent weglassen
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Wasser, Salz, Pfeffer, Gewürze, Brühe, Öl & Essig automatisch aussortieren
                </div>
              </div>
              <input
                type="checkbox"
                checked={excludePantry}
                onChange={(e) => handleToggleExcludePantry(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded accent-emerald-600"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
              <div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Auf Supermarkt-Packungen runden
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  z. B. 80 ml Milch → 1 L, 100 g Hackfleisch → 500 g, 2 Eier → 6×
                </div>
              </div>
              <input
                type="checkbox"
                checked={roundToPacks}
                onChange={(e) => setRoundToPacks(e.target.checked)}
                className="h-4 w-4 shrink-0 rounded accent-emerald-600"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.map((ex, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setPromptText(ex);
                  if (ex.includes('\n')) runLocalParse(ex);
                }}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {i === 0 ? 'Beispiel: Rezept-Zutaten' : ex}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!promptText.trim()}
              onClick={() => void handleAnalyze(false)}
              className="flex-1 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-white disabled:opacity-40 dark:bg-slate-700"
            >
              Liste erkennen
            </button>

            {geminiConfig.apiKey.trim() ? (
              <button
                type="button"
                disabled={loading || !promptText.trim()}
                onClick={() => void handleAnalyze(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Mit Gemini
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenGeminiSettings}
                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Gemini-Key
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Vorschau-Liste */}
        {previewItems.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Zum Einkauf ({selectedCount} ausgewählt)
              </span>
              <select
                value={targetListId}
                onChange={(e) => setTargetListId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {activeLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    Liste: {l.icon} {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {regularItems.map((item, idx) => {
                const cat = categories.find((c) => c.id === item.categoryId);
                const mergeInfo = previewMergeWithList(targetListItems, item);
                return (
                  <label
                    key={`${item.name}-${idx}`}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 transition ${
                      item.selected
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                        : 'border-slate-200 bg-white opacity-55 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => toggleItemSelection(item)}
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                    <ItemVisual icon={item.icon} iconId={item.iconId} name={item.name} sizePx={26} className="text-2xl" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{cat?.name ?? 'Sonstiges'}</span>
                        {item.note && <span>· {item.note}</span>}
                        {item.roundedFrom && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Rezept: {item.roundedFrom}
                          </span>
                        )}
                        {mergeInfo && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.2 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                            + {formatQuantityLabel(mergeInfo.existingQuantity, mergeInfo.existingUnit)} auf Liste →{' '}
                            {formatQuantityLabel(mergeInfo.mergedQuantity, mergeInfo.mergedUnit)}
                          </span>
                        )}
                      </div>
                    </div>
                    <QuantityBadge quantity={item.quantity} unit={item.unit} size="md" />
                  </label>
                );
              })}

              {skippedPantryItems.length > 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-2 dark:border-slate-700 dark:bg-slate-800/40">
                  <button
                    type="button"
                    onClick={() => setShowSkipped((v) => !v)}
                    className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    <span className="truncate">
                      Ausgefiltert (Vorrat):{' '}
                      {skippedPantryItems.map((x) => x.name).join(', ')} (
                      {skippedPantryItems.length})
                    </span>
                    {showSkipped ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    )}
                  </button>

                  {showSkipped && (
                    <div className="mt-2 space-y-1">
                      {skippedPantryItems.map((item, idx) => (
                        <label
                          key={`skip-${item.name}-${idx}`}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() => toggleItemSelection(item)}
                            className="h-3.5 w-3.5 rounded accent-emerald-600"
                          />
                          <ItemVisual icon={item.icon} iconId={item.iconId} name={item.name} sizePx={18} />
                          <span className="flex-1 truncate font-medium text-slate-800 dark:text-slate-200">
                            {item.name}
                          </span>
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            {formatQuantityLabel(item.quantity, item.unit)}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => {
                onImport(
                  previewItems.filter((i) => i.selected),
                  targetListId,
                );
                onClose();
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              {selectedCount} Artikel auf die Liste packen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
