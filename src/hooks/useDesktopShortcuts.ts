import { useEffect } from 'react';
import { isTauriDesktop } from '../services/desktop/tauriBridge';
import type { AppMode } from '../types/shopping';

interface UseDesktopShortcutsOptions {
  hasUndo: boolean;
  onChangeMode: (mode: AppMode) => void;
  onFocusInput: () => void;
  onUndo: () => void;
  onSyncNow: () => void;
  onOpenSettings: () => void;
  onEscape: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function useDesktopShortcuts({
  hasUndo,
  onChangeMode,
  onFocusInput,
  onUndo,
  onSyncNow,
  onOpenSettings,
  onEscape,
}: UseDesktopShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (e.key === 'Escape') {
        onEscape();
        return;
      }

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onChangeMode('edit');
        window.setTimeout(() => onFocusInput(), 0);
        return;
      }

      if (mod && e.key === '1') {
        e.preventDefault();
        onChangeMode('edit');
        return;
      }

      if (mod && e.key === '2') {
        e.preventDefault();
        onChangeMode('shop');
        return;
      }

      if (mod && e.key === ',') {
        e.preventDefault();
        onOpenSettings();
        return;
      }

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !isEditableTarget(e.target)) {
        if (hasUndo) {
          e.preventDefault();
          onUndo();
        }
        return;
      }

      if (isTauriDesktop() && ((mod && e.key.toLowerCase() === 'r') || e.key === 'F5')) {
        e.preventDefault();
        onSyncNow();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasUndo, onChangeMode, onEscape, onFocusInput, onOpenSettings, onSyncNow, onUndo]);
}
