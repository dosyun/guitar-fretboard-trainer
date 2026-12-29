import { getMidiAt, getNoteAt, getNoteIndex } from './fretboard';
import { OPEN_CHORDS, VOICINGS_6TH } from './voicings';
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

function createStudy(slug: string, name: string): ChordStudyData {
  const open = OPEN_CHORDS.find((chord) => chord.name === name);
  const eShape = VOICINGS_6TH.find((chord) => chord.type === 'major');
  if (!open && (name !== 'F' || !eShape)) throw new Error(`Missing chord shape: ${name}`);
  const frets = open ? [...open.frets] : eShape!.frets.map((fret) => fret === 'x' ? 'x' : fret + 1);
  const root = (open?.root ?? 'F') as NoteName;
  const rootPc = getNoteIndex(root);
  const degrees: Record<number, string> = { 0: 'R', 3: '♭3', 4: '3', 7: '5' };
  const strings = frets.map((fret, index): ChordStudyString => {
    if (fret === 'x') return { number: 6 - index, fret, midi: null, note: null, degree: null };
    const midi = getMidiAt(index, fret);
    const degree = degrees[(midi - rootPc + 12) % 12];
    if (!degree) throw new Error(`Unexpected chord tone: ${name}, string ${6 - index}`);
    return { number: 6 - index, fret, midi, note: getNoteAt(index, fret).replace('#', '♯'), degree };
  });
  const tones = ['R', name.endsWith('m') ? '♭3' : '3', '5'].map((degree) => {
    const sound = strings.find((string) => string.degree === degree);
    if (!sound?.note) throw new Error(`Missing chord tone: ${name}, ${degree}`);
    return sound.note;
  });
  return { slug, name, root, frets, strings, tones, midis: strings.flatMap((string) => string.midi === null ? [] : [string.midi]) };
}

export const CHORD_STUDIES: ChordStudyData[] = [
  ['c', 'C'], ['g', 'G'], ['d', 'D'], ['f', 'F'], ['am', 'Am'], ['dm', 'Dm'], ['em', 'Em'],
].map(([slug, name]) => createStudy(slug, name));

export function findChordStudy(slug: string | null): ChordStudyData | undefined {
  return CHORD_STUDIES.find((chord) => chord.slug === slug);
}
