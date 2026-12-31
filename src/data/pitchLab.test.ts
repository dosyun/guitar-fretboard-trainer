import { describe, expect, it } from 'vitest';
import { getMidiAt } from './fretboard';
import { LAB_SCALES, measureVibrato, PitchTrace, ScaleFollower, type PitchPoint } from './pitchLab';

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const raised = (cents: number) => 220 * 2 ** (cents / 1200);
function baseline(trace: PitchTrace) {
  for (let t = 0; t <= 480; t += 40) trace.observe(220, t);
}
function waves(hz = 4, width = 60): PitchPoint[] {
  return Array.from({ length: 76 }, (_, i) => ({ time: i * 40, cents: width / 2 * Math.sin(2 * Math.PI * hz * i * .04) }));
}

describe('pitch measurement lab', () => {
  it.each([100, 200])('sets a stable reference and requires a continuous 500ms hold at %i cents', target => {
    const trace = new PitchTrace();
    baseline(trace);
    expect(trace.base).toBeCloseTo(220);
    for (let i = 1; i <= 5; i++) expect(trace.observe(raised(target * i / 5), 480 + i * 40, target).held).toBe(false);
    expect(trace.observe(raised(target), 720, target).held).toBe(false);
    for (let time = 760; time <= 1160; time += 40) trace.observe(raised(target), time, target);
    expect(trace.observe(raised(target), 1200, target).held).toBe(true);
  });
  it('does not establish a reference from silence, noise-like jumps or too few samples', () => {
    const trace = new PitchTrace();
    [null, NaN, 0, 220, 440, 220, 440, 220].forEach((hz, i) => trace.observe(hz, i * 40));
    expect(trace.base).toBeNull();
    expect(trace.observe(220, 1000).held).toBe(false);
  });
  it('breaks a hold on silence, stalled callbacks, out-of-range notes and octave jumps', () => {
    for (const interruption of [null, 440, raised(-200)]) {
      const trace = new PitchTrace(); baseline(trace);
      trace.observe(raised(50), 520);
      for (let time = 560; time <= 960; time += 40) trace.observe(raised(100), time);
      expect(trace.observe(interruption, 1000).held).toBe(false);
      expect(trace.observe(raised(100), 1040).held).toBe(false);
      expect(trace.observe(raised(100), 2000).held).toBe(false);
    }
  });
  it('cannot replace a bend with a separate target note after silence or a jump', () => {
    for (const interruption of [null, 440]) {
      const trace = new PitchTrace(); baseline(trace);
      trace.observe(interruption, 520);
      for (let time = 560; time <= 1600; time += 40) expect(trace.observe(raised(100), time).held).toBe(false);
      trace.observe(220, 1640);
      trace.observe(220, 1680);
      trace.observe(raised(50), 1720);
      for (let time = 1760; time <= 2320; time += 40) trace.observe(raised(100), time);
      expect(trace.observe(raised(100), 2360).held).toBe(true);
    }
  });
  it('measures pitch width and Hz from continuous periodic input', () => {
    const measured = measureVibrato(waves());
    expect(measured?.hz).toBeCloseTo(4, 1);
    expect(measured?.period).toBeCloseTo(250, -1);
    expect(measured!.width).toBeGreaterThan(50);
    expect(measured!.width).toBeLessThanOrEqual(60);
  });
  it('rejects flat pitch, drift, sparse input, excessive width and silence-separated fragments', () => {
    expect(measureVibrato(waves(4, 5))).toBeNull();
    expect(measureVibrato(waves(4, 220))).toBeNull();
    expect(measureVibrato(waves(.5))).toBeNull();
    expect(measureVibrato(waves().map((p, i) => ({ ...p, cents: i })))).toBeNull();
    expect(measureVibrato(waves().filter((_, i) => i % 5 === 0))).toBeNull();
    expect(measureVibrato(waves().map((p, i) => i === 50 ? { ...p, cents: null } : p))).toBeNull();
  });
  it('uses exact guitar pitches and advances only through the selected scale in order', () => {
    for (const scale of LAB_SCALES) {
      const follower = new ScaleFollower(scale.notes);
      let time = 0;
      for (const note of scale.notes) {
        expect(note.midi).toBe(getMidiAt(note.string, note.fret));
        const prior = follower.index;
        for (let i = 0; i < 8; i++, time += 40) follower.observe(frequency(note.midi + 12), time);
        expect(follower.index).toBe(prior);
        for (let i = 0; i < 8; i++, time += 40) follower.observe(frequency(note.midi), time);
        expect(follower.index).toBe(prior + 1);
      }
      expect(follower.complete).toBe(true);
    }
  });
  it('requires release before accepting the same sustained pitch twice', () => {
    const follower = new ScaleFollower([{ midi: 57 }, { midi: 57 }]);
    for (let t = 0; t < 1000; t += 40) follower.observe(220, t);
    expect(follower.index).toBe(1);
    follower.observe(null, 1000);
    for (let t = 1040; t < 1400; t += 40) follower.observe(220, t);
    expect(follower.complete).toBe(true);
  });
});
