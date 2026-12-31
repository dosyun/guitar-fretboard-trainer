import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHRASE_CHORDS, PHRASE_EXERCISES, PhraseTransport, phraseMidi, phraseNoteName } from './phrasePractice';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
describe('伴奏とフレーズの基礎練習', () => {
  it('既存3課題の4拍目が対応コードの着地音で、ブルーノート以外はAマイナーペンタ内にある', () => {
    const originals = PHRASE_EXERCISES.slice(0, 3);
    expect(originals.map(item => item.id)).toEqual(['landing', 'adjacent', 'blue']);
    for (const exercise of originals) {
      expect(exercise.notes).toHaveLength(16);
      PHRASE_CHORDS.forEach((chord, bar) => expect(phraseNoteName(exercise.notes[bar * 4 + 3])).toBe(chord.landing));
      exercise.notes.forEach((note) => expect(exercise.id === 'blue' ? [9,0,2,3,4,7] : [9,0,2,4,7]).toContain(phraseMidi(note) % 12));
    }
    expect(PHRASE_EXERCISES.find((exercise) => exercise.id === 'blue')!.notes.some((note) => phraseMidi(note) % 12 === 3)).toBe(true);
    const moving = PHRASE_EXERCISES.find((exercise) => exercise.id === 'adjacent')!.notes;
    expect(Math.min(...moving.map((note) => note.fret))).toBe(5);
    expect(Math.max(...moving.map((note) => note.fret))).toBe(10);
  });
  it('16拍の終わりで1回だけ記録し、反復OFFなら停止する', () => {
    vi.useFakeTimers();
    const step = vi.fn(), record = vi.fn(), stopped = vi.fn();
    const engine = new PhraseTransport({ step, record, stopped }, 120);
    engine.repeat = false; engine.start();
    vi.advanceTimersByTime(7999);
    expect(step.mock.calls.map(([index]) => index)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    expect(record).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(record).toHaveBeenCalledWith(16, 8, true);
    expect(stopped).toHaveBeenCalledOnce();
    engine.reset(); vi.advanceTimersByTime(10000);
    expect(record).toHaveBeenCalledOnce();
  });
  it('一時停止中の時間を除き、拍の途中から再開しテンポ変更で残り時間を換算する', () => {
    vi.useFakeTimers();
    const step = vi.fn(), record = vi.fn();
    const engine = new PhraseTransport({ step, record, stopped: vi.fn() }, 60);
    engine.start(); vi.advanceTimersByTime(500); engine.pause();
    vi.advanceTimersByTime(10000); expect(step).toHaveBeenCalledTimes(1);
    engine.setTempo(120); engine.start(); vi.advanceTimersByTime(249);
    expect(step).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1); expect(step).toHaveBeenLastCalledWith(1);
    engine.reset(); expect(record).toHaveBeenCalledWith(1, .75, false);
    vi.advanceTimersByTime(2000); expect(step).toHaveBeenCalledTimes(2);
  });
  it('反復した周回だけを完走として保存し、離脱した周回は未完走として保存する', () => {
    vi.useFakeTimers();
    const record = vi.fn();
    const engine = new PhraseTransport({ step: vi.fn(), record, stopped: vi.fn() }, 120);
    engine.start(); vi.advanceTimersByTime(9250); engine.reset(); engine.reset();
    expect(record.mock.calls).toEqual([[16, 8, true], [2, 1.25, false]]);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('描画コールバックの処理時間を拍間隔へ累積しない', () => {
    vi.useFakeTimers(); vi.setSystemTime(0);
    let work = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now() + work);
    const times: number[] = [];
    const engine = new PhraseTransport({ step() { times.push(performance.now()); work += 70; }, record: vi.fn(), stopped: vi.fn() }, 120);
    engine.start(); vi.advanceTimersByTime(1500);
    expect(times.slice(0, 4)).toEqual([0, 500, 1000, 1500]);
    engine.reset();
  });
});
