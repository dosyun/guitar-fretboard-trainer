export interface ChordChangePair {
  id: string;
  chords: readonly [string, string];
  advice: string;
}

export const CHORD_CHANGE_PAIRS: readonly ChordChangePair[] = [
  { id: 'c-am', chords: ['c', 'am'], advice: 'C→Am：人差し指は2弦1フレット、中指は4弦2フレットに残します。薬指だけを5弦3フレットから3弦2フレットへ動かします。6弦は弾きません。' },
  { id: 'g-d', chords: ['g', 'd'], advice: 'G→D：同じ位置に残せる指はありません。1弦3フレットから2フレットへ移り、3弦2フレットと2弦3フレットで三角形を作ります。Dでは4弦から弾きます。' },
  { id: 'em-e', chords: ['em', 'e'], advice: 'Em→E：中指を5弦2フレット、薬指を4弦2フレットに使うと、その2本を残せます。人差し指で3弦1フレットを押さえるとE、離すとEmです。' },
  { id: 'a-am', chords: ['a', 'am'], advice: 'A→Am：4弦2フレットと3弦2フレットは共通ですが、指の入れ替えが必要です。Amでは中指を4弦、薬指を3弦に置き、人差し指を2弦1フレットへ運びます。6弦は弾きません。' },
  { id: 'd-dm', chords: ['d', 'dm'], advice: 'D→Dm：薬指は2弦3フレットに残します。人差し指を1弦1フレット、中指を3弦2フレットへ入れ替えます。どちらも4弦から弾きます。' },
  { id: 'g7-c', chords: ['g7', 'c'], advice: 'G7→C：人差し指は1フレットのまま1弦から2弦へ動かします。中指を4弦2フレット、薬指を5弦3フレットへ運び、Cでは6弦を弾かないようにします。' },
];

export const CHORD_CHANGE_COUNT = 8;
export const CHORD_CHANGE_BEATS = (CHORD_CHANGE_COUNT + 1) * 4;

export function chordChangeFrame(tick: number) {
  const bounded = Math.max(0, Math.min(Math.floor(tick), CHORD_CHANGE_BEATS - 1));
  const changes = Math.floor(bounded / 4);
  return { chordIndex: changes % 2, beat: bounded % 4 + 1, changes };
}

/** A paused beat retains its display; resume waits one full beat before advancing. */
export function createChordChangeClock(onBeat: (tick: number) => void, onFinish: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let tick = -1;
  let bpm = 60;
  let running = false;
  const pause = () => {
    running = false;
    clearTimeout(timer);
    timer = undefined;
  };
  const advance = () => {
    if (!running) return;
    tick += 1;
    if (tick >= CHORD_CHANGE_BEATS) {
      pause();
      onFinish();
      return;
    }
    onBeat(tick);
    if (running) timer = setTimeout(advance, 60000 / bpm);
  };
  return {
    start(tempo: number) {
      if (running || !Number.isFinite(tempo) || tempo < 30 || tempo > 180) return;
      bpm = tempo;
      running = true;
      if (tick < 0) advance();
      else timer = setTimeout(advance, 60000 / bpm);
    },
    pause,
    reset() { pause(); tick = -1; },
  };
}
