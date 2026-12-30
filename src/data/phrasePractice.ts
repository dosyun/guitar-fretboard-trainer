export interface PhraseNote { string: number; fret: number }
export interface PhraseExercise { id: string; title: string; tip: string; notes: readonly PhraseNote[] }
const note = (string: number, fret: number): PhraseNote => ({ string, fret });
// Original quarter-note technique exercises. String 0 is the low E string.
export const PHRASE_EXERCISES: readonly PhraseExercise[] = [
  { id: 'landing', title: 'コードの音に着地', tip: '各小節の4拍目を長く意識して、AmではA、DmではD、EmではEに着地します。', notes: [note(3,5),note(3,7),note(3,5),note(2,7), note(2,7),note(3,5),note(2,7),note(3,7), note(3,7),note(4,8),note(3,7),note(4,5), note(4,8),note(4,5),note(3,5),note(2,7)] },
  { id: 'adjacent', title: '隣のポジションへ', tip: '3弦7FのDから9FのEへ移動し、2弦10FのAまでつなぎます。移動しても着地音は同じです。', notes: [note(3,5),note(3,7),note(3,9),note(4,10), note(4,10),note(4,8),note(3,9),note(3,7), note(3,7),note(4,8),note(4,10),note(3,9), note(3,9),note(4,8),note(4,5),note(4,10)] },
  { id: 'blue', title: 'ブルーノートを通過', tip: '3弦8FのE♭は通過音です。D・E♭・Eを順に弾き、最後はコードの音へ戻ります。', notes: [note(3,7),note(3,8),note(3,9),note(4,10), note(3,9),note(3,8),note(3,5),note(3,7), note(3,7),note(3,8),note(4,8),note(3,9), note(4,8),note(3,9),note(3,5),note(4,10)] },
];
export const PHRASE_CHORDS = [
  { name: 'Am', midi: [45, 52, 60], landing: 'A' },
  { name: 'Dm', midi: [50, 57, 65], landing: 'D' },
  { name: 'Em', midi: [40, 47, 55], landing: 'E' },
  { name: 'Am', midi: [45, 52, 60], landing: 'A' },
] as const;
export function phraseMidi(note: PhraseNote): number { return [40,45,50,55,59,64][note.string] + note.fret; }
export function phraseNoteName(note: PhraseNote): string { return ['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'][phraseMidi(note) % 12]; }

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
  constructor(callbacks: TransportCallbacks, bpm: number) {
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
      if (this.index === 15) {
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
