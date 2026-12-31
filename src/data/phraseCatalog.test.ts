import { describe, expect, it } from 'vitest';
import { PHRASE_CHORDS, PHRASE_EXERCISES, PHRASE_KEYS, phraseMidi, phraseNoteName, transposePhrase } from './phrasePractice';
import { phrasePracticeEnglish } from '../i18n/phrasePractice';

const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

describe('フレーズ教材カタログ', () => {
  it('独立した30課題に両調性、休符、日英の具体的な教材文言がある', () => {
    expect(PHRASE_EXERCISES).toHaveLength(30);
    expect(new Set(PHRASE_EXERCISES.map((exercise) => exercise.id)).size).toBe(30);
    expect(new Set(PHRASE_EXERCISES.map((exercise) => exercise.title)).size).toBe(30);
    expect(new Set(PHRASE_EXERCISES.map((exercise) => JSON.stringify(exercise.notes))).size).toBe(30);
    expect(new Set(PHRASE_EXERCISES.map((exercise) => exercise.tonality))).toEqual(new Set(['minor', 'major']));
    for (const tonality of ['minor', 'major']) {
      expect(PHRASE_EXERCISES.some((exercise) => exercise.tonality === tonality && exercise.notes.some((beat) => beat.rest))).toBe(true);
    }
    for (const exercise of PHRASE_EXERCISES) {
      expect(phrasePracticeEnglish[exercise.title]).toBeTruthy();
      expect(phrasePracticeEnglish[exercise.tip]).toBeTruthy();
    }
    expect(PHRASE_KEYS).toEqual(['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B']);
  });

  it('既存3課題の順序と音列、および既存伴奏を保持する', () => {
    const expected = [
      ['landing', [[3,5],[3,7],[3,5],[2,7], [2,7],[3,5],[2,7],[3,7], [3,7],[4,8],[3,7],[4,5], [4,8],[4,5],[3,5],[2,7]]],
      ['adjacent', [[3,5],[3,7],[3,9],[4,10], [4,10],[4,8],[3,9],[3,7], [3,7],[4,8],[4,10],[3,9], [3,9],[4,8],[4,5],[4,10]]],
      ['blue', [[3,7],[3,8],[3,9],[4,10], [3,9],[3,8],[3,5],[3,7], [3,7],[3,8],[4,8],[3,9], [4,8],[3,9],[3,5],[4,10]]],
    ];
    expect(PHRASE_EXERCISES.slice(0, 3).map((exercise) => [exercise.id, exercise.notes.map((beat) => [beat.string, beat.fret])])).toEqual(expected);
    expect(PHRASE_CHORDS).toEqual([
      { name: 'Am', midi: [45, 52, 60], landing: 'A' },
      { name: 'Dm', midi: [50, 57, 65], landing: 'D' },
      { name: 'Em', midi: [40, 47, 55], landing: 'E' },
      { name: 'Am', midi: [45, 52, 60], landing: 'A' },
    ]);
    for (const exercise of PHRASE_EXERCISES.slice(0, 3)) {
      expect(transposePhrase(exercise, 9)).toEqual({ notes: exercise.notes, chords: PHRASE_CHORDS });
    }
  });

  for (const exercise of PHRASE_EXERCISES) {
    for (let root = 0; root < 12; root++) {
      it(`${exercise.id} / ${PHRASE_KEYS[root]}: 4小節の音列と伴奏を同じキーで移調する`, () => {
        const original = JSON.stringify(exercise);
        const { notes, chords } = transposePhrase(exercise, root);
        expect(notes).toHaveLength(16);
        expect(chords).toHaveLength(4);
        const shift = notes[0].fret - exercise.notes[0].fret;
        expect(pitchClass(shift)).toBe(pitchClass(root - 9));
        const scale = exercise.tonality === 'major' ? [0,2,4,7,9] : exercise.id === 'blue' ? [0,3,5,6,7,10] : [0,3,5,7,10];
        notes.forEach((beat, index) => {
          expect(Number.isInteger(beat.string) && beat.string >= 0 && beat.string <= 5).toBe(true);
          expect(Number.isInteger(beat.fret) && beat.fret >= 0 && beat.fret <= 17).toBe(true);
          expect(beat.string).toBe(exercise.notes[index].string);
          expect(beat.fret - exercise.notes[index].fret).toBe(shift);
          expect(beat.rest).toBe(exercise.notes[index].rest);
          if (!beat.rest) expect(scale).toContain(pitchClass(phraseMidi(beat) - root));
          expect(phraseNoteName(beat)).toBe(PHRASE_KEYS[pitchClass(phraseMidi(beat))]);
        });
        chords.forEach((chord, bar) => {
          const chordRoot = (root + [0,5,7,0][bar]) % 12;
          expect(chord.name).toBe(PHRASE_KEYS[chordRoot] + (exercise.tonality === 'minor' ? 'm' : ''));
          expect(chord.midi.map((midi) => pitchClass(midi - chordRoot))).toEqual([0,7,exercise.tonality === 'major' ? 4 : 3]);
          expect(chord.midi[0] - PHRASE_CHORDS[bar].midi[0]).toBe(shift);
          const landing = notes[bar * 4 + 3];
          expect(landing.rest).not.toBe(true);
          expect(chord.landing).toBe(phraseNoteName(landing));
          expect(chord.midi.map(pitchClass)).toContain(pitchClass(phraseMidi(landing)));
        });
        expect(JSON.stringify(exercise)).toBe(original);
      });
    }
  }

  it('キー範囲外の入力を明示的に拒否する', () => {
    for (const root of [-1, 12, 1.5, NaN, Infinity]) {
      expect(() => transposePhrase(PHRASE_EXERCISES[0], root)).toThrow(RangeError);
    }
  });
});
