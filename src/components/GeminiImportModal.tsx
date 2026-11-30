import { Check, Loader2, Mic, MicOff, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { parseWithGemini } from '../services/gemini/geminiParser';
import type { Category, GeminiConfig, ParsedItem, ShoppingList } from '../types/shopping';
import { parseSharedText } from '../utils/importCodec';
import { formatQuantityLabel } from '../utils/voiceParser';

interface GeminiImportModalProps {
  initialItems: ParsedItem[] | null;
  categories: Category[];
  lists: ShoppingList[];
  activeListId: string;
  geminiConfig: GeminiConfig;
  customIcons: Record<string, string>;
  onImport: (items: ParsedItem[], targetListId: string) => void;
  onOpenGeminiSettings: () => void;
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  'Spaghetti Bolognese für 4 Personen',
  '2 kg Kartoffeln, 6 Äpfel, Hafermilch und Gouda',
  'Zutaten für Pfannkuchen',
];

export function GeminiImportModal({
  initialItems,
  categories,
  lists,
  activeListId,
  geminiConfig,
  customIcons,
  onImport,
  onOpenGeminiSettings,
  onClose,
}: GeminiImportModalProps) {
  const [promptText, setPromptText] = useState('');
  const [targetListId, setTargetListId] = useState(activeListId);
  const [previewItems, setPreviewItems] = useState<Array<ParsedItem & { selected: boolean }>>(() =>
    (initialItems ?? []).map((it) => ({ ...it, selected: true })),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialItems && initialItems.length > 0) {
      setPreviewItems(initialItems.map((it) => ({ ...it, selected: true })));
    }
  }, [initialItems]);

  const voice = useVoiceInput((transcript) => {
    setPromptText((prev) => (prev ? `${prev}, ${transcript}` : transcript));
  });

  const handleAnalyze = async (useAi: boolean) => {
    const clean = promptText.trim();
    if (!clean) return;
    setError(null);

    if (useAi && geminiConfig.apiKey.trim()) {
      setLoading(true);
      try {
        const items = await parseWithGemini(clean, categories, geminiConfig, customIcons);
        setPreviewItems(items.map((it) => ({ ...it, selected: true })));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gemini-Anfrage fehlgeschlagen.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Lokaler Fallback (ohne API-Key oder bei Text-Paste aus der Gemini-App)
    const localItems = parseSharedText(clean, customIcons);
    if (localItems.length === 0) {
      setError('Keine Artikel erkannt. Bitte Zutaten durch Komma oder Zeilenumbruch trennen.');
      return;
    }
    setPreviewItems(localItems.map((it) => ({ ...it, selected: true })));
  };

  const selectedCount = previewItems.filter((i) => i.selected).length;
  const activeLists = lists.filter((l) => !l.deletedAt);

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
                Gemini & Smart-Import
              </h2>
              <p className="text-[11px] text-slate-500">
                Gericht wünschen, Zutaten einfügen oder diktieren
              </p>
            </div>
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

        {/* Eingabe-Bereich */}
        <div className="space-y-2.5">
          <div className="relative">
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={3}
              placeholder="z. B. „Zutaten für Thai-Curry für 4 Personen“ oder kopierte Liste aus der Gemini-App einfügen..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 pr-11 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => (voice.isListening ? voice.stop() : voice.start())}
              aria-label="Per Sprache diktieren"
              className={`absolute right-2.5 bottom-2.5 flex h-8 w-8 items-center justify-center rounded-xl transition ${
                voice.isListening
                  ? 'animate-pulse bg-rose-600 text-white'
                  : 'bg-white text-slate-600 shadow-xs dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              {voice.isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setPromptText(ex)}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {ex}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {geminiConfig.apiKey.trim() ? (
              <button
                type="button"
                disabled={loading || !promptText.trim()}
                onClick={() => void handleAnalyze(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Mit Gemini zerlegen
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenGeminiSettings}
                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Gemini-Key einrichten (0 €)
              </button>
            )}

            <button
              type="button"
              disabled={!promptText.trim()}
              onClick={() => void handleAnalyze(false)}
              className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-xs font-bold text-slate-700 disabled:opacity-40 dark:bg-slate-800 dark:text-slate-200"
            >
              Lokal erkennen
            </button>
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
                Erkannte Artikel ({selectedCount}/{previewItems.length})
              </span>
              <select
                value={targetListId}
                onChange={(e) => setTargetListId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              >
                {activeLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    Liste: {l.icon} {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {previewItems.map((item, idx) => {
                const cat = categories.find((c) => c.id === item.categoryId);
                return (
                  <label
                    key={`${item.name}-${idx}`}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 transition ${
                      item.selected
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                        : 'border-slate-200 bg-slate-50 opacity-50 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() =>
                        setPreviewItems((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, selected: !p.selected } : p)),
                        )
                      }
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                    <span className="text-2xl leading-none">{item.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {cat?.name ?? 'Sonstiges'}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                    <span className="rounded-lg bg-white px-2 py-0.5 text-xs font-bold text-slate-800 shadow-2xs dark:bg-slate-800 dark:text-slate-100">
                      {formatQuantityLabel(item.quantity, item.unit)}
                    </span>
                  </label>
                );
              })}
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
