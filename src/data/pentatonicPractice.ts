import { getMidiAt, getNoteAt } from './fretboard';

export interface PentatonicPreset {
  id: string;
  label: string;
  root: number;
  firstFret: number;
  intervals: readonly number[];
  degrees: readonly string[];
  comparison: string;
}

export const PENTATONIC_PRESETS: readonly PentatonicPreset[] = [
  { id: 'a-minor', label: 'Aマイナー（5〜8F）', root: 9, firstFret: 5,
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: 'A がルートです。Cメジャーに切り替えると、同じ音の並びでも C がルートになります。' },
  { id: 'e-minor', label: 'Eマイナー（開放〜3F）', root: 4, firstFret: 0,
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: '0F は開放弦です。Aマイナーの形を5フレット下げると、この位置になります。' },
  { id: 'c-major', label: 'Cメジャー（5〜8F）', root: 0, firstFret: 5,
    intervals: [0, 2, 4, 7, 9], degrees: ['R', 'M2', 'M3', 'P5', 'M6'],
    comparison: 'Aマイナーと同じ位置を使います。C をルートにすると A は M6 になります。' },
];

export function pentatonicCell(preset: PentatonicPreset, string: number, fret: number) {
  const midi = getMidiAt(string, fret);
  const index = preset.intervals.indexOf((midi - preset.root + 12) % 12);
  return { string, fret, midi, note: getNoteAt(string, fret), degree: preset.degrees[index] ?? null };
}

export function pentatonicPositions(preset: PentatonicPreset) {
  return Array.from({ length: 6 }, (_, string) =>
    Array.from({ length: 4 }, (_, offset) => pentatonicCell(preset, string, preset.firstFret + offset)),
  ).flat().filter((cell) => cell.degree !== null);
}

/** 基本練習として、ルートから1オクターブを上行して戻る。 */
export function pentatonicScaleMidi(preset: PentatonicPreset): number[] {
  const rootMidi = pentatonicPositions(preset).find((cell) => cell.degree === 'R')!.midi;
  const ascending = [...preset.intervals, 12].map((interval) => rootMidi + interval);
  return [...ascending, ...ascending.slice(0, -1).reverse()];
}

/** 5つの度数を2巡する。2巡目は順を変え、計10問で全度数を確認する。 */
export function pentatonicQuestions(preset: PentatonicPreset): string[] {
  return [0, 1, 2, 3, 4, 0, 3, 1, 4, 2].map((index) => preset.degrees[index]);
}

export function isPentatonicAnswer(preset: PentatonicPreset, target: string, string: number, fret: number): boolean {
  if (!Number.isInteger(string) || string < 0 || string > 5 ||
      !Number.isInteger(fret) || fret < preset.firstFret || fret > preset.firstFret + 3) return false;
  return pentatonicCell(preset, string, fret).degree === target;
}
