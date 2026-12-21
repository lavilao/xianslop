import type { SimulationState } from './simulation';
import { CONTINENT_HALF_WIDTH, WORLD_Z_MAX, WORLD_Z_MIN } from './worldData';

export const PROGRESS_STORAGE_KEY = 'soulstream_pilgrimage_progress_v1';

export interface SavedPilgrimageProgress {
  version: 1;
  x: number;
  z: number;
  elapsedSeconds: number;
  highestRealmReached: number;
  discoveredRelicIds: string[];
  discoveredClueIds: string[];
  discoveredSightingIds: string[];
  savedAtIso: string;
}

export function serializeProgress(state: SimulationState, nowIso = new Date().toISOString()): SavedPilgrimageProgress {
  return {
    version: 1,
    x: Number(state.x.toFixed(2)),
    z: Number(state.z.toFixed(2)),
    elapsedSeconds: Math.max(0, Math.round(state.elapsedSeconds)),
    highestRealmReached: Math.max(0, Math.min(4, Math.floor(state.highestRealmReached))),
    discoveredRelicIds: Array.from(new Set(state.discoveredRelicIds)),
    discoveredClueIds: Array.from(new Set(state.discoveredClueIds)),
    discoveredSightingIds: Array.from(new Set(state.discoveredSightingIds)),
    savedAtIso: nowIso,
  };
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((item) => typeof item === 'string');
}

export function parseSavedProgress(raw: string | null): SavedPilgrimageProgress | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<SavedPilgrimageProgress>;
    if (!data || data.version !== 1) return null;
    if (typeof data.x !== 'number' || !Number.isFinite(data.x)) return null;
    if (typeof data.z !== 'number' || !Number.isFinite(data.z)) return null;
    if (data.z > WORLD_Z_MAX + 10 || data.z < WORLD_Z_MIN - 10) return null;
    if (Math.abs(data.x) > CONTINENT_HALF_WIDTH + 25) return null;
    const elapsedSeconds =
      typeof data.elapsedSeconds === 'number' && Number.isFinite(data.elapsedSeconds)
        ? Math.max(0, data.elapsedSeconds)
        : 0;
    const highestRealmReached =
      typeof data.highestRealmReached === 'number' && Number.isFinite(data.highestRealmReached)
        ? Math.max(0, Math.min(4, Math.floor(data.highestRealmReached)))
        : 0;

    return {
      version: 1,
      x: data.x,
      z: data.z,
      elapsedSeconds,
      highestRealmReached,
      discoveredRelicIds: isStringArray(data.discoveredRelicIds) ? data.discoveredRelicIds : [],
      discoveredClueIds: isStringArray(data.discoveredClueIds) ? data.discoveredClueIds : [],
      discoveredSightingIds: isStringArray(data.discoveredSightingIds) ? data.discoveredSightingIds : [],
      savedAtIso: typeof data.savedAtIso === 'string' ? data.savedAtIso : '',
    };
  } catch {
    return null;
  }
}

export function saveProgressToStorage(state: SimulationState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (state.ascendedDivine) return;
    const payload = serializeProgress(state);
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/security errors
  }
}

export function loadProgressFromStorage(): SavedPilgrimageProgress | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return parseSavedProgress(window.localStorage.getItem(PROGRESS_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearSavedProgress(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
