import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHORD_CHANGE_PAIRS, chordChangeFrame, createChordChangeClock } from './chordChanges';
import { findChordStudy } from './chordStudy';

afterEach(() => vi.useRealTimers());

describe('chord changes', () => {
  it('uses the six requested open chord pairs with playable shapes', () => {
    expect(CHORD_CHANGE_PAIRS.map((pair) => pair.id)).toEqual(['c-am', 'g-d', 'em-e', 'a-am', 'd-dm', 'g7-c']);
    for (const pair of CHORD_CHANGE_PAIRS) {
      for (const slug of pair.chords) expect(findChordStudy(slug)?.midis.length).toBeGreaterThanOrEqual(4);
    }
  });
  it('keeps each chord for four beats and switches eight times', () => {
    vi.useFakeTimers();
    const frames: ReturnType<typeof chordChangeFrame>[] = [];
    const finish = vi.fn();
    const clock = createChordChangeClock((tick) => frames.push(chordChangeFrame(tick)), finish);
    clock.start(60);
    expect(frames).toEqual([{ chordIndex: 0, beat: 1, changes: 0 }]);
    vi.advanceTimersByTime(35999);
    expect(finish).not.toHaveBeenCalled();
    expect(frames).toHaveLength(36);
    expect(frames.slice(0, 5).map((frame) => frame.chordIndex)).toEqual([0, 0, 0, 0, 1]);
    expect(frames.at(-1)).toEqual({ chordIndex: 0, beat: 4, changes: 8 });
    vi.advanceTimersByTime(1);
    expect(finish).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(10000);
    expect(frames).toHaveLength(36);
  });
  it('pauses without callbacks and resumes with the next beat', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const finish = vi.fn();
    const clock = createChordChangeClock(beat, finish);
    clock.start(120);
    vi.advanceTimersByTime(500);
    clock.pause();
    vi.advanceTimersByTime(60000);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1]);
    clock.start(120);
    vi.advanceTimersByTime(500);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1, 2]);
    clock.reset();
    vi.advanceTimersByTime(60000);
    expect(finish).not.toHaveBeenCalled();
    clock.start(60);
    expect(beat).toHaveBeenLastCalledWith(0);
    clock.reset();
  });
  it('rejects invalid tempos and repeated starts without adding timers', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const clock = createChordChangeClock(beat, vi.fn());
    for (const invalid of [NaN, Infinity, 0, 29, 181]) clock.start(invalid);
    expect(beat).not.toHaveBeenCalled();
    clock.start(60);
    clock.start(60);
    vi.advanceTimersByTime(1000);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1]);
    clock.reset();
  });
});
