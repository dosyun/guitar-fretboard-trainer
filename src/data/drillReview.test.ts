import { afterEach, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { drillReview } from './drillReview';
import { PHRASE_EXERCISES } from './phrasePractice';
import { parsePhrasePreset } from './phrasePreset';
import { CHORD_CHANGE_PAIRS, chordChangePreset, chordChangeSection } from './chordChanges';
import { findChordStudy } from './chordStudy';
import { BACKING_EXERCISES, RHYTHM_PATTERNS, parseTemporaryChords } from './performancePractice';
import { PerformancePractice } from '../components/PerformancePractice';
import { ChordChangePractice } from '../components/ChordChangePractice';

afterEach(() => vi.unstubAllGlobals());
const presetFor = (mode: Parameters<typeof drillReview>[0], label: string) =>
  new URL(drillReview(mode, label), 'https://guitartoolbox.site').searchParams.get('preset') ?? undefined;

it('履歴と成長レポートから元の教材に戻る', () => {
  expect(drillReview('mic', 'リズム判定')).toContain('preset=timing');
  expect(drillReview('mic', 'チョーキング測定')).toContain('preset=bend');
  expect(drillReview('techniques', 'ビブラート')).toContain('preset=vibrato');
  expect(drillReview('techniques', '&from=123')).toBe('/fretboard/?drill=techniques');
  PHRASE_EXERCISES.forEach((exercise, index) => {
    const label = exercise.title + ' · ' + (exercise.tonality === 'minor' ? 'Cm' : 'C') + ' · コール＆レスポンス';
    const url = new URL(drillReview('phrases', label), 'https://guitartoolbox.site');
    expect(parsePhrasePreset(url.searchParams.get('preset')!)).toEqual({ index, root: 0, mode: 'echo' });
  });
});

it('コードチェンジの全教材と各区間を、記録されたコード順で復元する', () => {
  const label = (slugs: readonly string[]) => slugs.map(slug => findChordStudy(slug)!.name).join(' / ');
  for (const pair of CHORD_CHANGE_PAIRS) {
    for (const section of [null, ...pair.chords.map((_, index) => index)]) {
      const expected = chordChangeSection(pair.chords, section);
      const preset = chordChangePreset(presetFor('changes', label(expected)));
      expect(preset).toBeDefined();
      expect(chordChangeSection(CHORD_CHANGE_PAIRS[preset!.pairIndex].chords, preset!.section)).toEqual(expected);
    }
  }
  expect(presetFor('changes', 'C / Am')).toBe('c-am');
  expect(chordChangePreset('pair:unknown')).toBeUndefined();
});

it('既知のリズム・標準伴奏と自作伴奏だけから安全な復習リンクを作る', () => {
  for (const pattern of RHYTHM_PATTERNS) expect(presetFor('rhythm', pattern.name)).toBe(pattern.id);
  for (const exercise of BACKING_EXERCISES) expect(presetFor('backing', exercise.name)).toBe(exercise.id);
  expect(presetFor('backing', '12小節ブルース')).toBe('blues');
  expect(parseTemporaryChords(presetFor('backing', 'C/E / Am / C/E'))).toEqual(['c-over-e', 'am', 'c-over-e']);
  for (const mode of ['rhythm', 'changes', 'backing'] as const) {
    for (const label of ['&preset=blues', 'C / nope', 'c / am', 'C / Am / ', '8ビート&from=1']) {
      expect(drillReview(mode, label)).toBe('/fretboard/?drill=' + mode);
    }
  }
  expect(presetFor('backing', Array(9).fill('C').join(' / '))).toBeUndefined();
});

it('保存済みの別課題より復習リンクを優先し、自作伴奏の保存内容を変更しない', () => {
  const stored = new Map([
    ['gft-option-rhythm-pattern', '0'], ['gft-option-backing-exercise', '0'],
    ['gft-option-backing-preset', '2'], ['gft-option-backing-sequence', 'play:c,am'],
    ['gft-custom-backing-v1', '["em","g"]'], ['gft-option-changes-pair', '0'],
  ]);
  const writes = vi.fn();
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: writes });
  const view = (mode: 'rhythm' | 'backing', label: string) => renderToStaticMarkup(createElement(PerformancePractice,
    { mode, initialPreset: presetFor(mode, label), onClose: () => {} }));
  expect(view('rhythm', '16ビート')).toContain('<option value="1" selected="">16ビート</option>');
  expect(view('backing', 'Gの基本和音')).toContain('<option value="1" selected="">Gの基本和音</option>');
  expect(view('backing', 'C/E / Am')).toContain('<option value="temporary" selected="">今回のコード進行</option>');
  const changes = renderToStaticMarkup(createElement(ChordChangePractice, {
    initialPreset: presetFor('changes', 'Am7 / D7 / G / Cmaj7'), onClose: () => {},
  }));
  expect(changes).toContain('selected="">Am7 / D7 / G / Cmaj7</option>');
  expect(writes).not.toHaveBeenCalled();
  expect(stored.get('gft-custom-backing-v1')).toBe('["em","g"]');
});
