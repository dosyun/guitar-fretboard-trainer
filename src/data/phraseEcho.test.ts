import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhraseEchoTransport } from './phraseEcho';
import { PhraseTransport } from './phrasePractice';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('フレーズの見本と応答', () => {
  it('通常モードは既存と同じ16拍と記録になり、全ステップがplayになる', () => {
    vi.useFakeTimers();
    const step = vi.fn(), record = vi.fn(), stopped = vi.fn();
    const originalStep = vi.fn(), originalRecord = vi.fn(), originalStopped = vi.fn();
    const engine = new PhraseEchoTransport({ step, record, stopped }, 120, false);
    const original = new PhraseTransport({ step: originalStep, record: originalRecord, stopped: originalStopped }, 120);
    engine.repeat = original.repeat = false;
    engine.start();
    original.start();
    vi.advanceTimersByTime(7999);
    expect(step.mock.calls).toEqual(Array.from({ length: 16 }, (_, i) => [i, 'play']));
    expect(record).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(step.mock.calls.map(([index]) => [index])).toEqual(originalStep.mock.calls);
    expect(record.mock.calls).toEqual(originalRecord.mock.calls);
    expect(record).toHaveBeenCalledWith(16, 8, true);
    expect(stopped).toHaveBeenCalledOnce();
    expect(originalStopped).toHaveBeenCalledOnce();
    expect(engine.running).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('各小節をcallとresponseで繰り返し、32拍終了時だけ記録してから停止する', () => {
    vi.useFakeTimers();
    const step = vi.fn(), record = vi.fn(), stopped = vi.fn();
    const engine = new PhraseEchoTransport({ step, record, stopped }, 120, true);
    engine.repeat = false;
    engine.start();
    vi.advanceTimersByTime(15999);
    const expected = Array.from({ length: 4 }, (_, bar) =>
      ['call', 'response'].flatMap(phase => Array.from({ length: 4 }, (_, beat) => [bar * 4 + beat, phase])),
    ).flat();
    expect(step.mock.calls).toEqual(expected);
    expect(record).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(record.mock.calls).toEqual([[32, 16, true]]);
    expect(record.mock.invocationCallOrder[0]).toBeLessThan(stopped.mock.invocationCallOrder[0]);
    expect(step.mock.invocationCallOrder.at(-1)).toBeLessThan(record.mock.invocationCallOrder[0]);
    expect(engine.running).toBe(false);
    engine.reset();
    vi.advanceTimersByTime(20000);
    expect(record).toHaveBeenCalledOnce();
    expect(stopped).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('responseの途中で停止し、停止時間を除いてテンポ換算した残り拍から再開する', () => {
    vi.useFakeTimers();
    const step = vi.fn(), record = vi.fn(), stopped = vi.fn();
    const engine = new PhraseEchoTransport({ step, record, stopped }, 60, true);
    engine.start();
    vi.advanceTimersByTime(4500);
    engine.pause();
    expect(step).toHaveBeenLastCalledWith(0, 'response');
    vi.advanceTimersByTime(10000);
    expect(step).toHaveBeenCalledTimes(5);
    engine.setTempo(120);
    engine.start();
    engine.start();
    vi.advanceTimersByTime(249);
    expect(step).toHaveBeenCalledTimes(5);
    vi.advanceTimersByTime(1);
    expect(step).toHaveBeenLastCalledWith(1, 'response');
    engine.reset();
    engine.reset();
    expect(record.mock.calls).toEqual([[5, 4.75, false]]);
    expect(stopped).not.toHaveBeenCalled();
    expect(engine.index).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    engine.start();
    expect(step).toHaveBeenLastCalledWith(0, 'call');
    engine.reset();
  });

  it('反復は完了記録の後で先頭に戻り、次の周回の中断を別に記録する', () => {
    vi.useFakeTimers();
    const events: string[] = [];
    const record = vi.fn((beats: number, _seconds: number, completed: boolean) => events.push(`record:${beats}:${completed}`));
    const engine = new PhraseEchoTransport({
      step(index, phase) { events.push(`${phase}:${index}`); },
      record,
      stopped: vi.fn(),
    }, 120, true);
    engine.start();
    vi.advanceTimersByTime(17250);
    expect(events.slice(31, 34)).toEqual(['response:15', 'record:32:true', 'call:0']);
    engine.reset();
    expect(record.mock.calls).toEqual([[32, 16, true], [2, 1.25, false]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('再生中のテンポ変更ではステップを重ねず、描画時間を拍間隔へ蓄積しない', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    let work = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now() + work);
    const times: number[] = [];
    const engine = new PhraseEchoTransport({
      step() { times.push(performance.now()); work += 70; },
      record: vi.fn(),
      stopped: vi.fn(),
    }, 120, true);
    engine.start();
    vi.advanceTimersByTime(1500);
    expect(times.slice(0, 4)).toEqual([0, 500, 1000, 1500]);
    expect(performance.now()).toBe(1780);
    engine.setTempo(60);
    expect(times).toHaveLength(4);
    vi.advanceTimersByTime(439);
    expect(times).toHaveLength(4);
    vi.advanceTimersByTime(1);
    expect(times[4]).toBe(2220);
    engine.reset();
  });
});
