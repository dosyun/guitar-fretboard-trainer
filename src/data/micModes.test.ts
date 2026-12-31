import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activityLink } from './activityLink';
import { favorites, favoriteSummary, restoreFavorite, safeActivity, saveFavorite } from './favorites';
import { MIC_MODES, micMode } from './micModes';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('マイク練習への導線', () => {
  it('各画面を再開でき、録音の識別子は保存しない', () => {
    expect(new Set(MIC_MODES.map(item => item.id)).size).toBe(7);
    for (const { id, title } of MIC_MODES) {
      const dest = activityLink('mic', '', id);
      expect(dest).toEqual({ query: '?drill=mic&preset=' + id, title });
      expect(safeActivity(dest.query, title)).toEqual(dest);
    }
    expect(micMode('record-private').id).toBe('tuner');
    expect(safeActivity('?drill=mic&preset=record&take=1', '録音')).toBeUndefined();
  });
  it('リズム判定の設定だけを復元する', () => {
    const prefs = { 'timing-automatic': true, 'timing-bpm': 85, 'timing-compensation': 35 };
    for (const [name, value] of Object.entries(prefs)) localStorage.setItem('gft-option-' + name, JSON.stringify(value));
    saveFavorite('?drill=mic&preset=timing', 'リズム');
    for (const key of Object.keys(prefs)) localStorage.removeItem('gft-option-' + key);
    localStorage.setItem('gft-option-mic-bend-target', '200');
    const item = favorites()[0];
    restoreFavorite(item);
    for (const [name, value] of Object.entries(prefs)) expect(localStorage.getItem('gft-option-' + name)).toBe(JSON.stringify(value));
    expect(favoriteSummary(item)).toContain('85 BPM');
    expect(localStorage.getItem('gft-option-mic-bend-target')).toBe('200');
  });
  it('チョーキングとスケールを区別し、録音データは含めない', () => {
    localStorage.setItem('gft-option-mic-scale-index', '1');
    localStorage.setItem('gft-option-mic-bend-target', '200');
    for (const id of ['scale','bend','record']) saveFavorite('?drill=mic&preset=' + id, id);
    const [record, bend, scale] = favorites();
    expect(record.settings).toEqual({});
    expect(bend.settings).toEqual({ 'mic-bend-target': '200' });
    expect(scale.settings).toEqual({ 'mic-scale-index': '1' });
    expect(favoriteSummary(bend)).toContain('200 cent');
    expect(favoriteSummary(scale)).toContain('Cメジャースケール');
  });
});
