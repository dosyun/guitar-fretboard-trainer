import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BACKING_EXERCISES, RHYTHM_PATTERNS, backingFrame, rhythmStep } from './performancePractice';
import { localizeSource } from '../i18n/source';
import { performancePracticeEnglish } from '../i18n/performancePractice';

const tuning = [40, 45, 50, 55, 59, 64];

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
