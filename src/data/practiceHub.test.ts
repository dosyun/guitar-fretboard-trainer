import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadBasicRange, saveBasicRange } from './basicRange';
import { chordMatches, progressionMatch } from './librarySearch';
import { weeklyProgress } from './weekly';
import { drillHistory, recordDrill } from './drillHistory';

afterEach(() => vi.unstubAllGlobals());
function storage() {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
}

describe('日々の練習', () => {
  it('練習する範囲を保存し、最大フレットが小さくなったら範囲を外す', () => {
    storage();
    saveBasicRange(19, { strings: [3], fretRange: [14, 18] });
    saveBasicRange(19, { notes: ['G', 'A'] });
    expect(loadBasicRange(19)).toEqual({ strings: [3], fretRange: [14, 18], notes: ['G', 'A'] });
    expect(loadBasicRange(12).fretRange).toEqual([0, 12]);
    localStorage.setItem('gft-option-basic-range', '{"strings":[-1],"notes":["X"],"fretRange":[2,1]}');
    expect(loadBasicRange(12)).toEqual({ strings: [0,1,2,3,4,5], fretRange: [0,12], notes: null });
  });
  it.each(['C→G', 'CからG', 'Ｃ Ｇ', 'C / G', 'C->G'])('2コードの反復区間を検索 %s', value => {
    expect(progressionMatch(value)?.href).toBe('/fretboard/?drill=changes&preset=c-g');
  });
  it('分数コードを分割せず、既存の組以外は指定順で伴奏を起動する', () => {
    expect(progressionMatch('C/E')).toBeUndefined();
    expect(progressionMatch('C/E G Am F')?.href).toBe('/fretboard/?drill=backing&preset=play:c-over-e,g,am,f');
    expect(progressionMatch('F#m → A → B')?.title).toBe('F♯m / A / B');
    expect(progressionMatch('C X Am')).toBeUndefined();
    expect(chordMatches('F', 'バレー')).toBe(true);
    expect(chordMatches('C', 'cメジャー')).toBe(true);
  });
  it('直近7日間に誤答から3連続正解した位置だけを数え、再度の誤答で取り消す', () => {
    const now = new Date(2026, 0, 2, 12);
    const at = new Date(2025, 11, 27).getTime();
    const a = { quizType: 'position-to-note' as const, string: 0, fret: 5, responseTimeMs: 1000, createdAt: at, isCorrect: true };
    const attempts = [{ ...a, createdAt: at - 1, isCorrect: false }, a, a, a];
    const result = weeklyProgress(attempts, [], now);
    expect(result).toMatchObject({ activeDays: 1, seconds: 3, recovered: 1 });
    expect(result.days[0].date).toBe(27);
    expect(weeklyProgress([...attempts, { ...a, isCorrect: false }], [], now).recovered).toBe(0);
    expect(weeklyProgress(attempts.map(v => ({ ...v, quizType: 'interval' })), [], now).recovered).toBe(0);
  });
  it('古い記録と中断した演奏も時間に含め、完走テンポは分ける', () => {
    storage();
    const item = { mode: 'changes' as const, count: 8, label: 'C / G', seconds: 12 };
    recordDrill(item);
    recordDrill({ ...item, completed: false, bpm: 160 });
    recordDrill({ ...item, completed: true, bpm: 70 });
    recordDrill({ ...item, completed: true, bpm: -5 });
    expect(weeklyProgress([], drillHistory())).toMatchObject({ seconds: 36, best: { bpm: 70 } });
  });
});
