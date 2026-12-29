import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { localizeSource } from '../i18n/source';
import { pentatonicPracticeEnglish } from '../i18n/pentatonicPractice';
import { isPentatonicAnswer, PENTATONIC_PRESETS, pentatonicCell, pentatonicPositions, pentatonicQuestions, pentatonicScaleMidi } from './pentatonicPractice';

const tuning = [40, 45, 50, 55, 59, 64];

describe('ペンタトニック実践の位置と度数', () => {
  it.each(PENTATONIC_PRESETS)('$id は標準チューニングから計算した12か所の5音を使う', (preset) => {
    const expectedNotes = preset.id === 'e-minor' ? [2, 4, 7, 9, 11] : [0, 2, 4, 7, 9];
    const positions = pentatonicPositions(preset);
    expect(positions).toHaveLength(12);
    expect([...new Set(positions.map((cell) => cell.midi % 12))].sort((a, b) => a - b)).toEqual(expectedNotes);
    for (let string = 0; string < 6; string++) {
      for (let fret = preset.firstFret; fret <= preset.firstFret + 3; fret++) {
        const cell = pentatonicCell(preset, string, fret);
        expect(cell.midi).toBe(tuning[string] + fret);
        expect(cell.degree !== null).toBe(expectedNotes.includes((tuning[string] + fret) % 12));
      }
    }
  });

  it('AマイナーとCメジャーは位置が同じでルートが異なる', () => {
    const [a, , c] = PENTATONIC_PRESETS;
    const coords = (preset: typeof a) => pentatonicPositions(preset).map(({ string, fret }) => [string, fret]);
    expect(coords(a)).toEqual(coords(c));
    expect(pentatonicCell(a, 0, 5)).toMatchObject({ note: 'A', degree: 'R' });
    expect(pentatonicCell(c, 0, 5)).toMatchObject({ note: 'A', degree: 'M6' });
    expect(pentatonicCell(a, 0, 8)).toMatchObject({ note: 'C', degree: 'm3' });
    expect(pentatonicCell(c, 0, 8)).toMatchObject({ note: 'C', degree: 'R' });
  });

  it('Eマイナーでは開放弦と3フレットの位置を正しく扱う', () => {
    const e = PENTATONIC_PRESETS[1];
    expect(pentatonicCell(e, 0, 0)).toMatchObject({ note: 'E', degree: 'R' });
    expect(pentatonicCell(e, 4, 3)).toMatchObject({ note: 'D', degree: 'm7' });
    expect(pentatonicCell(e, 4, 1).degree).toBeNull();
  });

  it.each(PENTATONIC_PRESETS)('$id の全問に正解があり、範囲外や別の度数は正解にしない', (preset) => {
    const questions = pentatonicQuestions(preset);
    expect(questions).toHaveLength(10);
    expect(questions[0]).toBe('R');
    for (const degree of preset.degrees) {
      expect(questions.filter((item) => item === degree)).toHaveLength(2);
      const answers = pentatonicPositions(preset).filter((cell) => cell.degree === degree);
      expect(answers.length).toBeGreaterThan(0);
      for (let string = 0; string < 6; string++) {
        for (let fret = preset.firstFret; fret <= preset.firstFret + 3; fret++) {
          expect(isPentatonicAnswer(preset, degree, string, fret)).toBe(answers.some((cell) => cell.string === string && cell.fret === fret));
        }
      }
    }
    expect(isPentatonicAnswer(preset, 'R', -1, preset.firstFret)).toBe(false);
    expect(isPentatonicAnswer(preset, 'R', 6, preset.firstFret)).toBe(false);
    expect(isPentatonicAnswer(preset, 'R', 0, preset.firstFret + 12)).toBe(false);
  });

  it.each(PENTATONIC_PRESETS)('$id の再生はルートから1オクターブを往復する基本音階', (preset) => {
    const midis = pentatonicScaleMidi(preset);
    const expected = preset.id === 'e-minor' ? [40, 43, 45, 47, 50, 52, 50, 47, 45, 43, 40]
      : preset.id === 'a-minor' ? [45, 48, 50, 52, 55, 57, 55, 52, 50, 48, 45]
        : [48, 50, 52, 55, 57, 60, 57, 55, 52, 50, 48];
    expect(midis).toEqual(expected);
  });
});

describe('ペンタトニックの実践教材', () => {
  it('新しい画面とデータの表示文言に英訳がある', () => {
    for (const file of ['src/components/PentatonicPractice.tsx', 'src/data/pentatonicPractice.ts']) {
      const { messages } = localizeSource(readFileSync(resolve(file), 'utf8'), file);
      for (const message of messages) {
        expect(pentatonicPracticeEnglish[message], message).toBeDefined();
        expect(pentatonicPracticeEnglish[message]).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      }
    }
  });

  it('ガイドの全弦のフレット表を標準チューニングから検算する', () => {
    const html = readFileSync(resolve('guides/pentatonic/index.html'), 'utf8');
    const aFrets = [[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]];
    const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    aFrets.forEach((frets, string) => {
      const notePair = (offset: number) => frets.map((fret) => `${fret + offset}F ${names[(tuning[string] + fret + offset) % 12]}`).join('、');
      expect(html).toContain(`<tr><th scope="row">${6 - string}弦</th><td>${notePair(0)}</td><td>${notePair(-5)}</td></tr>`);
    });
    expect(html).toContain('href="/fretboard/?drill=pentatonic"');
    expect(html).toContain('href="https://guitartoolbox.site/fretboard/guides/pentatonic/"');
    expect(html.match(/<h1>/g)).toHaveLength(1);
  });
});
