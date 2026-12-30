import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRACTICE_ROOTS, readPracticeSetting, writePracticeSetting } from './practiceSettings';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('practice preferences', () => {
  it('restores booleans, numbers, nullable sections and sharp/flat roots without coercion', () => {
    writePracticeSetting('click', false);
    writePracticeSetting('bpm', 110);
    writePracticeSetting('section', null);
    writePracticeSetting('root', 'Bb');
    expect(readPracticeSetting('click', true, [false, true])).toBe(false);
    expect(readPracticeSetting('bpm', 60, [60, 110])).toBe(110);
    expect(readPracticeSetting<number | null>('section', 0, [null, 0, 1])).toBeNull();
    expect(readPracticeSetting('root', 'C', PRACTICE_ROOTS)).toBe('Bb');
  });
  it('falls back on malformed JSON, wrong types, obsolete IDs and out of range indices', () => {
    for (const raw of ['{', '{}', 'null', '"true"', '1', '-1', '1.5', '999', '"removed"']) {
      localStorage.setItem('gft-option-mode', raw);
      expect(readPracticeSetting('mode', 'third', ['third', 'interval'])).toBe('third');
      expect(readPracticeSetting('mode', false, [false, true])).toBe(false);
    }
    localStorage.setItem('gft-option-index', '"1"');
    expect(readPracticeSetting('index', 0, [0, 1])).toBe(0);
    expect(readPracticeSetting('missing', 60, [60, 80])).toBe(60);
  });
  it('keeps rendering usable when reading or writing storage throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('full'); },
    });
    expect(readPracticeSetting('mode', 'third', ['third'])).toBe('third');
    expect(() => writePracticeSetting('mode', 'third')).not.toThrow();
  });
});
