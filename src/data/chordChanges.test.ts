import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHORD_CHANGE_PAIRS, chordChangeFrame, chordChangePreset, createChordChangeClock } from './chordChanges';
import { findChordStudy } from './chordStudy';

afterEach(() => vi.useRealTimers());

describe('chord changes', () => {
  it('uses the six requested open chord pairs with playable shapes', () => {
    expect(CHORD_CHANGE_PAIRS.slice(0, 6).map((pair) => pair.id)).toEqual(['c-am', 'g-d', 'em-e', 'a-am', 'd-dm', 'g7-c']);
    for (const pair of CHORD_CHANGE_PAIRS) {
      for (const slug of pair.chords) expect(findChordStudy(slug)?.midis.length).toBeGreaterThanOrEqual(4);
    }
  });
  it('keeps each chord for four beats and switches eight times', () => {
    vi.useFakeTimers();
    const frames: ReturnType<typeof chordChangeFrame>[] = [];
    const finish = vi.fn();
    const clock = createChordChangeClock((tick) => frames.push(chordChangeFrame(tick)), finish);
    clock.start(60);
    expect(frames).toEqual([{ chordIndex: 0, beat: 1, changes: 0 }]);
    vi.advanceTimersByTime(35999);
    expect(finish).not.toHaveBeenCalled();
    expect(frames).toHaveLength(36);
    expect(frames.slice(0, 5).map((frame) => frame.chordIndex)).toEqual([0, 0, 0, 0, 1]);
    expect(frames.at(-1)).toEqual({ chordIndex: 0, beat: 4, changes: 8 });
    vi.advanceTimersByTime(1);
    expect(finish).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(10000);
    expect(frames).toHaveLength(36);
  });
  it('pauses without callbacks and resumes with the next beat', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const finish = vi.fn();
    const clock = createChordChangeClock(beat, finish);
    clock.start(120);
    vi.advanceTimersByTime(500);
    clock.pause();
    vi.advanceTimersByTime(60000);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1]);
    clock.start(120);
    vi.advanceTimersByTime(500);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1, 2]);
    clock.reset();
    vi.advanceTimersByTime(60000);
    expect(finish).not.toHaveBeenCalled();
    clock.start(60);
    expect(beat).toHaveBeenLastCalledWith(0);
    clock.reset();
  });
  it('rejects invalid tempos and repeated starts without adding timers', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const clock = createChordChangeClock(beat, vi.fn());
    for (const invalid of [NaN, Infinity, 0, 29, 181]) clock.start(invalid);
    expect(beat).not.toHaveBeenCalled();
    clock.start(60);
    clock.start(60);
    vi.advanceTimersByTime(1000);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1]);
    clock.reset();
  });
});


// Confirm cyclic transitions independently of the visible current/next diagrams.
import { chordChangeSection } from './chordChanges';
import { readFileSync } from 'node:fs';
import { localizeSource } from '../i18n/source';
import { chordChangesEnglish } from '../i18n/chordChanges';

describe('4コード循環と区間反復', () => {
  it('検索の2コードを既存区間へ解決し、逆順と末尾からの循環にも対応する', () => {
    for (const preset of ['c-g', 'g-c']) {
      const selection = chordChangePreset(preset)!;
      expect(chordChangeSection(CHORD_CHANGE_PAIRS[selection.pairIndex].chords, selection.section)).toEqual(['c', 'g']);
    }
    const wrap = chordChangePreset('g-em')!;
    expect(chordChangeSection(CHORD_CHANGE_PAIRS[wrap.pairIndex].chords, wrap.section)).toEqual(['g', 'em']);
    const barre = chordChangePreset('barre')!;
    expect(chordChangeSection(CHORD_CHANGE_PAIRS[barre.pairIndex].chords, barre.section)).toEqual(['c', 'f', 'dm', 'g7']);
    for (const invalid of [undefined, '', 'constructor', 'c-bad', 'c-c', 'c-g-extra']) expect(chordChangePreset(invalid)).toBeUndefined();
  });
  it('各難易度に複数の4コード練習を用意し、全コードの押さえ方を解決できる', () => {
    for (const level of ['beginner', 'intermediate', 'advanced']) {
      const cycles = CHORD_CHANGE_PAIRS.filter((pair) => pair.level === level);
      expect(cycles.length).toBeGreaterThanOrEqual(2);
      for (const pair of cycles) {
        expect(pair.chords).toHaveLength(4);
        expect(new Set(pair.chords).size).toBeGreaterThanOrEqual(3);
        for (const slug of pair.chords) expect(findChordStudy(slug)).toBeDefined();
      }
    }
  });
  it('最後から最初への区間を2コードの往復にし、全体では4コードを循環する', () => {
    const chords = ['em', 'am', 'c', 'g'];
    expect(chordChangeSection(chords, null)).toEqual(chords);
    expect(chordChangeSection(chords, 3)).toEqual(['g', 'em']);
    expect([0, 4, 8, 12, 16].map((tick) => chordChangeFrame(tick, 4).chordIndex)).toEqual([0, 1, 2, 3, 0]);
  });
  it('画面と練習の説明に英語辞書の抜けがない', () => {
    for (const file of ['src/components/ChordChangePractice.tsx', 'src/data/chordChanges.ts']) {
      for (const key of localizeSource(readFileSync(file, 'utf8'), file).messages) expect(chordChangesEnglish[key], key).toBeDefined();
    }
  });
});
