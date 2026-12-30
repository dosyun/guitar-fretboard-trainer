import { findChordStudy } from './chordStudy';

export const RHYTHM_PATTERNS = [
  { id: 'eighth', name: '8ビート', subdivisions: 2, offbeatOnly: false, advice: '数字でダウン、裏の「&」でアップ。手の往復を止めずに弾きます。' },
  { id: 'sixteenth', name: '16ビート', subdivisions: 4, offbeatOnly: false, advice: '1拍を4つに分けます。数字と「&」はダウン、「e」と「a」はアップで弾きます。' },
  { id: 'offbeat', name: '裏拍', subdivisions: 2, offbeatOnly: true, advice: '数字では空振りし、「&」だけを弾きます。右手の往復は続けます。' },
] as const;

export const BACKING_EXERCISES = [
  { id: 'c-basic', name: 'Cの基本和音', chords: ['c', 'am', 'dm', 'g7'] },
  { id: 'g-basic', name: 'Gの基本和音', chords: ['g', 'em', 'c', 'd'] },
  { id: 'a-minor', name: 'Amの基本和音', chords: ['am', 'dm', 'e', 'am'] },
  { id: 'sevenths', name: '7thの響き', chords: ['cmaj7', 'am7', 'd7', 'g7'] },
] as const;

export const PERFORMANCE_BARS = 8;
export const PERFORMANCE_COUNT_IN = 4;
export const PERFORMANCE_BEATS = PERFORMANCE_BARS * 4;
export type TargetDegree = 'root' | 'third' | 'fifth';

export function rhythmStep(tick: number, patternIndex: number) {
  const pattern = RHYTHM_PATTERNS[patternIndex];
  const inBar = ((tick % (pattern.subdivisions * 4)) + pattern.subdivisions * 4) % (pattern.subdivisions * 4);
  const division = inBar % pattern.subdivisions;
  return { beat: Math.floor(inBar / pattern.subdivisions) + 1, division,
    label: division === 0 ? String(Math.floor(inBar / pattern.subdivisions) + 1) : pattern.subdivisions === 2 ? '&' : ['', 'e', '&', 'a'][division],
    strum: !pattern.offbeatOnly || division === 1,
    down: division % 2 === 0,
    accent: division === 0,
  };
}

export function backingFrame(tick: number, exerciseIndex: number, target: TargetDegree) {
  const exercise = BACKING_EXERCISES[exerciseIndex];
  const index = Math.floor(Math.max(0, tick) / 4) % exercise.chords.length;
  const chord = findChordStudy(exercise.chords[index])!;
  const degrees = target === 'root' ? ['R'] : target === 'third' ? ['3', '♭3'] : ['5'];
  const positions = chord.strings.filter((string) => string.degree !== null && degrees.includes(string.degree));
  return { chord, next: findChordStudy(exercise.chords[(index + 1) % exercise.chords.length])!, index,
    note: positions[0]?.note ?? '', positions };
}
