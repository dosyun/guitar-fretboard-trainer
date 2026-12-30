import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPerformanceClock } from './performanceClock';

afterEach(() => vi.useRealTimers());

describe('演奏用の共通時計', () => {
  it('反復再生は32拍を越えて続き、三連分割も停止・再開で位置を保つ', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const finish = vi.fn();
    const clock = createPerformanceClock({ totalBeats: Infinity, subdivisions: 3, onBeat: beat, onFinish: finish });
    clock.start(120);
    vi.advanceTimersByTime(24250);
    expect(beat.mock.calls.at(-1)?.[0]).toBe(145);
    clock.pause();
    const elapsed = clock.elapsedSeconds();
    vi.advanceTimersByTime(10000);
    expect(clock.elapsedSeconds()).toBe(elapsed);
    expect(beat.mock.calls.at(-1)?.[0]).toBe(145);
    clock.start(120);
    vi.advanceTimersByTime(1000);
    expect(beat.mock.calls.at(-1)?.[0]).toBe(151);
    expect(finish).not.toHaveBeenCalled();
    clock.reset();
  });
  it('BPMを保ったまま16分音符へ細分し、4拍の準備を正確に数える', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const clock = createPerformanceClock({ totalBeats: 32, subdivisions: 4, onBeat: beat, onFinish: vi.fn() });
    clock.start(120);
    vi.advanceTimersByTime(1999);
    expect(beat).toHaveBeenCalledTimes(16);
    vi.advanceTimersByTime(1);
    expect(beat.mock.calls.at(-1)?.[0]).toBe(16);
    expect(clock.elapsedSeconds()).toBe(2);
    clock.reset();
  });
  it('先行予約と拍表示を同じ絶対時刻に合わせ、カウントインを含めて完走する', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const schedule = vi.fn();
    const finish = vi.fn();
    const clock = createPerformanceClock({ totalBeats: 40, onBeat: beat, onSchedule: schedule, onFinish: finish });
    clock.start(60);
    vi.advanceTimersByTime(900);
    expect(schedule.mock.calls.map(([tick]) => tick)).toEqual([0, 1]);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0]);
    vi.advanceTimersByTime(39100);
    expect(beat).toHaveBeenCalledTimes(40);
    expect(finish).toHaveBeenCalledOnce();
    expect(clock.elapsedSeconds()).toBe(40);
    for (let tick = 0; tick < 40; tick++) {
      expect(schedule.mock.calls[tick][1] - schedule.mock.calls[0][1]).toBe(tick * 1000);
      expect(beat.mock.calls[tick][1]).toBe(schedule.mock.calls[tick][1]);
    }
  });

  it('拍の途中で止めても残り時間を保ち、予約を再開する', () => {
    vi.useFakeTimers();
    const beat = vi.fn();
    const schedule = vi.fn();
    const clock = createPerformanceClock({ totalBeats: 8, onBeat: beat, onSchedule: schedule, onFinish: vi.fn() });
    clock.start(60);
    vi.advanceTimersByTime(950);
    clock.pause();
    vi.advanceTimersByTime(10000);
    expect(clock.elapsedSeconds()).toBeCloseTo(0.95);
    expect(beat).toHaveBeenCalledTimes(1);
    clock.start(60);
    vi.advanceTimersByTime(49);
    expect(beat).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(beat.mock.calls.map(([tick]) => tick)).toEqual([0, 1]);
    expect(schedule.mock.calls.map(([tick]) => tick)).toEqual([0, 1, 1]);
    clock.reset();
    expect(clock.elapsedSeconds()).toBe(0);
    vi.advanceTimersByTime(10000);
    expect(beat).toHaveBeenCalledTimes(2);
  });

  it('コールバックの処理時間を次の拍へ累積しない', () => {
    vi.useFakeTimers();
    let delay = 0;
    const times: number[] = [];
    const clock = createPerformanceClock({ totalBeats: 4, now: () => Date.now() + delay,
      onBeat: (_tick, time) => { times.push(time); delay += 70; }, onFinish: vi.fn() });
    clock.start(60);
    vi.advanceTimersByTime(4000);
    expect(times.map((time) => time - times[0])).toEqual([0, 1000, 2000, 3000]);
  });
});
