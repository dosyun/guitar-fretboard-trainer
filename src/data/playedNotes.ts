import { getMidiAt } from './fretboard';

export const NOTE_COUNT = 10;
export const ANSWER_CENTS = 25;
export const TUNE_CENTS = 5;

export function noteRound(maxFret: number) {
  const pool = Array.from({ length: 6 * (maxFret + 1) }, (_, i) => {
    const string = i % 6;
    const fret = Math.floor(i / 6);
    return { string, fret, midi: getMidiAt(string, fret) };
  });
  const questions: typeof pool = [];
  let remaining = [...pool];
  while (questions.length < NOTE_COUNT) {
    if (!remaining.length) remaining = [...pool];
    const candidates = remaining.filter(note => note.midi !== questions.at(-1)?.midi);
    const choices = candidates.length ? candidates : remaining;
    const choice = choices[Math.floor(Math.random() * choices.length)];
    remaining.splice(remaining.indexOf(choice), 1);
    questions.push(choice);
  }
  return questions;
}

// Require consecutive, steady frames. A silent gap, a new pitch, or a stalled
// audio callback must start a fresh observation window.
export class PitchGate {
  private center = 0;
  private since = 0;
  private last = -Infinity;
  private frames = 0;
  private previous?: number;
  constructor(previous?: number) { this.previous = previous; }

  observe(hz: number | null, now: number) {
    // A ringing note from the previous question is not a new answer.
    if (this.previous && hz && Math.abs(1200 * Math.log2(hz / this.previous)) < 60) return null;
    this.previous = undefined;
    if (!hz || !Number.isFinite(hz) || hz < 0) {
      this.frames = 0;
      return null;
    }
    if (!this.frames || now - this.last > 180 || Math.abs(1200 * Math.log2(hz / this.center)) > 18) {
      this.since = now;
      this.frames = 0;
    }
    this.center = this.frames ? .6 * this.center + .4 * hz : hz;
    this.last = now;
    this.frames++;
    return this.frames >= 4 && now - this.since >= 180 ? this.center : null;
  }
}
