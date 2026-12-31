import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PHRASE_EXERCISES } from './phrasePractice';
import { parsePhrasePreset, phrasePreset, readPhrasePreset } from './phrasePreset';
import { activityLink } from './activityLink';
import { favorites, favoriteSummary, restoreFavorite, safeActivity, saveFavorite } from './favorites';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('phrase preset links', () => {
  it('round trips every catalog exercise, chromatic key and playback mode', () => {
    for (let index = 0; index < PHRASE_EXERCISES.length; index++) {
      for (let root = 0; root < 12; root++) {
        for (const mode of ['play', 'backing', 'echo'] as const) {
          expect(parsePhrasePreset(phrasePreset(index, root, mode))).toEqual({ index, root, mode });
        }
      }
    }
    expect(phrasePreset(0, 9, 'echo')).toBe('echo-9-landing');
  });
  it('rejects unknown exercises, malformed keys and invalid indices', () => {
    for (const preset of [undefined, '', 'echo-12-landing', 'echo--1-landing', 'echo-09-landing', 'echo-9-unknown', 'bad-9-landing', 'echo-9-landing-extra', 'echo-9-landing\n']) {
      expect(parsePhrasePreset(preset), preset).toBeUndefined();
    }
    expect(phrasePreset(-1, 9, 'play')).toBe('');
    expect(phrasePreset(0.5, 9, 'play')).toBe('');
    expect(phrasePreset(0, 12, 'play')).toBe('');
  });
  it('uses saved settings for a legacy route and gives explicit presets priority', () => {
    localStorage.setItem('gft-option-phrase-exercise', '1');
    localStorage.setItem('gft-option-phrase-key', '0');
    localStorage.setItem('gft-option-phrase-backing', '1');
    localStorage.setItem('gft-option-phrase-echo', '1');
    const saved = activityLink('phrases', 'phrases');
    expect(saved.query).toBe('?drill=phrases&preset=echo-0-' + PHRASE_EXERCISES[1].id);
    expect(saved.title).toContain(PHRASE_EXERCISES[1].title);
    expect(saved.title).toContain('C');
    const explicit = activityLink('phrases', 'phrases', 'backing-9-landing');
    expect(explicit.query).toBe('?drill=phrases&preset=backing-9-landing');
    expect(explicit.title).toContain('伴奏のみ');
    expect(activityLink('phrases', 'phrases', 'unknown')).toEqual(saved);
  });
  it('falls back safely when preferences are corrupt or unavailable', () => {
    localStorage.setItem('gft-option-phrase-key', '12');
    localStorage.setItem('gft-option-phrase-exercise', '999');
    localStorage.setItem('gft-option-phrase-echo', 'true');
    expect(readPhrasePreset()).toEqual({ index: 0, root: 9, mode: 'play' });
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('blocked'); } });
    expect(activityLink('phrases', 'phrases').query).toBe('?drill=phrases&preset=play-9-landing');
  });
});

describe('phrase favorites', () => {
  it('accepts valid and legacy routes while rejecting malformed phrase presets', () => {
    for (const query of ['?drill=phrases', '?drill=phrases&preset=echo-9-landing', '?drill=phrases&preset=play-11-landing']) expect(safeActivity(query, 'phrases')?.query).toBe(query);
    for (const query of ['?drill=phrases&preset=echo-12-landing', '?drill=phrases&preset=unknown', '?drill=phrases&preset=']) expect(safeActivity(query, 'phrases')).toBeUndefined();
  });
  it('restores the complete phrase snapshot and summarizes the explicit route over conflicting settings', () => {
    const settings: Record<string, string> = { 'phrase-exercise': '1', 'phrase-key': '0', 'phrase-echo': '1', 'phrase-backing': '1', 'phrase-repeat': '0', 'phrase-hide': '1', 'phrase-bpm': '84' };
    for (const [name, value] of Object.entries(settings)) localStorage.setItem('gft-option-' + name, value);
    expect(saveFavorite('?drill=phrases&preset=play-9-landing', 'phrases')).toBe(true);
    const item = favorites()[0];
    expect(favoriteSummary(item)).toContain('コードの音に着地 · A · お手本と一緒に');
    expect(favoriteSummary(item)).toContain('リピートOFF');
    expect(favoriteSummary(item)).not.toContain('TABを隠す');
    expect(favoriteSummary(item)).toContain('84 BPM');
    for (const name of Object.keys(settings)) localStorage.setItem('gft-option-' + name, '0');
    restoreFavorite(item);
    for (const [name, value] of Object.entries(settings)) expect(localStorage.getItem('gft-option-' + name)).toBe(value);
  });
  it('summarizes legacy favorites from their saved snapshot, not current preferences', () => {
    localStorage.setItem('gft-option-phrase-key', '0');
    localStorage.setItem('gft-option-phrase-echo', '1');
    saveFavorite('?drill=phrases', 'phrases');
    localStorage.setItem('gft-option-phrase-key', '9');
    localStorage.setItem('gft-option-phrase-echo', '0');
    expect(favoriteSummary(favorites()[0])).toContain('C · コール＆レスポンス');
  });
});
