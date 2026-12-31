import { createPerformanceClock } from './performanceClock';

export interface ChordChangePair {
  id: string;
  chords: readonly string[];
  level?: 'beginner' | 'intermediate' | 'advanced';
  advice: string;
}

export const CHORD_CHANGE_PAIRS: readonly ChordChangePair[] = [
  { id: 'c-am', chords: ['c', 'am'], advice: 'C→Am：人差し指は2弦1フレット、中指は4弦2フレットに残します。薬指だけを5弦3フレットから3弦2フレットへ動かします。6弦は弾きません。' },
  { id: 'g-d', chords: ['g', 'd'], advice: 'G→D：同じ位置に残せる指はありません。1弦3フレットから2フレットへ移り、3弦2フレットと2弦3フレットで三角形を作ります。Dでは4弦から弾きます。' },
  { id: 'em-e', chords: ['em', 'e'], advice: 'Em→E：中指を5弦2フレット、薬指を4弦2フレットに使うと、その2本を残せます。人差し指で3弦1フレットを押さえるとE、離すとEmです。' },
  { id: 'a-am', chords: ['a', 'am'], advice: 'A→Am：4弦2フレットと3弦2フレットは共通ですが、指の入れ替えが必要です。Amでは中指を4弦、薬指を3弦に置き、人差し指を2弦1フレットへ運びます。6弦は弾きません。' },
  { id: 'd-dm', chords: ['d', 'dm'], advice: 'D→Dm：薬指は2弦3フレットに残します。人差し指を1弦1フレット、中指を3弦2フレットへ入れ替えます。どちらも4弦から弾きます。' },
  { id: 'g7-c', chords: ['g7', 'c'], advice: 'G7→C：人差し指は1フレットのまま1弦から2弦へ動かします。中指を4弦2フレット、薬指を5弦3フレットへ運び、Cでは6弦を弾かないようにします。' },
  { id: 'open-em-am-c-g', level: 'beginner', chords: ['em', 'am', 'c', 'g'], advice: '開放コードを4拍ずつ保ちます。最後のGから最初のEmへ戻る動きも確認します。' },
  { id: 'open-e-a-d-a', level: 'beginner', chords: ['e', 'a', 'd', 'a'], advice: 'Eは6弦、Aは5弦、Dは4弦から弾きます。コードを替えるときに、弾き始める弦も確認します。' },
  { id: 'barre-c-f-dm-g7', level: 'intermediate', chords: ['c', 'f', 'dm', 'g7'], advice: 'Fで人差し指のバレーを作り、Dmでは力を緩めます。音が詰まる区間だけを取り出して練習します。' },
  { id: 'barre-g-bm-c-d', level: 'intermediate', chords: ['g', 'bm', 'c', 'd'], advice: 'Bmのバレーへ移る前に2フレットの位置を見ます。BmとCでは弾き始める5弦を保ちます。' },
  { id: 'seventh-am7-d7-g-cmaj7', level: 'advanced', chords: ['am7', 'd7', 'g', 'cmaj7'], advice: '7thコードを含む4つの形を往復します。次のコードを先読みし、弾かない弦を毎回確認します。' },
  { id: 'barre-f-bm-e-a', level: 'advanced', chords: ['f', 'bm', 'e', 'a'], advice: '6弦ルートのFから5弦ルートのBmへ移ります。バレーを緩めてから次の位置へ運びます。' },
];

export const CHORD_CHANGE_COUNT = 8;
export const CHORD_CHANGE_BEATS = (CHORD_CHANGE_COUNT + 1) * 4;
export const CHORD_CHANGE_TEMPOS = Array.from({ length: 16 }, (_, index) => 30 + index * 10);

/** Resolve search links using existing adjacent sections, including wraparound. */
export function chordChangePreset(preset?: string): { pairIndex: number; section: number | null } | undefined {
  if (preset === 'barre') return { pairIndex: CHORD_CHANGE_PAIRS.findIndex((pair) => pair.id === 'barre-c-f-dm-g7'), section: null };
  if (!preset) return undefined;
  if (preset.startsWith('pair:')) {
    const pairIndex = CHORD_CHANGE_PAIRS.findIndex(pair => pair.id === preset.slice(5));
    return pairIndex < 0 ? undefined : { pairIndex, section: null };
  }
  for (const [pairIndex, pair] of CHORD_CHANGE_PAIRS.entries()) {
    const section = pair.chords.findIndex((slug, index) => `${slug}-${pair.chords[(index + 1) % pair.chords.length]}` === preset);
    if (section !== -1) return { pairIndex, section };
  }
  // Reversing a two-chord loop practices the same change in both directions.
  for (const [pairIndex, pair] of CHORD_CHANGE_PAIRS.entries()) {
    const section = pair.chords.findIndex((slug, index) => `${pair.chords[(index + 1) % pair.chords.length]}-${slug}` === preset);
    if (section !== -1) return { pairIndex, section };
  }
  return undefined;
}

export function chordChangeFrame(tick: number, chordCount = 2) {
  const bounded = Math.max(0, Math.min(Math.floor(tick), CHORD_CHANGE_BEATS - 1));
  const changes = Math.floor(bounded / 4);
  return { chordIndex: changes % chordCount, beat: bounded % 4 + 1, changes };
}

/** Includes the wrap from the final chord back to the first. */
export function chordChangeSection(chords: readonly string[], index: number | null) {
  if (index === null) return [...chords];
  const bounded = Math.max(0, Math.min(Math.floor(index), chords.length - 1));
  return [chords[bounded], chords[(bounded + 1) % chords.length]];
}

/** Compatibility wrapper; the common clock retains the remaining beat on pause. */
export function createChordChangeClock(onBeat: (tick: number) => void, onFinish: () => void) {
  return createPerformanceClock({ totalBeats: CHORD_CHANGE_BEATS, onBeat: (tick) => onBeat(tick), onFinish });
}
