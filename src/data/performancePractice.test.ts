import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { BACKING_EXERCISES, BLUES_CHORDS, CUSTOM_CHORD_OPTIONS, DEFAULT_CUSTOM_CHORDS, RHYTHM_PATTERNS, backingFrame, loadCustomChords, parseTemporaryChords, rhythmStep, saveCustomChords, shufflePulse, validateCustomChords } from './performancePractice';
import { localizeSource } from '../i18n/source';
import { performancePracticeEnglish } from '../i18n/performancePractice';

const tuning = [40, 45, 50, 55, 59, 64];
afterEach(() => vi.unstubAllGlobals());

describe('リズムの細分とストローク', () => {
  it('8ビートは1小節8回のダウンとアップを交互に指示する', () => {
    const steps = Array.from({ length: 8 }, (_, tick) => rhythmStep(tick, 0));
    expect(steps.map((step) => step.label)).toEqual(['1', '&', '2', '&', '3', '&', '4', '&']);
    expect(steps.map((step) => step.down)).toEqual([true, false, true, false, true, false, true, false]);
    expect(steps.every((step) => step.strum)).toBe(true);
    expect(rhythmStep(8, 0)).toEqual(steps[0]);
  });
  it('16ビートは1拍4分割し、強拍は数字の位置に限定する', () => {
    const steps = Array.from({ length: 16 }, (_, tick) => rhythmStep(tick, 1));
    expect(steps.slice(0, 8).map((step) => step.label)).toEqual(['1', 'e', '&', 'a', '2', 'e', '&', 'a']);
    expect(steps.filter((step) => step.accent).map((step) => step.label)).toEqual(['1', '2', '3', '4']);
    expect(steps.filter((step) => step.down)).toHaveLength(8);
    expect(RHYTHM_PATTERNS[1].subdivisions).toBe(4);
  });
  it('裏拍は数字で空振りし、各拍の&だけをアップで弾く', () => {
    const steps = Array.from({ length: 8 }, (_, tick) => rhythmStep(tick, 2));
    expect(steps.filter((step) => step.strum)).toHaveLength(4);
    expect(steps.filter((step) => step.strum).every((step) => !step.down && step.label === '&')).toBe(true);
    expect(steps.filter((step) => !step.strum).map((step) => step.label)).toEqual(['1', '2', '3', '4']);
  });
  it('ストロークは手の交互運動を保ち、空振り・アクセント・ミュートを指定する', () => {
    const steps = Array.from({ length: 8 }, (_, tick) => rhythmStep(tick, 3));
    expect(steps.map((step) => step.down)).toEqual([true, false, true, false, true, false, true, false]);
    expect(steps.filter((step) => !step.strum).map((step) => step.label)).toEqual(['&', '3']);
    expect(steps.filter((step) => step.accent).map((step) => step.label)).toEqual(['2', '4']);
    expect(steps.filter((step) => step.mute).map((step) => step.label)).toEqual(['4']);
    expect(rhythmStep(8, 3)).toEqual(steps[0]);
  });
});

describe('自作進行と12小節ブルース', () => {
  it('シャッフルは三連符の真ん中を休み、長短2対1の和音を拍に収める', () => {
    expect(shufflePulse(1, 120)).toBeNull();
    expect(shufflePulse(2, 120)?.duration).toBeCloseTo(0.5 / 3 * 0.8);
    expect(shufflePulse(0, 120)?.duration).toBeCloseTo(shufflePulse(2, 120)!.duration * 2);
    expect(shufflePulse(0, 120)?.accent).toBe(true);
    expect(shufflePulse(3, 120)?.accent).toBe(false);
    expect(shufflePulse(12, 120)?.accent).toBe(true);
    expect(shufflePulse(0, 60)!.duration).toBeCloseTo(shufflePulse(0, 120)!.duration * 2);
  });
  it('30コードから2〜8個を保存し、順番と重複を保って読み戻す', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
    expect(CUSTOM_CHORD_OPTIONS).toHaveLength(30);
    for (const chord of CUSTOM_CHORD_OPTIONS) {
      saveCustomChords([chord.slug, 'c', chord.slug]);
      expect(loadCustomChords()).toEqual([chord.slug, 'c', chord.slug]);
      expect(backingFrame(8, 0, 'root', loadCustomChords()).chord.slug).toBe(chord.slug);
      expect(backingFrame(12, 0, 'root', loadCustomChords()).chord.slug).toBe(chord.slug);
    }
    expect(validateCustomChords(Array(8).fill('am'))).toHaveLength(8);
  });
  it.each([null, ['c'], Array(9).fill('c'), ['c', 'invalid'], { chords: ['c', 'g'] }])('破損した保存値 %j は既定の進行へ戻す', (value) => {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(value) });
    expect(loadCustomChords()).toEqual(DEFAULT_CUSTOM_CHORDS);
  });
  it('保存拒否と不正なJSONでも練習を使える', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{', setItem: () => { throw new Error('blocked'); } });
    expect(loadCustomChords()).toEqual(DEFAULT_CUSTOM_CHORDS);
    expect(() => saveCustomChords(['c', 'g'])).not.toThrow();
  });
  it('ブルースの12小節の現在と次を保ち、13小節目はA7へ戻る', () => {
    expect(BLUES_CHORDS.map((_, bar) => backingFrame(bar * 4, 0, 'third', BLUES_CHORDS).chord.name)).toEqual(['A7', 'A7', 'A7', 'A7', 'D7', 'D7', 'A7', 'A7', 'E7', 'D7', 'A7', 'E7']);
    expect(backingFrame(47, 0, 'root', BLUES_CHORDS).next.name).toBe('A7');
    expect(backingFrame(48, 0, 'root', BLUES_CHORDS).index).toBe(0);
  });
  it('検索からの一時進行は2〜8個の既知コードのみ受け入れる', () => {
    expect(parseTemporaryChords('play:c,g,am,f')).toEqual(['c', 'g', 'am', 'f']);
    for (const value of [undefined, 'custom', 'play:c', 'play:c,unknown', 'play:c,g,', 'play:' + Array(9).fill('c').join(',')]) expect(parseTemporaryChords(value)).toBeNull();
  });
});

describe('和音に重ねる構成音の位置例', () => {
  it.each(BACKING_EXERCISES)('$id は各コードを4拍保ち、最後から先頭へ戻る', (exercise) => {
    const exerciseIndex = BACKING_EXERCISES.indexOf(exercise);
    expect([0, 3, 4, 7, 8, 12, 16].map((tick) => backingFrame(tick, exerciseIndex, 'third').index)).toEqual([0, 0, 1, 1, 2, 3, 0]);
    expect(backingFrame(12, exerciseIndex, 'root').next.slug).toBe(exercise.chords[0]);
  });
  it('全コードのルートと長短3度と5度を標準チューニングから独立に検算する', () => {
    const rootPitch: Record<string, number> = { C: 0, D: 2, E: 4, G: 7, A: 9 };
    for (let index = 0; index < BACKING_EXERCISES.length; index++) {
      for (let bar = 0; bar < 4; bar++) {
        for (const target of ['root', 'third', 'fifth'] as const) {
          const frame = backingFrame(bar * 4, index, target);
          const isMinor = /^(Am|Em|Dm)/.test(frame.chord.name);
          const interval = target === 'root' ? 0 : target === 'fifth' ? 7 : isMinor ? 3 : 4;
          expect(frame.positions.length).toBeGreaterThan(0);
          for (const position of frame.positions) {
            const midi = tuning[6 - position.number] + Number(position.fret);
            expect(midi % 12).toBe((rootPitch[frame.chord.root] + interval) % 12);
            expect(position.midi).toBe(midi);
            expect(position.note).toBe(frame.note);
          }
        }
      }
    }
  });
  it('画面とパターンの説明をすべて英語に翻訳できる', () => {
    for (const file of ['src/components/PerformancePractice.tsx', 'src/data/performancePractice.ts']) {
      for (const key of localizeSource(readFileSync(file, 'utf8'), file).messages) expect(performancePracticeEnglish[key], key).toBeDefined();
    }
  });
});
