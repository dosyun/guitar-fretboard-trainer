import { CHORD_STUDIES, findChordStudy } from './chordStudy';

export const RHYTHM_PATTERNS = [
  { id: 'eighth', name: '8ビート', subdivisions: 2, offbeatOnly: false, advice: '数字でダウン、裏の「&」でアップ。手の往復を止めずに弾きます。' },
  { id: 'sixteenth', name: '16ビート', subdivisions: 4, offbeatOnly: false, advice: '1拍を4つに分けます。数字と「&」はダウン、「e」と「a」はアップで弾きます。' },
  { id: 'offbeat', name: '裏拍', subdivisions: 2, offbeatOnly: true, advice: '数字では空振りし、「&」だけを弾きます。右手の往復は続けます。' },
  { id: 'stroke', name: 'ストロークの基礎', subdivisions: 2, offbeatOnly: false, advice: '↓はダウン、↑はアップ、—は空振り、>はアクセント、×は弦を軽く触れてミュート。手の往復を続けます。' },
] as const;

export const BACKING_EXERCISES = [
  { id: 'c-basic', name: 'Cの基本和音', chords: ['c', 'am', 'dm', 'g7'] },
  { id: 'g-basic', name: 'Gの基本和音', chords: ['g', 'em', 'c', 'd'] },
  { id: 'a-minor', name: 'Amの基本和音', chords: ['am', 'dm', 'e', 'am'] },
  { id: 'sevenths', name: '7thの響き', chords: ['cmaj7', 'am7', 'd7', 'g7'] },
] as const;

export function rhythmPreset(preset?: string): number | undefined {
  const index = RHYTHM_PATTERNS.findIndex(pattern => pattern.id === preset);
  return index < 0 ? undefined : index;
}

export function backingExercisePreset(preset?: string): number | undefined {
  const index = BACKING_EXERCISES.findIndex(exercise => exercise.id === preset);
  return index < 0 ? undefined : index;
}

export const PERFORMANCE_BARS = 8;
export const PERFORMANCE_COUNT_IN = 4;
export const PERFORMANCE_BEATS = PERFORMANCE_BARS * 4;
export type TargetDegree = 'root' | 'third' | 'fifth';
export const BLUES_CHORDS = ['a7', 'a7', 'a7', 'a7', 'd7', 'd7', 'a7', 'a7', 'e7', 'd7', 'a7', 'e7'];
export const DEFAULT_CUSTOM_CHORDS = ['c', 'am', 'dm', 'g7'];
export const CUSTOM_CHORD_OPTIONS = CHORD_STUDIES;
export type BackingPreset = 'standard' | 'blues' | 'custom' | 'temporary';

export function parseTemporaryChords(preset?: string): string[] | null {
  if (!preset?.startsWith('play:')) return null;
  const slugs = preset.slice(5).split(',');
  return slugs.length >= 2 && slugs.length <= 8 && slugs.every((slug) => findChordStudy(slug)) ? slugs : null;
}

export function validateCustomChords(value: unknown): string[] {
  return Array.isArray(value) && value.length >= 2 && value.length <= 8 && value.every((slug) => typeof slug === 'string' && findChordStudy(slug))
    ? [...value] : [...DEFAULT_CUSTOM_CHORDS];
}

export function loadCustomChords(): string[] {
  try { return validateCustomChords(JSON.parse(localStorage.getItem('gft-custom-backing-v1') ?? 'null')); }
  catch { return [...DEFAULT_CUSTOM_CHORDS]; }
}

export function saveCustomChords(chords: string[]) {
  try { localStorage.setItem('gft-custom-backing-v1', JSON.stringify(validateCustomChords(chords))); }
  catch { /* 端末内保存が使えない場合も練習は続ける。 */ }
}

/** 三連符の1つ目と3つ目を鳴らし、次の打音の前に和音を切る。 */
export function shufflePulse(tick: number, bpm: number): { duration: number; accent: boolean } | null {
  const division = tick % 3;
  if (division === 1) return null;
  return { duration: 60 / bpm * (division === 0 ? 2 / 3 : 1 / 3) * 0.8, accent: tick % 12 === 0 };
}

export function rhythmStep(tick: number, patternIndex: number) {
  const pattern = RHYTHM_PATTERNS[patternIndex];
  const inBar = ((tick % (pattern.subdivisions * 4)) + pattern.subdivisions * 4) % (pattern.subdivisions * 4);
  const division = inBar % pattern.subdivisions;
  const stroke = pattern.id === 'stroke';
  const strum = stroke ? ![1, 4].includes(inBar) : !pattern.offbeatOnly || division === 1;
  return { beat: Math.floor(inBar / pattern.subdivisions) + 1, division,
    label: division === 0 ? String(Math.floor(inBar / pattern.subdivisions) + 1) : pattern.subdivisions === 2 ? '&' : ['', 'e', '&', 'a'][division],
    strum,
    down: division % 2 === 0,
    accent: stroke ? inBar === 2 || inBar === 6 : division === 0,
    mute: stroke && inBar === 6,
  };
}

export function backingFrame(tick: number, exerciseIndex: number, target: TargetDegree, chords: readonly string[] = BACKING_EXERCISES[exerciseIndex].chords) {
  const index = Math.floor(Math.max(0, tick) / 4) % chords.length;
  const chord = findChordStudy(chords[index])!;
  const degrees = target === 'root' ? ['R'] : target === 'third' ? ['3', '♭3'] : ['5'];
  const positions = chord.strings.filter((string) => string.degree !== null && degrees.includes(string.degree));
  return { chord, next: findChordStudy(chords[(index + 1) % chords.length])!, index,
    note: positions[0]?.note ?? '', positions };
}
