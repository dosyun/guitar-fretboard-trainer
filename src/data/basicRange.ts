import { getNoteNames } from './fretboard';

type Range = { strings: number[]; fretRange: [number, number]; notes: string[] | null };
const storageKey = 'gft-option-basic-range';
const notes = new Set([...getNoteNames('sharp'), ...getNoteNames('flat')]);

export function loadBasicRange(maxFret: number): Range {
  const range: Range = { strings: [0, 1, 2, 3, 4, 5], fretRange: [0, maxFret], notes: null };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    if (Array.isArray(saved?.strings) && saved.strings.length && saved.strings.length <= 6 &&
        saved.strings.every((n: number) => Number.isInteger(n) && n >= 0 && n <= 5)) {
      range.strings = [...new Set<number>(saved.strings)];
    }
    if (Array.isArray(saved?.fretRange) && saved.fretRange.length === 2 &&
        saved.fretRange.every(Number.isInteger) && saved.fretRange[0] >= 0 &&
        saved.fretRange[0] <= saved.fretRange[1] && saved.fretRange[1] <= maxFret) {
      range.fretRange = saved.fretRange;
    }
    if (Array.isArray(saved?.notes) && saved.notes.length && saved.notes.length <= 12 &&
        saved.notes.every((n: string) => notes.has(n))) range.notes = saved.notes;
  } catch { /* 設定なし */ }
  return range;
}

// A one-off weakness drill must not replace the user's free practice range.
export function saveBasicRange(maxFret: number, changes: Partial<Range>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...loadBasicRange(maxFret), ...changes }));
  } catch { /* 端末に保存できない場合も練習は続ける */ }
}
