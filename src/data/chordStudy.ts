import { getMidiAt, getNoteIndex } from './fretboard';
import { OPEN_CHORDS, VOICINGS_5TH, VOICINGS_6TH } from './voicings';
import type { NoteName } from '../types';

export interface ChordStudyString {
  number: number;
  fret: number | 'x';
  midi: number | null;
  note: string | null;
  degree: string | null;
}

export interface ChordStudyData {
  slug: string;
  name: string;
  root: NoteName;
  frets: (number | 'x')[];
  strings: ChordStudyString[];
  midis: number[];
  tones: string[];
}

interface AdditionalShape {
  root: NoteName;
  frets: (number | 'x')[];
  tones: string[];
  intervals: number[];
}

const ADDITIONAL_SHAPES: Record<string, AdditionalShape> = {
  Dsus4: { root: 'D', frets: ['x', 'x', 0, 2, 3, 3], tones: ['D', 'G', 'A'], intervals: [0, 5, 7] },
  Asus4: { root: 'A', frets: ['x', 0, 2, 2, 3, 0], tones: ['A', 'D', 'E'], intervals: [0, 5, 7] },
  Cadd9: { root: 'C', frets: ['x', 3, 2, 0, 3, 0], tones: ['C', 'E', 'G', 'D'], intervals: [0, 4, 7, 2] },
  Gadd9: { root: 'G', frets: [3, 2, 0, 2, 0, 3], tones: ['G', 'B', 'D', 'A'], intervals: [0, 4, 7, 2] },
  C9: { root: 'C', frets: ['x', 3, 2, 3, 3, 'x'], tones: ['C', 'E', 'G', 'B♭', 'D'], intervals: [0, 4, 7, 10, 2] },
  E9: { root: 'E', frets: ['x', 7, 6, 7, 7, 'x'], tones: ['E', 'G♯', 'B', 'D', 'F♯'], intervals: [0, 4, 7, 10, 2] },
  Bdim: { root: 'B', frets: ['x', 2, 3, 4, 3, 'x'], tones: ['B', 'D', 'F'], intervals: [0, 3, 6] },
  Ddim: { root: 'D', frets: ['x', 'x', 0, 1, 3, 1], tones: ['D', 'F', 'A♭'], intervals: [0, 3, 6] },
  'C/E': { root: 'C', frets: [0, 3, 2, 0, 1, 0], tones: ['C', 'E', 'G'], intervals: [0, 4, 7] },
  'G/B': { root: 'G', frets: ['x', 2, 0, 0, 3, 3], tones: ['G', 'B', 'D'], intervals: [0, 4, 7] },
};

const BARRE_SHAPES: Record<string, { root: NoteName; rootString: 5 | 6; type: 'major' | 'm'; fret: number }> = {
  F: { root: 'F', rootString: 6, type: 'major', fret: 1 },
  B: { root: 'B', rootString: 5, type: 'major', fret: 2 },
  Bm: { root: 'B', rootString: 5, type: 'm', fret: 2 },
  'F♯m': { root: 'F#', rootString: 6, type: 'm', fret: 2 },
};

function createStudy(slug: string, name: string): ChordStudyData {
  const additional = ADDITIONAL_SHAPES[name];
  const open = OPEN_CHORDS.find((chord) => chord.name === name);
  const barre = BARRE_SHAPES[name];
  const shape = barre && (barre.rootString === 5 ? VOICINGS_5TH : VOICINGS_6TH)
    .find((chord) => chord.type === barre.type);
  if (!additional && !open && !shape) throw new Error(`Missing chord shape: ${name}`);
  const frets = additional ? [...additional.frets] : open ? [...open.frets] : shape!.frets.map((fret) => fret === 'x' ? 'x' : fret + barre.fret);
  const root = (additional?.root ?? open?.root ?? barre.root) as NoteName;
  const rootPc = getNoteIndex(root);
  const minor = open?.category === 'minor' || open?.category === 'm7' || barre?.type === 'm';
  const toneIntervals = additional?.intervals ?? [0, minor ? 3 : 4, 7, ...(open?.category === '7' || open?.category === 'm7' ? [10] : open?.category === 'M7' ? [11] : [])];
  const degrees: Record<number, string> = { 0: 'R', 2: '9', 3: '♭3', 4: '3', 5: '4', 6: '♭5', 7: '5', 10: '♭7', 11: 'M7' };
  // コードの度数に沿って音名を綴る。C7 の短7度は A♯ ではなく B♭。
  const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const naturalPcs = [0, 2, 4, 5, 7, 9, 11];
  const rootLetter = letters.indexOf(root[0]);
  const tones = additional?.tones ?? toneIntervals.map((interval, index) => {
    const letterIndex = (rootLetter + [0, 2, 4, 6][index]) % 7;
    const shift = (rootPc + interval - naturalPcs[letterIndex] + 12) % 12;
    if (shift !== 0 && shift !== 1 && shift !== 11) throw new Error(`Unsupported chord spelling: ${name}`);
    return letters[letterIndex] + (shift === 1 ? '♯' : shift === 11 ? '♭' : '');
  });
  const strings = frets.map((fret, index): ChordStudyString => {
    if (fret === 'x') return { number: 6 - index, fret, midi: null, note: null, degree: null };
    const midi = getMidiAt(index, fret);
    const interval = (midi - rootPc + 12) % 12;
    const degree = degrees[interval];
    const toneIndex = toneIntervals.indexOf(interval);
    if (!degree || toneIndex === -1) throw new Error(`Unexpected chord tone: ${name}, string ${6 - index}`);
    return { number: 6 - index, fret, midi, note: tones[toneIndex], degree };
  });
  return { slug, name, root, frets, strings, tones, midis: strings.flatMap((string) => string.midi === null ? [] : [string.midi]) };
}

export const CHORD_STUDIES: ChordStudyData[] = [
  ['c', 'C'], ['g', 'G'], ['d', 'D'], ['f', 'F'], ['a', 'A'], ['e', 'E'], ['b', 'B'],
  ['am', 'Am'], ['dm', 'Dm'], ['em', 'Em'], ['bm', 'Bm'], ['f-sharp-minor', 'F♯m'],
  ['c7', 'C7'], ['g7', 'G7'], ['d7', 'D7'], ['a7', 'A7'], ['e7', 'E7'], ['b7', 'B7'],
  ['cmaj7', 'Cmaj7'], ['am7', 'Am7'],
  ['dsus4', 'Dsus4'], ['asus4', 'Asus4'], ['cadd9', 'Cadd9'], ['gadd9', 'Gadd9'],
  ['c9', 'C9'], ['e9', 'E9'], ['bdim', 'Bdim'], ['ddim', 'Ddim'], ['c-over-e', 'C/E'], ['g-over-b', 'G/B'],
].map(([slug, name]) => createStudy(slug, name));

/** ミュートと開放の切替も含め、実際に押さえ方が変わる弦を返す。 */
export function compareChordStrings(from: ChordStudyData, to: ChordStudyData) {
  return from.strings.map((before, index) => ({
    number: before.number, before, after: to.strings[index],
    changed: before.fret !== to.strings[index].fret,
  }));
}

export function findChordStudy(slug: string | null): ChordStudyData | undefined {
  return CHORD_STUDIES.find((chord) => chord.slug === slug);
}
