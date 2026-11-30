import {
  Cloud,
  Copy,
  Download,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { createSyncRoom } from '../services/sync/cloudflareSync';
import type {
  GeminiConfig,
  ShopLayout,
  ShoppingList,
  SyncConfig,
  ThemeMode,
} from '../types/shopping';

interface SettingsModalProps {
  initialTab?: 'general' | 'gemini' | 'sync';
  theme: ThemeMode;
  shopLayout: ShopLayout;
  wakeLockEnabled: boolean;
  geminiConfig: GeminiConfig;
  syncConfig: SyncConfig;
  lists: ShoppingList[];
  onSetTheme: (theme: ThemeMode) => void;
  onSetShopLayout: (layout: ShopLayout) => void;
  onSetWakeLock: (val: boolean) => void;
  onSetGeminiConfig: (patch: Partial<GeminiConfig>) => void;
  onSetSyncConfig: (patch: Partial<SyncConfig>) => void;
  onSyncNow: () => Promise<void>;
  onExportJson: () => string;
  onImportJson: (json: string) => boolean;
  onClose: () => void;
}

export function SettingsModal({
  initialTab = 'general',
  theme,
  shopLayout,
  wakeLockEnabled,
  geminiConfig,
  syncConfig,
  lists,
  onSetTheme,
  onSetShopLayout,
  onSetWakeLock,
  onSetGeminiConfig,
  onSetSyncConfig,
  onSyncNow,
  onExportJson,
  onImportJson,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'gemini' | 'sync'>(initialTab);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const appBaseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://<user>.github.io/korbly/';

  const roomShareUrl =
    syncConfig.roomCode && syncConfig.token
      ? `${appBaseUrl}?room=${encodeURIComponent(syncConfig.roomCode)}&token=${encodeURIComponent(syncConfig.token)}${syncConfig.workerUrl ? `&worker=${encodeURIComponent(syncConfig.workerUrl)}` : ''}`
      : '';

  useEffect(() => {
    if (!roomShareUrl) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(roomShareUrl, { width: 160, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [roomShareUrl]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(`${label} kopiert!`);
      window.setTimeout(() => setCopiedMsg(null), 2200);
    } catch {
      setCopiedMsg('Kopieren fehlgeschlagen');
    }
  };

  const gemSystemPrompt = `Du bist mein persönlicher Einkaufslisten-Assistent für die App Korbly.
Wenn ich dir ein Gericht, ein Rezept oder einzelne Lebensmittel nenne, extrahiere alle benötigten Zutaten (aufgerundet auf sinnvolle Supermarkt-Einheiten) und gib mir am Ende IMMER einen klickbaren Link im exakt folgenden Format aus:

[Zutaten in Korbly öffnen](${appBaseUrl}?import=<URL_ENCODED_LIST>)

Dabei ist <URL_ENCODED_LIST> eine kommagetrennte deutsche Liste (z. B. "500 g Hackfleisch, 2 Zwiebeln, 1 Dose Passierte Tomaten") sauber URL-encodiert. Liste die Zutaten zusätzlich kurz als Checkliste auf.`;

  const handleCreateRoom = async () => {
    if (!syncConfig.workerUrl.trim()) {
      setSyncError('Bitte zuerst deine Cloudflare-Worker-URL eintragen.');
      return;
    }
    setRoomBusy(true);
    setSyncError(null);
    try {
      const created = await createSyncRoom(syncConfig.workerUrl, lists);
      onSetSyncConfig({
        enabled: true,
        roomCode: created.code,
        token: created.token,
        lastVersion: created.version,
        lastSyncedAt: Date.now(),
      });
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Fehler beim Erstellen');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleDownloadBackup = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `korbly-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const ok = onImportJson(reader.result);
        setCopiedMsg(ok ? 'Backup importiert!' : 'Ungültige Backup-Datei');
      }
    };
    reader.readAsText(file);
  };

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
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Einstellungen
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'general'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500'
            }`}
          >
            Allgemein
          </button>
          <button
            type="button"
            onClick={() => setTab('gemini')}
            className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'gemini'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-indigo-300'
                : 'text-slate-500'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Gemini
          </button>
          <button
            type="button"
            onClick={() => setTab('sync')}
            className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'sync'
                ? 'bg-white text-emerald-600 shadow-xs dark:bg-slate-700 dark:text-emerald-300'
                : 'text-slate-500'
            }`}
          >
            <Cloud className="h-3.5 w-3.5" />
            Sync & MCP
          </button>
        </div>

        {copiedMsg && (
          <div className="mb-3 rounded-xl bg-emerald-50 px-3 py-1.5 text-center text-xs font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            {copiedMsg}
          </div>
        )}

        {/* Tab Allgemein */}
        {tab === 'general' && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-500">Farbschema</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['system', 'light', 'dark'] as ThemeMode[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onSetTheme(t)}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      theme === t
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {t === 'system' ? 'System' : t === 'light' ? 'Hell' : 'Dunkel'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-500">
                Standard-Ansicht im Einkaufsmodus
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['grid-3', '3-Spalten'],
                    ['grid-2', '2-Spalten'],
                    ['compact-list', 'Liste'],
                  ] as Array<[ShopLayout, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onSetShopLayout(val)}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      shopLayout === val
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <div className="text-sm font-semibold">Bildschirm beim Einkaufen anlassen</div>
                <div className="text-[11px] text-slate-500">
                  Verhindert Display-Sperre im Supermarkt (Wake Lock)
                </div>
              </div>
              <input
                type="checkbox"
                checked={wakeLockEnabled}
                onChange={(e) => onSetWakeLock(e.target.checked)}
                className="h-4.5 w-4.5 accent-emerald-600"
              />
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <Download className="h-4 w-4" />
                Backup speichern
              </button>
              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 dark:border-slate-700 dark:text-slate-200">
                <Upload className="h-4 w-4" />
                Backup laden
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleUploadBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}

        {/* Tab Gemini */}
        {tab === 'gemini' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-indigo-50/70 p-3 text-xs text-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
              Dein API-Key aus <strong>Google AI Studio</strong> (kostenloser Free Tier) bleibt
              ausschließlich lokal auf deinem Gerät gespeichert.
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Google AI Studio API-Key
              </label>
              <input
                type="password"
                value={geminiConfig.apiKey}
                onChange={(e) => onSetGeminiConfig({ apiKey: e.target.value })}
                placeholder="AIza..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">Gemini-Modell</label>
              <input
                type="text"
                value={geminiConfig.model}
                onChange={(e) => onSetGeminiConfig({ model: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <label className="flex items-center justify-between rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <div className="text-sm font-semibold">Gemini auch bei Spracheingabe nutzen</div>
                <div className="text-[11px] text-slate-500">
                  Versteht auch komplexe Sätze & Rezeptwünsche beim Diktieren
                </div>
              </div>
              <input
                type="checkbox"
                checked={geminiConfig.useForVoice}
                onChange={(e) => onSetGeminiConfig({ useForVoice: e.target.checked })}
                className="h-4.5 w-4.5 accent-indigo-600"
              />
            </label>

            <div className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 text-xs font-bold text-slate-800 dark:text-slate-100">
                Für deine Gemini-App („Custom Gem“)
              </div>
              <p className="mb-2 text-[11px] text-slate-500">
                Kopiere diese Anleitung in ein neues Gem in der Gemini-App, um Zutaten mit 1 Klick
                auf deine Liste zu schicken:
              </p>
              <button
                type="button"
                onClick={() => void copyText(gemSystemPrompt, 'Gem-Anweisung')}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white"
              >
                <Copy className="h-3.5 w-3.5" />
                Gem-Anweisung kopieren
              </button>
            </div>
          </div>
        )}

        {/* Tab Sync & MCP */}
        {tab === 'sync' && (
          <div className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Cloudflare Worker URL (0 € Backend)
              </label>
              <input
                type="url"
                value={syncConfig.workerUrl}
                onChange={(e) => onSetSyncConfig({ workerUrl: e.target.value })}
                placeholder="https://korbly-sync.<dein-name>.workers.dev"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Raum-Code</label>
                <input
                  type="text"
                  value={syncConfig.roomCode}
                  onChange={(e) => onSetSyncConfig({ roomCode: e.target.value.toUpperCase() })}
                  placeholder="ABC-123"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono uppercase dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Token</label>
                <input
                  type="password"
                  value={syncConfig.token}
                  onChange={(e) => onSetSyncConfig({ token: e.target.value })}
                  placeholder="Geheimer Schlüssel"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {syncError && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {syncError}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={roomBusy}
                onClick={() => void handleCreateRoom()}
                className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {roomBusy ? 'Erstelle...' : 'Neuen Sync-Raum starten'}
              </button>
              <button
                type="button"
                onClick={() => onSetSyncConfig({ enabled: !syncConfig.enabled })}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                  syncConfig.enabled
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {syncConfig.enabled ? 'Sync Aktiv' : 'Sync Aus'}
              </button>
              {syncConfig.enabled && (
                <button
                  type="button"
                  onClick={() => void onSyncNow()}
                  aria-label="Jetzt synchronisieren"
                  className="rounded-xl bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              )}
            </div>

            {roomShareUrl && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center gap-3">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="Sync QR-Code"
                      className="h-24 w-24 rounded-xl bg-white p-1"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Mit Familie / Zweitgerät teilen
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(roomShareUrl, 'Einladungs-Link')}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Sync-Link kopieren
                    </button>
                    {syncConfig.workerUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            `${syncConfig.workerUrl.replace(/\/+$/, '')}/mcp`,
                            'MCP-URL',
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      >
                        <Copy className="h-3 w-3" />
                        Remote-MCP URL (/mcp)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
