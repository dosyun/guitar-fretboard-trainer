import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drillHistory, recentActivity, recordDrill, rememberActivity } from './drillHistory';
import { clearPracticeData, getAllSessions, getNoteRecognitionMetrics, getStreak } from './practiceStore';
import { DRILL_NAMES, readPracticalDrill } from './practicalDrills';

const practice = { mode: 'changes' as const, label: 'C / Am', count: 8, seconds: 36 };
beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('practical drill history', () => {
  it('counts a practice day once and keeps performance separate from recognition accuracy', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 28, 12));
    recordDrill(practice);
    recordDrill({ ...practice, mode: 'pentatonic', correct: 6 });
    expect(getStreak()).toBe(1);
    expect(drillHistory()).toHaveLength(2);
    expect(drillHistory()[0]).toMatchObject({ correct: 6 });
    expect(getAllSessions()).toEqual([]);
    expect(getNoteRecognitionMetrics()).toEqual([]);
    vi.setSystemTime(new Date(2026, 11, 29, 12));
    recordDrill(practice);
    expect(getStreak()).toBe(2);
  });
  it('clears practice data, not display preferences', () => {
    recordDrill(practice);
    localStorage.setItem('gft-option-left', '1');
    localStorage.setItem('gft-beginner-v1', '{}');
    rememberActivity('?drill=changes', 'C / Am');
    expect(recentActivity()?.query).toBe('?drill=changes');
    clearPracticeData();
    expect(drillHistory()).toEqual([]);
    expect(getStreak()).toBe(0);
    expect(recentActivity()).toBeUndefined();
    expect(localStorage.getItem('gft-beginner-v1')).toBeNull();
    expect(localStorage.getItem('gft-option-left')).toBe('1');
  });
  it('ignores invalid imported records and non-app links', () => {
    localStorage.setItem('gft-drills-v1', '[null,{},{"mode":"bad"}]');
    recordDrill({ ...practice, count: 0 });
    recordDrill({ ...practice, correct: 9 });
    expect(drillHistory()).toEqual([]);
    rememberActivity('//invalid.test/', 'x');
    expect(recentActivity()).toBeUndefined();
  });
  it('recognizes all internal drill URLs and rejects prototype properties', () => {
    for (const mode of Object.keys(DRILL_NAMES)) expect(readPracticalDrill('/fretboard/', '?drill=' + mode)).toBe(mode);
    expect(readPracticalDrill('/fretboard/', '?drill=constructor')).toBeUndefined();
  });
});
