import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { favorites, favoriteSummary, removeFavorite, restoreFavorite, safeActivity, saveFavorite } from './favorites';
import { recentActivity, rememberActivity } from './drillHistory';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('safe activity destinations', () => {
  it('allows catalog routes and rejects unknown destinations, duplicate parameters and private recording identifiers', () => {
    for (const query of ['?practice=basic', '?drill=mic&preset=record', '?drill=courses&preset=notes-30', '?drill=techniques&preset=hammer', '?drill=changes&preset=c-am', '?drill=backing&preset=play:c,am', '?drill=rhythm&preset=stroke', '?drill=accompaniment&preset=capo', '?chord=c']) {
      expect(safeActivity(query, '練習')?.query, query).toBe(query);
    }
    for (const query of ['//outside.test', '?drill=constructor', '?practice=unknown', '?lesson=unknown', '?chord=unknown', '?drill=courses&preset=notes-31', '?drill=courses&preset=notes-0', '?drill=mic&preset=my-recording', '?drill=mic&recording=private', '?drill=mic&drill=changes', '?drill=mic&preset=', '?drill=backing&preset=play:c,unknown', '?drill=accompaniment&preset=bad']) {
      expect(safeActivity(query, '練習'), query).toBeUndefined();
    }
  });
  it('keeps recent activity compatible without snapshots or private extra fields', () => {
    localStorage.setItem('gft-option-changes-bpm', '90');
    rememberActivity('?drill=mic&preset=record', '録音');
    expect(recentActivity()).toEqual({ query: '?drill=mic&preset=record', title: '録音' });
    localStorage.setItem('gft-recent-v1', JSON.stringify({ query: '?drill=changes', title: '練習', recording: 'secret' }));
    expect(recentActivity()).toEqual({ query: '?drill=changes', title: '練習' });
    expect(localStorage.getItem('gft-option-changes-bpm')).toBe('90');
  });
});

describe('favorite setting snapshots', () => {
  it('keeps different question counts and restores unlimited mode', () => {
    for (const count of ['10', 'null', '50']) {
      localStorage.setItem('gft-option-question-count', count);
      saveFavorite('?practice=basic', '基本');
    }
    const items = favorites();
    expect(items.map(favoriteSummary)).toEqual(['50問', '無制限', '10問']);
    restoreFavorite(items[1]);
    expect(localStorage.getItem('gft-option-question-count')).toBe('null');
  });
  it('restores only the selected mode settings and retains distinct tempi', () => {
    localStorage.setItem('gft-option-changes-bpm', '80');
    expect(saveFavorite('?drill=changes', 'コードチェンジ')).toBe(true);
    localStorage.setItem('gft-option-changes-bpm', '120');
    saveFavorite('?drill=changes', 'コードチェンジ');
    expect(favorites()).toHaveLength(2);
    const slower = favorites()[1];
    expect(favoriteSummary(slower)).toContain('80 BPM');
    for (const key of ['gft-volume-v1', 'gft-option-left', 'gft-recordings-v1', 'gft-attempts-v1', 'gft-option-technique-bpm']) localStorage.setItem(key, 'untouched');
    restoreFavorite(slower);
    expect(localStorage.getItem('gft-option-changes-bpm')).toBe('80');
    for (const key of ['gft-volume-v1', 'gft-option-left', 'gft-recordings-v1', 'gft-attempts-v1', 'gft-option-technique-bpm']) expect(localStorage.getItem(key)).toBe('untouched');
    removeFavorite(slower.id);
    expect(favorites()).toHaveLength(1);
  });
  it('restores absence as the default, rather than retaining a later setting', () => {
    saveFavorite('?drill=accompaniment', '伴奏');
    localStorage.setItem('gft-option-accompaniment-bpm', '130');
    restoreFavorite(favorites()[0]);
    expect(localStorage.getItem('gft-option-accompaniment-bpm')).toBeNull();
  });
  it('retains validated range and restores only allowed mic preferences', () => {
    const range = JSON.stringify({ strings: [2, 3], fretRange: [5, 9], notes: ['C', 'G'] });
    localStorage.setItem('gft-option-basic-range', range);
    saveFavorite('?practice=basic', '基本');
    localStorage.setItem('gft-option-basic-range', '{}');
    restoreFavorite(favorites()[0]);
    expect(localStorage.getItem('gft-option-basic-range')).toBe(range);
    localStorage.setItem('gft-option-mic-fret', '5');
    localStorage.setItem('gft-option-mic-target', '45');
    saveFavorite('?drill=mic&preset=play', 'マイク');
    localStorage.setItem('gft-option-mic-target', '64');
    restoreFavorite(favorites()[0]);
    expect(localStorage.getItem('gft-option-mic-target')).toBe('45');
  });
  it('copies custom backing into a temporary URL without rewriting the current custom progression', () => {
    localStorage.setItem('gft-option-backing-preset', '2');
    localStorage.setItem('gft-custom-backing-v1', '["c","g","am","f"]');
    saveFavorite('?drill=backing', '自作伴奏');
    const item = favorites()[0];
    expect(new URLSearchParams(item.query).get('preset')).toBe('play:c,g,am,f');
    localStorage.setItem('gft-custom-backing-v1', '["am","dm"]');
    restoreFavorite(item);
    expect(localStorage.getItem('gft-custom-backing-v1')).toBe('["am","dm"]');
  });
  it('rejects tampered values and arbitrary storage writes even when an imported item contains them', () => {
    localStorage.setItem('gft-favorites-v1', JSON.stringify([{ id: 'test', query: '?drill=accompaniment', title: '伴奏', settings: {
      'accompaniment-bpm': '999', 'accompaniment-preset': '"1"', 'accompaniment-capo': '3', 'mic-target': '64', 'volume': '0', 'accompaniment-achieved': '1',
    } }]));
    const item = favorites()[0];
    expect(item.settings).toEqual({ 'accompaniment-capo': '3' });
    restoreFavorite(item);
    expect(localStorage.getItem('gft-option-accompaniment-capo')).toBe('3');
    expect(localStorage.getItem('gft-option-mic-target')).toBeNull();
    expect(localStorage.getItem('gft-option-volume')).toBeNull();
    expect(localStorage.getItem('gft-option-accompaniment-achieved')).toBeNull();
  });
  it('deduplicates identical settings and tolerates unavailable or corrupted storage', () => {
    saveFavorite('?practice=basic', '基本');
    saveFavorite('?practice=basic', '基本');
    expect(favorites()).toHaveLength(1);
    localStorage.setItem('gft-favorites-v1', '{');
    expect(favorites()).toEqual([]);
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('unavailable'); }, setItem: () => { throw Error('unavailable'); } });
    expect(saveFavorite('?practice=basic', '基本')).toBe(false);
    expect(favorites()).toEqual([]);
  });
});
