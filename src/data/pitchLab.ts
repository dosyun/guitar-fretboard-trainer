import { getMidiAt } from './fretboard';
import { PitchGate } from './playedNotes';

export type LabMode = 'bend' | 'vibrato' | 'scale';
export type PitchPoint = { time: number; cents: number | null };
export const LAB_SCALES = [
  { name: 'Aマイナーペンタトニック', positions: [[0, 5], [0, 8], [1, 5], [1, 7], [2, 5], [2, 7]] },
  { name: 'Cメジャースケール', positions: [[1, 3], [1, 5], [1, 7], [2, 3], [2, 5], [2, 7], [3, 4], [3, 5]] },
].map(scale => ({ ...scale, notes: scale.positions.map(([string, fret]) => ({ string, fret, midi: getMidiAt(string, fret) })) }));

export const pitchCents = (hz: number, base: number) => 1200 * Math.log2(hz / base);

/** Continuous input only: gaps and implausible frame-to-frame jumps break a measurement. */
export class PitchTrace {
  base: number | null = null;
  points: PitchPoint[] = [];
  private candidate: number[] = [];
  private since = 0;
  private last = -Infinity;
  private previous: number | null = null;
  private holdStart: number | null = null;
  private bendArmed = false;
  private passedRise = false;

  observe(hz: number | null, time: number, bendTarget = 100): { cents: number | null; held: boolean } {
    const valid = hz !== null && Number.isFinite(hz) && hz >= 70 && hz <= 1200 && Number.isFinite(time);
    const gap = time <= this.last || time - this.last > 150;
    const jump = valid && this.previous !== null && Math.abs(pitchCents(hz, this.previous)) > 85;
    this.last = time;
    this.previous = valid ? hz : null;
    if (!valid || gap || jump) {
      this.candidate = [];
      this.holdStart = null;
      this.bendArmed = false;
      this.passedRise = false;
      this.points = [...this.points.filter(p => p.time > time - 6000), { time, cents: null }];
      return { cents: null, held: false };
    }
    if (!this.base) {
      if (!this.candidate.length || Math.abs(pitchCents(hz, this.candidate[0])) > 18) {
        this.candidate = [];
        this.since = time;
      }
      this.candidate.push(hz);
      if (this.candidate.length >= 6 && time - this.since >= 400) {
        this.base = this.candidate.reduce((a, b) => a + b, 0) / this.candidate.length;
      }
    }
    const cents = this.base ? pitchCents(hz, this.base) : null;
    // A different note or octave is not a bend or vibrato measurement.
    const accepted = cents !== null && cents >= -100 && cents <= 300 ? cents : null;
    this.points = [...this.points.filter(p => p.time > time - 6000), { time, cents: accepted }];
    if (accepted === null) { this.bendArmed = false; this.passedRise = false; }
    if (accepted !== null && Math.abs(accepted) <= 20) { this.bendArmed = true; this.passedRise = false; }
    if (this.bendArmed && accepted !== null && accepted > 25 && accepted < bendTarget - 25) this.passedRise = true;
    if (this.bendArmed && this.passedRise && accepted !== null && Math.abs(accepted - bendTarget) <= 25) this.holdStart ??= time;
    else this.holdStart = null;
    return { cents: accepted, held: this.holdStart !== null && time - this.holdStart >= 500 };
  }
}

/** Last contiguous segment, at least three complete cycles; never bridge silence. */
export function measureVibrato(points: PitchPoint[]): { width: number; hz: number; period: number } | null {
  const lastBreak = points.findLastIndex(p => p.cents === null);
  const segment = points.slice(lastBreak + 1);
  if (segment.length < 20) return null;
  const end = segment.at(-1)!.time;
  const window = segment.filter(p => p.time >= end - 3000);
  if (end - window[0].time < 1800) return null;
  if (window.some((p, i) => i > 0 && (p.time - window[i - 1].time > 150 || p.time <= window[i - 1].time))) return null;
  const values = window.map(p => p.cents!);
  const sorted = [...values].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * .1)];
  const high = sorted[Math.floor(sorted.length * .9)];
  const width = high - low;
  if (width < 20 || width > 150) return null;
  const middle = (high + low) / 2;
  const crossings: number[] = [];
  let armed = false;
  window.forEach(p => {
    if (p.cents! < middle - width * .15) armed = true;
    if (armed && p.cents! > middle + width * .15) { crossings.push(p.time); armed = false; }
  });
  if (crossings.length < 4) return null;
  const periods = crossings.slice(1).map((time, i) => time - crossings[i]);
  const period = periods.reduce((a, b) => a + b, 0) / periods.length;
  const hz = 1000 / period;
  if (hz < 2 || hz > 7 || periods.some(p => Math.abs(p - period) > period * .25)) return null;
  return { width, hz, period };
}

export class ScaleFollower {
  index = 0;
  private gate = new PitchGate();
  readonly notes: { midi: number }[];
  constructor(notes: { midi: number }[]) { this.notes = notes; }
  observe(hz: number | null, time: number): boolean {
    const target = this.notes[this.index];
    if (!target) return false;
    const stable = this.gate.observe(hz, time);
    if (!stable || Math.abs(pitchCents(stable, 440 * 2 ** ((target.midi - 69) / 12))) > 25) return false;
    this.index++;
    this.gate = new PitchGate(stable);
    return true;
  }
  get complete() { return this.index === this.notes.length && this.notes.length > 0; }
}
