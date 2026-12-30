import { getMidiAt, getNoteAt } from './fretboard';

export interface PentatonicPreset {
  id: string;
  label: string;
  root: number;
  firstFret: number;
  lastFret?: number;
  stringFrets?: readonly (readonly number[])[];
  position?: number;
  intervals: readonly number[];
  degrees: readonly string[];
  comparison: string;
}

export const PENTATONIC_PRESETS: readonly PentatonicPreset[] = [
  { id: 'a-minor', label: 'Aマイナー 1（5〜8F）', root: 9, firstFret: 5, position: 1,
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: 'A がルートです。Cメジャーに切り替えると、同じ音の並びでも C がルートになります。' },
  { id: 'e-minor', label: 'Eマイナー（開放〜3F）', root: 4, firstFret: 0,
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: '0F は開放弦です。Aマイナーの形を5フレット下げると、この位置になります。' },
  { id: 'c-major', label: 'Cメジャー（5〜8F）', root: 0, firstFret: 5,
    intervals: [0, 2, 4, 7, 9], degrees: ['R', 'M2', 'M3', 'P5', 'M6'],
    comparison: 'Aマイナーと同じ位置を使います。C をルートにすると A は M6 になります。' },
  { id: 'a-minor-2', label: 'Aマイナー 2（7〜10F）', root: 9, firstFret: 7, lastFret: 10, position: 2,
    stringFrets: [[8, 10], [7, 10], [7, 10], [7, 9], [8, 10], [8, 10]],
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: '1の高い側の音を共有します。3弦9Fの E は P5 です。' },
  { id: 'a-minor-3', label: 'Aマイナー 3（9〜13F）', root: 9, firstFret: 9, lastFret: 13, position: 3,
    stringFrets: [[10, 12], [10, 12], [10, 12], [9, 12], [10, 13], [10, 12]],
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: '2弦だけ13Fまで使います。5弦12Fの A を基準に確かめます。' },
  { id: 'a-minor-4', label: 'Aマイナー 4（12〜15F）', root: 9, firstFret: 12, lastFret: 15, position: 4,
    stringFrets: [[12, 15], [12, 15], [12, 14], [12, 14], [13, 15], [12, 15]],
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: '3弦14Fの A がルートです。12Fより上でも音の役割は変わりません。' },
  { id: 'a-minor-5', label: 'Aマイナー 5（14〜17F）', root: 9, firstFret: 14, lastFret: 17, position: 5,
    stringFrets: [[15, 17], [15, 17], [14, 17], [14, 17], [15, 17], [15, 17]],
    intervals: [0, 3, 5, 7, 10], degrees: ['R', 'm3', 'P4', 'P5', 'm7'],
    comparison: '6弦17Fと1弦17Fの A は、1の5Fより1オクターブ上です。' },
];

export function pentatonicCell(preset: PentatonicPreset, string: number, fret: number) {
  const midi = getMidiAt(string, fret);
  const index = preset.intervals.indexOf((midi - preset.root + 12) % 12);
  const insideShape = !preset.stringFrets || preset.stringFrets[string]?.includes(fret);
  return { string, fret, midi, note: getNoteAt(string, fret), degree: insideShape ? preset.degrees[index] ?? null : null };
}

export function pentatonicPositions(preset: PentatonicPreset) {
  return Array.from({ length: 6 }, (_, string) =>
    Array.from({ length: (preset.lastFret ?? preset.firstFret + 3) - preset.firstFret + 1 }, (_, offset) => pentatonicCell(preset, string, preset.firstFret + offset)),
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
      !Number.isInteger(fret) || fret < preset.firstFret || fret > (preset.lastFret ?? preset.firstFret + 3)) return false;
  return pentatonicCell(preset, string, fret).degree === target;
}

/** 隣接する形の一方向。最上部の5からは4へ戻る。 */
export function adjacentPentatonicPreset(preset: PentatonicPreset): PentatonicPreset | null {
  if (!preset.position) return null;
  const position = preset.position === 5 ? 4 : preset.position + 1;
  return PENTATONIC_PRESETS.find((item) => item.position === position) ?? null;
}

/** 移動元は移動先の形にない座標から選び、同じ場所の再タップを避ける。 */
export function pentatonicMoveSource(preset: PentatonicPreset, target: string) {
  const destination = adjacentPentatonicPreset(preset);
  if (!destination) return null;
  return pentatonicPositions(preset).find((cell) => cell.degree === target &&
    !isPentatonicAnswer(destination, target, cell.string, cell.fret)) ?? null;
}

export function pentatonicReviewQuestions(preset: PentatonicPreset, missedDegrees: readonly string[]): string[] {
  return pentatonicQuestions(preset).filter((degree) => missedDegrees.includes(degree));
}
