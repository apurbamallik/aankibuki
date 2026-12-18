import { useEffect, useState } from 'react';
import { safeLocalGet, safeLocalSet } from './safeStorage';

export interface HotkeyBindings {
  pencil: string;
  brush: string;
  fill: string;
  undo: string;
  clear: string;
  swap: string;
}

export interface GamePreferences {
  volume: number;
  hotkeys: HotkeyBindings;
  mobileChatInputLayout: 'bottom' | 'top';
  pressureSensitivity: boolean;
  mobileChatBubbles: boolean;
}

export const DEFAULT_HOTKEYS: HotkeyBindings = {
  pencil: 'P',
  brush: 'B',
  fill: 'F',
  undo: 'U',
  clear: 'C',
  swap: 'S',
};

const DEFAULT_PREFS: GamePreferences = {
  volume: 100,
  hotkeys: { ...DEFAULT_HOTKEYS },
  mobileChatInputLayout: 'bottom',
  pressureSensitivity: true,
  mobileChatBubbles: true,
};

const STORAGE_KEY = 'aankibuki_game_prefs_v1';
const listeners = new Set<() => void>();

function readStoredPrefs(): GamePreferences {
  try {
    const raw = safeLocalGet(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS, hotkeys: { ...DEFAULT_HOTKEYS } };
    const parsed = JSON.parse(raw) as Partial<GamePreferences>;
    return {
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(100, parsed.volume)) : 100,
      hotkeys: {
        pencil: normalizeHotkey(parsed.hotkeys?.pencil, DEFAULT_HOTKEYS.pencil),
        brush: normalizeHotkey(parsed.hotkeys?.brush, DEFAULT_HOTKEYS.brush),
        fill: normalizeHotkey(parsed.hotkeys?.fill, DEFAULT_HOTKEYS.fill),
        undo: normalizeHotkey(parsed.hotkeys?.undo, DEFAULT_HOTKEYS.undo),
        clear: normalizeHotkey(parsed.hotkeys?.clear, DEFAULT_HOTKEYS.clear),
        swap: normalizeHotkey(parsed.hotkeys?.swap, DEFAULT_HOTKEYS.swap),
      },
      mobileChatInputLayout: parsed.mobileChatInputLayout === 'top' ? 'top' : 'bottom',
      pressureSensitivity: parsed.pressureSensitivity !== false,
      mobileChatBubbles: parsed.mobileChatBubbles !== false,
    };
  } catch {
    return { ...DEFAULT_PREFS, hotkeys: { ...DEFAULT_HOTKEYS } };
  }
}

function normalizeHotkey(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().toUpperCase().slice(0, 1);
  return trimmed || fallback;
}

let currentPrefs: GamePreferences = readStoredPrefs();

export function getGamePreferences(): GamePreferences {
  return currentPrefs;
}

export function updateGamePreferences(patch: Partial<GamePreferences>): GamePreferences {
  currentPrefs = {
    ...currentPrefs,
    ...patch,
    hotkeys: patch.hotkeys ? { ...currentPrefs.hotkeys, ...patch.hotkeys } : currentPrefs.hotkeys,
  };
  safeLocalSet(STORAGE_KEY, JSON.stringify(currentPrefs));
  for (const fn of listeners) fn();
  return currentPrefs;
}

export function resetHotkeys(): GamePreferences {
  return updateGamePreferences({ hotkeys: { ...DEFAULT_HOTKEYS } });
}

export function useGamePreferences(): [GamePreferences, (patch: Partial<GamePreferences>) => void] {
  const [prefs, setPrefs] = useState<GamePreferences>(() => currentPrefs);

  useEffect(() => {
    const sync = () => setPrefs(currentPrefs);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return [prefs, (patch) => updateGamePreferences(patch)];
}
