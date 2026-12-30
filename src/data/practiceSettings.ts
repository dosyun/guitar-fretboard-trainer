import type { NoteName } from '../types';
import { getNoteNames } from './fretboard';

export const PRACTICE_ROOTS = [...getNoteNames('sharp'), ...getNoteNames('flat')] as NoteName[];

/** Preferences only: question state and playback state are deliberately excluded. */
export function readPracticeSetting<T>(name: string, fallback: T, allowed: readonly T[]): T {
  try {
    const raw = localStorage.getItem('gft-option-' + name);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return allowed.some((option) => Object.is(option, value)) ? value as T : fallback;
  } catch { return fallback; }
}

export function writePracticeSetting<T>(name: string, value: T) {
  try { localStorage.setItem('gft-option-' + name, JSON.stringify(value)); }
  catch { /* Preferences remain usable when device storage is unavailable. */ }
}
