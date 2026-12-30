import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { localizeSource } from '../i18n/source';
import { pentatonicPracticeEnglish } from '../i18n/pentatonicPractice';
import { handsFreeReducer, initialHandsFreeState } from '../components/HandsFreePentatonic';
import { adjacentPentatonicPreset, isPentatonicAnswer, PENTATONIC_PRESETS, pentatonicCell, pentatonicMoveSource, pentatonicPositions, pentatonicQuestions, pentatonicReviewQuestions, pentatonicScaleMidi } from './pentatonicPractice';

const tuning = [40, 45, 50, 55, 59, 64];
const aShapes = [
  [[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]],
  [[8, 10], [7, 10], [7, 10], [7, 9], [8, 10], [8, 10]],
  [[10, 12], [10, 12], [10, 12], [9, 12], [10, 13], [10, 12]],
  [[12, 15], [12, 15], [12, 14], [12, 14], [13, 15], [12, 15]],
  [[15, 17], [15, 17], [14, 17], [14, 17], [15, 17], [15, 17]],
];

describe('ペンタトニック実践の位置と度数', () => {
  it.each(PENTATONIC_PRESETS)('$id は標準チューニングから計算した12か所の5音を使う', (preset) => {
    const expectedNotes = preset.id === 'e-minor' ? [2, 4, 7, 9, 11] : [0, 2, 4, 7, 9];
    const positions = pentatonicPositions(preset);
    expect(positions).toHaveLength(12);
    expect([...new Set(positions.map((cell) => cell.midi % 12))].sort((a, b) => a - b)).toEqual(expectedNotes);
    for (let string = 0; string < 6; string++) {
      for (let fret = preset.firstFret; fret <= (preset.lastFret ?? preset.firstFret + 3); fret++) {
        const cell = pentatonicCell(preset, string, fret);
        expect(cell.midi).toBe(tuning[string] + fret);
        expect(cell.degree !== null).toBe(preset.position ? aShapes[preset.position - 1][string].includes(fret) : expectedNotes.includes((tuning[string] + fret) % 12));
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
        for (let fret = preset.firstFret; fret <= (preset.lastFret ?? preset.firstFret + 3); fret++) {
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
        : preset.id === 'c-major' ? [48, 50, 52, 55, 57, 60, 57, 55, 52, 50, 48]
          : [57, 60, 62, 64, 67, 69, 67, 64, 62, 60, 57];
    expect(midis).toEqual(expected);
  });
});

describe('5ポジションの移動と復習', () => {
  const shapes = PENTATONIC_PRESETS.filter((preset) => preset.position);
  it('Aマイナーの5形が各弦2音で、隣接した形と端の音を共有する', () => {
    expect(shapes.map((preset) => preset.position)).toEqual([1, 2, 3, 4, 5]);
    shapes.forEach((preset, index) => {
      for (let string = 0; string < 6; string++) {
        expect(pentatonicPositions(preset).filter((cell) => cell.string === string).map((cell) => cell.fret)).toEqual(aShapes[index][string]);
        if (index > 0) expect(aShapes[index][string][0]).toBe(aShapes[index - 1][string][1]);
      }
    });
  });
  it.each(shapes)('$id の全度数を隣の形の別座標で回答できる', (preset) => {
    const destination = adjacentPentatonicPreset(preset)!;
    expect(destination.position).toBe(preset.position === 5 ? 4 : preset.position! + 1);
    for (const degree of preset.degrees) {
      const source = pentatonicMoveSource(preset, degree)!;
      expect(source).not.toBeNull();
      expect(source.degree).toBe(degree);
      expect(isPentatonicAnswer(destination, degree, source.string, source.fret)).toBe(false);
      const answers = pentatonicPositions(destination).filter((cell) => cell.degree === degree);
      expect(answers.length).toBeGreaterThan(0);
      expect(answers.every((cell) => cell.note === source.note)).toBe(true);
    }
  });
  it('EマイナーとCメジャーは移動対象にしない', () => {
    for (const preset of PENTATONIC_PRESETS.filter((item) => !item.position)) {
      expect(adjacentPentatonicPreset(preset)).toBeNull();
      expect(pentatonicMoveSource(preset, 'R')).toBeNull();
    }
  });
  it('誤答した度数だけを各2問に絞り、すべて正解なら復習を作らない', () => {
    expect(pentatonicReviewQuestions(shapes[0], ['m3', 'm7'])).toEqual(['m3', 'm7', 'm3', 'm7']);
    expect(pentatonicReviewQuestions(shapes[0], ['m3', 'm3'])).toEqual(['m3', 'm3']);
    expect(pentatonicReviewQuestions(shapes[0], [])).toEqual([]);
  });
});

describe('ペンタトニックの実践教材', () => {
  it('新しい画面とデータの表示文言に英訳がある', () => {
    for (const file of ['src/components/PentatonicPractice.tsx', 'src/components/HandsFreePentatonic.tsx', 'src/data/pentatonicPractice.ts']) {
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
    for (let string = 0; string < 6; string++) {
      const cells = aShapes.map((shape) => '<td>' + shape[string].map((fret) => `${fret}F ${names[(tuning[string] + fret) % 12]}`).join('、') + '</td>').join('');
      expect(html).toContain(`<tr><th scope="row">${6 - string}弦</th>${cells}</tr>`);
    }
    expect(html).toContain('初答正解数、練習時間が端末内の練習履歴に保存');
    expect(html).not.toContain('履歴に保存しません');
  });
});

describe('手を使わない実機練習の進行', () => {
  it('5秒の出題と3秒の答えを10巡して完了し、正解数を持たない', () => {
    let state = initialHandsFreeState;
    const tick = () => { state = handsFreeReducer(state, { type: 'tick', milliseconds: 250 }); };
    for (let question = 0; question < 10; question++) {
      expect(state.index).toBe(question);
      expect(state.phase).toBe('question');
      for (let i = 0; i < 19; i++) tick();
      expect(state.phase).toBe('question');
      tick();
      expect(state.phase).toBe('answer');
      for (let i = 0; i < 12; i++) tick();
    }
    expect(state.phase).toBe('complete');
    expect(state.elapsed).toBe(80000);
    expect(state).not.toHaveProperty('correct');
    expect(handsFreeReducer(state, { type: 'tick', milliseconds: 250 })).toBe(state);
  });
  it('停止中は時間も問題も進めず、再開すると残り時間から続く', () => {
    let state = handsFreeReducer(initialHandsFreeState, { type: 'tick', milliseconds: 250 });
    state = handsFreeReducer(state, { type: 'pause' });
    expect(handsFreeReducer(state, { type: 'tick', milliseconds: 60000 })).toBe(state);
    state = handsFreeReducer(state, { type: 'resume' });
    state = handsFreeReducer(state, { type: 'tick', milliseconds: 250 });
    expect(state.elapsed).toBe(500);
    expect(state.remaining).toBe(4500);
  });
  it('タイマーが遅れても答えや次の問題を読み飛ばさない', () => {
    const state = handsFreeReducer(initialHandsFreeState, { type: 'tick', milliseconds: 20000 });
    expect(state.index).toBe(0);
    expect(state.phase).toBe('question');
    expect(state.remaining).toBe(4750);
  });
});
