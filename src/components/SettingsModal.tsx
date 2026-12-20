import { Capacitor } from '@capacitor/core';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Download,
  Link2,
  Plus,
  RefreshCw,
  Sparkles,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { APP_CONFIG } from '../config/app';
import type { AppUpdaterState } from '../hooks/useAppUpdater';
import type { JoinRoomResult, SyncStatus } from '../hooks/useAutoSync';
import { createSyncRoom } from '../services/sync/cloudflareSync';
import type {
  GeminiConfig,
  InputBarPosition,
  RouteLearningState,
  RouteSuggestion,
  ShopLayout,
  ShoppingList,
  SyncConfig,
  ThemeMode,
} from '../types/shopping';
import { buildRoomShareUrl, parseSyncInvite, type SyncInvite } from '../utils/syncLink';
import { QrScannerModal } from './QrScannerModal';
import { RouteSettingsTab } from './RouteSettingsTab';

type SettingsTabId = 'general' | 'route' | 'gemini' | 'sync';

interface SettingsModalProps {
  initialTab?: SettingsTabId;
  routeLearning?: RouteLearningState;
  activeListId?: string;
  onSetRouteLearningEnabled?: (enabled: boolean) => void;
  onApplyLearnedRoute?: (listId: string, suggestion: RouteSuggestion) => void;
  onClearRouteSamples?: (listId: string) => void;
  theme: ThemeMode;
  shopLayout: ShopLayout;
  inputBarPosition: InputBarPosition;
  wakeLockEnabled: boolean;
  autoUpdateEnabled: boolean;
  updater: AppUpdaterState;
  customPantryStaples: string[];
  geminiConfig: GeminiConfig;
  syncConfig: SyncConfig;
  syncStatus: SyncStatus;
  syncLastError: string | null;
  lists: ShoppingList[];
  onSetTheme: (theme: ThemeMode) => void;
  onSetShopLayout: (layout: ShopLayout) => void;
  onSetInputBarPosition: (position: InputBarPosition) => void;
  onSetWakeLock: (val: boolean) => void;
  onSetAutoUpdate: (val: boolean) => void;
  onAddPantryStaple: (name: string) => void;
  onRemovePantryStaple: (name: string) => void;
  onSetGeminiConfig: (patch: Partial<GeminiConfig>) => void;
  onSetSyncConfig: (patch: Partial<SyncConfig>) => void;
  onJoinRoom: (invite: SyncInvite) => Promise<JoinRoomResult>;
  onSyncNow: () => Promise<void>;
  onExportJson: () => string;
  onImportJson: (json: string) => boolean;
  onClose: () => void;
}

export function SettingsModal({
  initialTab = 'general',
  routeLearning,
  activeListId,
  onSetRouteLearningEnabled,
  onApplyLearnedRoute,
  onClearRouteSamples,
  theme,
  shopLayout,
  inputBarPosition,
  wakeLockEnabled,
  autoUpdateEnabled,
  updater,
  customPantryStaples,
  geminiConfig,
  syncConfig,
  syncStatus,
  syncLastError,
  lists,
  onSetTheme,
  onSetShopLayout,
  onSetInputBarPosition,
  onSetWakeLock,
  onSetAutoUpdate,
  onAddPantryStaple,
  onRemovePantryStaple,
  onSetGeminiConfig,
  onSetSyncConfig,
  onJoinRoom,
  onSyncNow,
  onExportJson,
  onImportJson,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrTarget, setQrTarget] = useState<'app' | 'web'>(() => {
    try {
      return Capacitor.isNativePlatform() ? 'app' : 'web';
    } catch {
      return 'web';
    }
  });
  const [scannerOpen, setScannerOpen] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [showAdvancedSync, setShowAdvancedSync] = useState(false);
  const [newStaple, setNewStaple] = useState('');

  const workerUrlEffective = syncConfig.workerUrl.trim() || APP_CONFIG.defaultWorkerUrl;
  const roomShareUrl = buildRoomShareUrl(
    {
      roomCode: syncConfig.roomCode,
      token: syncConfig.token,
      workerUrl: workerUrlEffective,
    },
    qrTarget,
  );
  const webShareUrl = buildRoomShareUrl(
    {
      roomCode: syncConfig.roomCode,
      token: syncConfig.token,
      workerUrl: workerUrlEffective,
    },
    'web',
  );

  useEffect(() => {
    if (!roomShareUrl) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(roomShareUrl, { width: 180, margin: 1 })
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

[Zutaten in Korbly öffnen](${APP_CONFIG.publicWebUrl}?import=<URL_ENCODED_LIST>)

Dabei ist <URL_ENCODED_LIST> eine kommagetrennte deutsche Liste (z. B. "500 g Hackfleisch, 2 Zwiebeln, 1 Dose Passierte Tomaten") sauber URL-encodiert. Liste die Zutaten zusätzlich kurz als Checkliste auf.`;

  const handleCreateRoom = async () => {
    setRoomBusy(true);
    setSyncError(null);
    setSyncSuccessMsg(null);
    try {
      const created = await createSyncRoom(workerUrlEffective, lists);
      onSetSyncConfig({
        enabled: true,
        workerUrl: workerUrlEffective,
        roomCode: created.code,
        token: created.token,
        lastVersion: created.version,
        lastSyncedAt: Date.now(),
      });
      setSyncSuccessMsg(`Sync-Raum ${created.code} erstellt! QR-Code jetzt auf dem 2. Gerät scannen.`);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Fehler beim Erstellen');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleConnectInvite = async (invite: SyncInvite | null) => {
    if (!invite) {
      setSyncError('Ungültiger Link oder Token. Bitte Einladungs-Link oder QR-Code verwenden.');
      return;
    }
    setRoomBusy(true);
    setSyncError(null);
    setSyncSuccessMsg(null);
    const res = await onJoinRoom(invite);
    setRoomBusy(false);
    if (res.ok) {
      setInviteInput('');
      setSyncSuccessMsg(
        `Verbunden mit Raum ${invite.roomCode} (${res.itemCount ?? 0} offene Artikel geladen)!`,
      );
    } else {
      setSyncError(res.error ?? 'Verbindung fehlgeschlagen');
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

  const isConnected = Boolean(syncConfig.enabled && syncConfig.roomCode && syncConfig.token);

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
        <div className="mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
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
            onClick={() => setTab('route')}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'route'
                ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-700 dark:text-indigo-300'
                : 'text-slate-500'
            }`}
          >
            Laufweg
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

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-500">
                Position der Eingabeleiste (Eintragen)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['top', 'Oben (Standard)'],
                    ['bottom', 'Unten'],
                  ] as Array<[InputBarPosition, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onSetInputBarPosition(val)}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      inputBarPosition === val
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

            {/* Eigene Vorrats-Basics */}
            <div className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 text-xs font-bold text-slate-800 dark:text-slate-100">
                Eigene Vorrats-Basics (beim Liste-Einfügen weglassen)
              </div>
              <p className="mb-2 text-[11px] text-slate-500">
                Salz, Pfeffer, Gewürze, Brühe, Öl & Essig werden automatisch ignoriert. Ergänze hier
                weitere Dinge, die du immer zu Hause hast:
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newStaple.trim()) return;
                  onAddPantryStaple(newStaple.trim());
                  setNewStaple('');
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={newStaple}
                  onChange={(e) => setNewStaple(e.target.value)}
                  placeholder="z. B. Senf, Paniermehl..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white dark:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Hinzufügen
                </button>
              </form>
              {customPantryStaples.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {customPantryStaples.map((st) => (
                    <span
                      key={st}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {st}
                      <button
                        type="button"
                        onClick={() => onRemovePantryStaple(st)}
                        aria-label={`${st} entfernen`}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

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

            {/* App-Version & Automatische GitHub-Updates */}
            <div className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    App-Version & Automatische Updates
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Installiert:{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      v{updater.currentVersion}
                    </strong>
                    {updater.desktopRuntimeLabel ? ` · ${updater.desktopRuntimeLabel}` : ''}
                    {updater.lastCheckedAt
                      ? ` · Geprüft: ${new Date(updater.lastCheckedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={updater.status === 'checking' || updater.status === 'downloading'}
                  onClick={() => void updater.checkForUpdates({ manual: true })}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${updater.status === 'checking' ? 'animate-spin' : ''}`}
                  />
                  Nach Updates suchen
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl bg-slate-50 px-2.5 py-2 dark:bg-slate-800/60">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Automatisch über GitHub Releases aktualisieren
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Lädt neue Versionen automatisch herunter & spielt Web-Updates sofort ein
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoUpdateEnabled}
                  onChange={(e) => onSetAutoUpdate(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-emerald-600"
                />
              </label>

              {updater.status !== 'idle' && (
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span
                    className={
                      updater.status === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    {updater.status === 'checking' && 'Prüfe GitHub Releases...'}
                    {updater.status === 'up-to-date' && `Korbly v${updater.currentVersion} ist auf dem neuesten Stand.`}
                    {updater.status === 'available' && `Neue Version v${updater.latestVersion} verfügbar!`}
                    {updater.status === 'downloading' && `Lade v${updater.latestVersion} (${updater.progressPercent} %)...`}
                    {updater.status === 'applying' && 'Update wird aktiviert...'}
                    {updater.status === 'ready-apk' && `APK v${updater.latestVersion} bereit zur Installation.`}
                    {updater.status === 'permission-required' && 'Bitte „Apps aus dieser Quelle“ erlauben.'}
                    {updater.status === 'pwa-updating' && 'Neue Web-App-Version bereit.'}
                    {updater.status === 'error' && (updater.error ?? 'Update-Prüfung fehlgeschlagen')}
                  </span>

                  {(updater.status === 'available' || updater.status === 'ready-apk' || updater.status === 'pwa-updating') && (
                    <button
                      type="button"
                      onClick={() => void updater.triggerInstall()}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Installieren
                    </button>
                  )}
                  {updater.status === 'permission-required' && (
                    <button
                      type="button"
                      onClick={() => void updater.openInstallSettings()}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Erlauben
                    </button>
                  )}
                </div>
              )}
            </div>

            <p className="px-1 text-center text-[10px] text-slate-400">
              Symbole: Fluent Emoji Flat (MIT), Iconito Free Food (MIT) &amp; Icons by{' '}
              <a
                href="https://foodiconpack.com"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-slate-600"
              >
                Food Icon Pack
              </a>{' '}
              (CC BY 4.0)
            </p>
          </div>
        )}

        {/* Tab Laufweg */}
        {tab === 'route' && routeLearning && onSetRouteLearningEnabled && onApplyLearnedRoute && onClearRouteSamples && (
          <RouteSettingsTab
            lists={lists}
            activeListId={activeListId}
            routeLearning={routeLearning}
            onSetEnabled={onSetRouteLearningEnabled}
            onApply={onApplyLearnedRoute}
            onClear={onClearRouteSamples}
          />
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

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-500">
                Position der Eingabeleiste (Eintragen)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['top', 'Oben (Standard)'],
                    ['bottom', 'Unten'],
                  ] as Array<[InputBarPosition, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onSetInputBarPosition(val)}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      inputBarPosition === val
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
            {/* Live-Statusanzeige */}
            <div
              className={`flex items-center justify-between rounded-2xl px-3 py-2 text-xs font-bold ${
                isConnected
                  ? syncStatus === 'error'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-200'
                    : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <span>
                {isConnected
                  ? syncStatus === 'error'
                    ? `Sync-Fehler (${syncLastError ?? 'Verbindung prüfen'})`
                    : syncStatus === 'syncing'
                      ? `Synchronisiere Raum ${syncConfig.roomCode}...`
                      : `🟢 Verbunden mit Raum ${syncConfig.roomCode}${syncConfig.lastVersion ? ` · v${syncConfig.lastVersion}` : ''}`
                  : 'Noch nicht synchronisiert (nur lokal auf diesem Gerät)'}
              </span>
              {isConnected && (
                <button
                  type="button"
                  onClick={() => void onSyncNow()}
                  aria-label="Jetzt synchronisieren"
                  className="rounded-lg bg-white/80 p-1.5 text-emerald-700 dark:bg-slate-800 dark:text-emerald-300"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>

            {syncSuccessMsg && (
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                ✓ {syncSuccessMsg}
              </div>
            )}
            {syncError && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {syncError}
              </div>
            )}

            {/* Gerät 1: Neuen Raum starten oder QR-Code teilen */}
            {!isConnected ? (
              <button
                type="button"
                disabled={roomBusy}
                onClick={() => void handleCreateRoom()}
                className="w-full rounded-2xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
              >
                {roomBusy ? 'Erstelle Sync-Raum...' : 'Neuen Sync-Raum auf diesem Gerät starten'}
              </button>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Zweitgerät verbinden (QR-Code)
                  </span>
                  <div className="flex rounded-lg bg-white p-0.5 text-[10px] font-bold shadow-2xs dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setQrTarget('app')}
                      className={`rounded-md px-2 py-1 ${
                        qrTarget === 'app'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      App (Android / PC)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrTarget('web')}
                      className={`rounded-md px-2 py-1 ${
                        qrTarget === 'web'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-500'
                      }`}
                    >
                      Browser / iPhone
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="Sync QR-Code"
                      className="h-28 w-28 shrink-0 rounded-xl bg-white p-1.5"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {qrTarget === 'app'
                        ? 'Öffnet die Korbly-App (Android & Windows) direkt — oder scanne ihn mit dem Smartphone über „QR-Code in der App scannen“.'
                        : 'Öffnet die Web-App direkt im Browser oder auf dem iPhone.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyText(webShareUrl, 'Einladungs-Link')}
                      className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Einladungs-Link kopieren
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(`${workerUrlEffective.replace(/\/+$/, '')}/mcp`, 'MCP-URL')
                      }
                      className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Copy className="h-3 w-3" />
                      Remote-MCP URL (/mcp)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Gerät 2: Bestehendem Raum beitreten (In-App Scanner oder Link einfügen) */}
            <div className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                Bestehendem Raum beitreten (Gerät 2)
              </div>

              <div className="mb-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white shadow-xs transition active:scale-[0.99] dark:bg-indigo-600"
                >
                  <Camera className="h-4 w-4" />
                  QR-Code scannen / Bild laden
                </button>
                <button
                  type="button"
                  disabled={roomBusy}
                  onClick={() => {
                    void navigator.clipboard
                      ?.readText()
                      .then((clip) => {
                        const text = clip.trim();
                        if (!text) {
                          setSyncError('Zwischenablage ist leer.');
                          return;
                        }
                        setInviteInput(text);
                        void handleConnectInvite(parseSyncInvite(text, workerUrlEffective));
                      })
                      .catch(() => {
                        setSyncError(
                          'Zwischenablage konnte nicht gelesen werden — bitte Link unten per Strg+V einfügen.',
                        );
                      });
                  }}
                  title="Einladungs-Link oder Token aus Zwischenablage einfügen und sofort verbinden"
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 active:scale-[0.99] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Einfügen
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleConnectInvite(parseSyncInvite(inviteInput, workerUrlEffective));
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="Oder Einladungs-Link / Token einfügen..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  disabled={roomBusy || !inviteInput.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Verbinden
                </button>
              </form>
            </div>

            {isConnected && (
              <button
                type="button"
                onClick={() => {
                  onSetSyncConfig({ enabled: false, roomCode: '', token: '', lastVersion: undefined });
                  setSyncSuccessMsg(null);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-50 py-2 text-xs font-bold text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
              >
                <Unlink className="h-3.5 w-3.5" />
                Sync auf diesem Gerät trennen
              </button>
            )}

            {/* Erweiterte Einstellungen eingeklappt */}
            <button
              type="button"
              onClick={() => setShowAdvancedSync((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold text-slate-400"
            >
              <span>Erweiterte Sync-Einstellungen (Worker-URL & Token)</span>
              {showAdvancedSync ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showAdvancedSync && (
              <div className="space-y-2 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-500">
                    Cloudflare Worker URL
                  </label>
                  <input
                    type="url"
                    value={syncConfig.workerUrl}
                    onChange={(e) => onSetSyncConfig({ workerUrl: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-500">Raum-Code</label>
                    <input
                      type="text"
                      value={syncConfig.roomCode}
                      onChange={(e) => onSetSyncConfig({ roomCode: e.target.value.toUpperCase() })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs uppercase dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-500">Token</label>
                    <input
                      type="password"
                      value={syncConfig.token}
                      onChange={(e) => onSetSyncConfig({ token: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {scannerOpen && (
        <QrScannerModal
          defaultWorkerUrl={workerUrlEffective}
          onDetected={(invite) => {
            setScannerOpen(false);
            void handleConnectInvite(invite);
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </div>
  );
}
