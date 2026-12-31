export interface PhraseNote { string: number; fret: number; rest?: boolean }
export interface PhraseExercise { id: string; title: string; tip: string; tonality: 'minor' | 'major'; notes: readonly PhraseNote[] }
const note = (string: number, fret: number): PhraseNote => ({ string, fret });
// Semitone intervals above A; null reserves one silent beat. Original scale drills.
const drillPosition: Record<number, PhraseNote> = {
  0: note(2, 7), 2: note(3, 4), 3: note(3, 5), 4: note(3, 6),
  5: note(3, 7), 6: note(3, 8), 7: note(3, 9), 9: note(4, 7),
  10: note(4, 8), 12: note(4, 10),
};
function drill(id: string, title: string, tip: string, tonality: PhraseExercise['tonality'], beats: readonly (number | null)[]): PhraseExercise {
  return { id, title, tip, tonality, notes: beats.map((beat) => beat === null ? { ...drillPosition[0], rest: true } : { ...drillPosition[beat] }) };
}
// Original quarter-note technique exercises. String 0 is the low E string.
export const PHRASE_EXERCISES: readonly PhraseExercise[] = [
  { id: 'landing', tonality: 'minor', title: 'コードの音に着地', tip: '各小節の4拍目を意識し、伴奏のⅠ・Ⅳ・Ⅴ・Ⅰそれぞれのルートへ着地します。', notes: [note(3,5),note(3,7),note(3,5),note(2,7), note(2,7),note(3,5),note(2,7),note(3,7), note(3,7),note(4,8),note(3,7),note(4,5), note(4,8),note(4,5),note(3,5),note(2,7)] },
  { id: 'adjacent', tonality: 'minor', title: '隣のポジションへ', tip: '同じ弦で隣の位置へ移り、高いルートまでつなぎます。4拍目は伴奏のルートに戻ります。', notes: [note(3,5),note(3,7),note(3,9),note(4,10), note(4,10),note(4,8),note(3,9),note(3,7), note(3,7),note(4,8),note(4,10),note(3,9), note(3,9),note(4,8),note(4,5),note(4,10)] },
  { id: 'blue', tonality: 'minor', title: 'ブルーノートを通過', tip: '第四音・増四度・第五音を半音ずつ弾きます。増四度は通過音にして、4拍目は伴奏のルートへ戻ります。', notes: [note(3,7),note(3,8),note(3,9),note(4,10), note(3,9),note(3,8),note(3,5),note(3,7), note(3,7),note(3,8),note(4,8),note(3,9), note(4,8),note(3,9),note(3,5),note(4,10)] },
  drill('minor-rise', '短音階の上行', '1〜3拍目を低い音から順に弾き、4拍目だけ伴奏のルートへ着地します。', 'minor', [0,3,5,0, 3,5,7,5, 5,7,10,7, 7,10,12,0]),
  drill('minor-fall', '短音階の下行', '高い音から下り、弦が変わっても各拍の長さをそろえます。4拍目はルートです。', 'minor', [12,10,7,0, 10,7,5,5, 7,5,3,7, 5,3,0,0]),
  drill('minor-return', '一音進んで戻る', '1拍目と3拍目を同じ音にし、2拍目だけ隣の音へ進みます。戻る動きを指で覚えます。', 'minor', [0,3,0,0, 3,5,3,5, 5,7,5,7, 7,10,7,0]),
  drill('minor-skip', '短音階の一音飛ばし', '音階を一音飛ばして上がり、3拍目で間を埋めます。4拍目の着地を先に確認します。', 'minor', [0,5,3,0, 3,7,5,5, 5,10,7,7, 7,12,10,0]),
  drill('minor-repeat', '同音を二回', '1・2拍目を同じ音で弾き、3拍目だけ動かします。二回目の音量をそろえます。', 'minor', [3,3,5,0, 7,7,3,5, 10,10,5,7, 12,12,3,0]),
  drill('minor-rest-first', '一拍待って入る', '各小節の1拍目は休みです。伴奏を聴いてから2拍目で入り、4拍目を外さず着地します。', 'minor', [null,3,5,0, null,7,3,5, null,10,5,7, null,12,3,0]),
  drill('minor-rest-second', '二拍目に空間', '1拍目を弾いたら2拍目で消音します。3拍目から弾き直してルートへ着地します。', 'minor', [3,null,5,0, 7,null,3,5, 10,null,5,7, 12,null,3,0]),
  drill('minor-rest-third', '着地前の休符', '3拍目は音を止めます。無音の間も拍を数え、4拍目のルートをはっきり弾きます。', 'minor', [3,5,null,0, 7,3,null,5, 10,5,null,7, 12,3,null,0]),
  drill('minor-two-notes', '二音で受け答え', '1拍目だけ短く弾き、2・3拍目を休んで4拍目に答えます。余分な弦の響きを消します。', 'minor', [3,null,null,0, 7,null,null,5, 10,null,null,7, 12,null,null,0]),
  drill('minor-root-pedal', 'ルートを挟む', '各小節の1・3拍目でキーのルートに戻ります。2拍目の音だけを替えて響きを比べます。', 'minor', [0,3,0,0, 0,5,0,5, 0,7,0,7, 0,10,0,0]),
  drill('minor-upper-root', '上のルートから戻る', '各小節を高いルートから始めます。3拍目まで下り、最後の小節は低いルートへ戻ります。', 'minor', [12,10,7,0, 12,7,3,5, 12,10,5,7, 12,7,3,0]),
  drill('minor-string-cross', '弦をまたぐ往復', '高い弦の音と低い弦の音を交互に弾きます。弦移動のときに不要な開放弦を鳴らさないようにします。', 'minor', [10,0,10,0, 12,3,12,5, 10,5,10,7, 12,7,10,0]),
  drill('minor-call-rest', '同じ問いを置く', '各小節の1・2拍目は同じ二音です。3拍目を休み、伴奏ごとに4拍目の答えだけ変えます。', 'minor', [3,7,null,0, 3,7,null,5, 3,7,null,7, 3,7,null,0]),
  drill('minor-flat-seven', '短七度の響き', '1拍目の短七度と2拍目の高いルートを聴き比べます。3拍目で下り、コードのルートへ着地します。', 'minor', [10,12,7,0, 10,12,3,5, 10,12,5,7, 10,12,3,0]),
  drill('minor-quiet-gap', '二拍待って着地', '1・2拍目を休んでから3拍目に一音置きます。伴奏の変化を聴いて4拍目のルートを狙います。', 'minor', [null,null,3,0, null,null,7,5, null,null,10,7, null,null,12,0]),
  drill('major-rise', '長音階の上行', 'メジャーペンタを順に上がります。4拍目は順にⅠの根音、Ⅳの第三音、Ⅴの根音、Ⅰの根音です。', 'major', [0,2,4,0, 2,4,7,9, 4,7,9,7, 7,9,12,0]),
  drill('major-fall', '長音階の下行', '高いルートからメジャーペンタを下ります。Ⅳの小節ではキーの第六音へ着地します。', 'major', [12,9,7,0, 9,7,4,9, 7,4,2,7, 4,2,0,0]),
  drill('major-third', '長三度を確かめる', '各小節の1・3拍目で長三度を弾きます。2拍目のルートと響きを比べてから着地します。', 'major', [4,0,4,0, 4,0,4,9, 4,0,4,7, 4,0,4,0]),
  drill('major-sixth', '第六音から着地', '1拍目を第六音にそろえます。Ⅳの小節では同じ音が和音の第三音になることを聴きます。', 'major', [9,7,4,0, 9,4,7,9, 9,12,4,7, 9,7,2,0]),
  drill('major-skip', '長音階の一音飛ばし', 'メジャーペンタを一音飛ばして弾き、3拍目で間を埋めます。弦移動の音量をそろえます。', 'major', [0,4,2,0, 2,7,4,9, 4,9,7,7, 7,12,9,0]),
  drill('major-repeat', '長音階の同音反復', '1・2拍目を同じ音にして、3拍目から着地へ進みます。反復する音を急がず弾きます。', 'major', [2,2,4,0, 4,4,7,9, 9,9,4,7, 12,12,2,0]),
  drill('major-rest-first', '長音階の二拍目から', '1拍目を休み、2拍目から二音弾いて着地します。休符の間も四分音符の拍を保ちます。', 'major', [null,2,4,0, null,4,7,9, null,9,4,7, null,12,2,0]),
  drill('major-rest-second', '長音階の途中で消音', '2拍目は弦を軽く触れて消音します。3拍目を弾き直し、4拍目の和音内の音につなげます。', 'major', [2,null,4,0, 4,null,7,9, 9,null,4,7, 12,null,2,0]),
  drill('major-rest-third', '長音階の着地前の間', '1・2拍目を弾いた後、3拍目を休みます。4拍目の着地音が伴奏に溶け込むか聴きます。', 'major', [2,4,null,0, 4,7,null,9, 9,4,null,7, 12,2,null,0]),
  drill('major-two-notes', '長音階の二音応答', '1拍目と4拍目だけ弾きます。間の二拍は完全に消音し、着地までの距離を指で準備します。', 'major', [4,null,null,0, 7,null,null,9, 2,null,null,7, 12,null,null,0]),
  drill('major-root-pedal', '長音階のルート往復', '1・3拍目をキーのルートに固定し、2拍目だけ上げていきます。4拍目は伴奏に合わせて変えます。', 'major', [0,2,0,0, 0,4,0,9, 0,7,0,7, 0,9,0,0]),
  drill('major-call-rest', '長音階の問いと間', '長三度と第五音を毎小節の問いにします。3拍目を休み、4拍目の答えを伴奏に合わせます。', 'major', [4,7,null,0, 4,7,null,9, 4,7,null,7, 4,7,null,0]),
];
export const PHRASE_CHORDS = [
  { name: 'Am', midi: [45, 52, 60], landing: 'A' },
  { name: 'Dm', midi: [50, 57, 65], landing: 'D' },
  { name: 'Em', midi: [40, 47, 55], landing: 'E' },
  { name: 'Am', midi: [45, 52, 60], landing: 'A' },
] as const;
export const PHRASE_KEYS: readonly string[] = ['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'];
export function phraseMidi(note: PhraseNote): number { return [40,45,50,55,59,64][note.string] + note.fret; }
export function phraseNoteName(note: PhraseNote): string { return PHRASE_KEYS[phraseMidi(note) % 12]; }

/** Move the whole A-based shape by one common interval, keeping every fret in 0..17. */
export function transposePhrase(exercise: PhraseExercise, root: number): {
  notes: readonly PhraseNote[];
  chords: readonly { name: string; midi: readonly number[]; landing: string }[];
} {
  if (!Number.isInteger(root) || root < 0 || root > 11) throw new RangeError('Phrase root must be an integer from 0 to 11');
  const upward = (root - 9 + 12) % 12;
  const shift = [upward, upward - 12].sort((a, b) => Math.abs(a) - Math.abs(b))
    .find((candidate) => exercise.notes.every((beat) => beat.fret + candidate >= 0 && beat.fret + candidate <= 17));
  if (shift === undefined) throw new RangeError('Phrase shape cannot fit within frets 0..17');
  const notes = exercise.notes.map((beat) => ({ ...beat, fret: beat.fret + shift }));
  const major = exercise.tonality === 'major';
  const chords = PHRASE_CHORDS.map((chord, bar) => {
    const chordRoot = (root + [0, 5, 7, 0][bar]) % 12;
    return {
      name: PHRASE_KEYS[chordRoot] + (major ? '' : 'm'),
      midi: chord.midi.map((midi, voice) => midi + shift + (major && voice === 2 ? 1 : 0)),
      landing: phraseNoteName(notes[bar * 4 + 3]),
    };
  });
  return { notes, chords };
}

interface TransportCallbacks {
  step: (index: number) => void;
  record: (beats: number, seconds: number, completed: boolean) => void;
  stopped: () => void;
}
/** One timer, no catch-up burst after suspension. Audio is owned by the view. */
export class PhraseTransport {
  index = 0;
  running = false;
  repeat = true;
  private bpm: number;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private deadline = 0;
  private remaining: number;
  private started = 0;
  private seconds = 0;
  private beats = 0;
  private fresh = true;
  private callbacks: TransportCallbacks;
  private readonly cycleBeats: 16 | 32;
  constructor(callbacks: TransportCallbacks, bpm: number, cycleBeats: 16 | 32 = 16) {
    this.cycleBeats = cycleBeats;
    this.callbacks = callbacks;
    this.bpm = bpm;
    this.remaining = 60000 / bpm;
  }
  private accrue() { if (this.running) this.seconds += Math.max(0, performance.now() - this.started) / 1000; }
  start() {
    if (this.running) return;
    this.running = true;
    this.started = performance.now();
    const next = this.started + this.remaining;
    if (this.fresh) { this.callbacks.step(this.index); this.fresh = false; }
    this.remaining = Math.max(1, next - performance.now());
    this.arm();
  }
  private arm() {
    this.deadline = performance.now() + this.remaining;
    const deadline = this.deadline;
    this.timer = setTimeout(() => {
      this.accrue(); this.started = performance.now(); this.beats++;
      this.remaining = 60000 / this.bpm;
      if (this.index === this.cycleBeats - 1) {
        this.callbacks.record(this.beats, this.seconds, true);
        this.beats = 0; this.seconds = 0; this.index = 0;
        if (!this.repeat) { this.running = false; this.fresh = true; this.callbacks.stopped(); return; }
      } else this.index++;
      this.callbacks.step(this.index);
      // Preserve the intended beat across callback work, without a late catch-up burst.
      const next = deadline + 60000 / this.bpm;
      this.remaining = next > performance.now() ? next - performance.now() : 60000 / this.bpm;
      this.arm();
    }, this.remaining);
  }
  pause() {
    if (!this.running) return;
    this.accrue(); this.remaining = Math.max(1, this.deadline - performance.now());
    this.running = false; clearTimeout(this.timer);
  }
  setTempo(bpm: number) {
    const playing = this.running;
    this.pause(); this.remaining *= this.bpm / bpm; this.bpm = bpm;
    if (playing) this.start();
  }
  reset() {
    this.pause();
    if (this.beats > 0) this.callbacks.record(this.beats, this.seconds, false);
    this.index = 0; this.beats = 0; this.seconds = 0; this.fresh = true; this.remaining = 60000 / this.bpm;
  }
}
