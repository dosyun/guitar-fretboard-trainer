import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calendarDuration, calendarMonthCells, getPracticeCalendar, localDateKey, PRACTICE_DAYS_KEY, recordCalendarDay } from './practiceCalendar';
import { clearPracticeData, recordPracticeDay } from './practiceStore';
import { exportBackup } from './backup';

class MemoryStorage {
  values = new Map<string, string>();
  get length() { return this.values.size; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const now = new Date(2026, 11, 28, 12).getTime();
const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));
const answer = (id: string, createdAt = now) => ({ id, quizType: 'position-to-note', responseTimeMs: 1250, createdAt });

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage());
  vi.spyOn(Date, 'now').mockReturnValue(now);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('練習カレンダー', () => {
  it('日付・回答・実践ドリルを同じ日に統合し、セッション要約と重複IDを二重計上しない', () => {
    save('gft-attempts-v1', [answer('a'), answer('a'), { ...answer('b'), quizType: 'course-triad' }]);
    save('gft-sessions-v1', [{ count: 2, avgMs: 1250, startedAt: now - 10000, endedAt: now }]);
    save('gft-drills-v1', [{ mode: 'rhythm', label: '8ビート', count: 16, seconds: 30, at: now }]);
    recordPracticeDay();
    recordPracticeDay();
    const { days } = getPracticeCalendar(now);
    expect(days).toHaveLength(1);
    expect(days[0]).toMatchObject({ date: '2026-12-28', answers: 2, milliseconds: 32500 });
    expect(days[0].activities).toHaveLength(3);
    expect(days[0].activities[2]).toMatchObject({ repetitions: 16, runs: 1, answers: 0 });
    expect(JSON.parse(localStorage.getItem(PRACTICE_DAYS_KEY)!)).toEqual(['2026-12-28']);
  });

  it('マイクのリズム判定を拍数で表示する', () => {
    save('gft-drills-v1', [{ mode: 'mic', label: 'リズム判定', count: 8, correct: 7, bpm: 80, at: now, seconds: 9 }]);
    expect(getPracticeCalendar(now).days[0].activities[0]).toMatchObject({ beats: true, runs: 1, repetitions: 8 });
  });

  it('伴奏の16区画を16回の反復と区別する', () => {
    save('gft-drills-v1', [{ mode: 'accompaniment', label: '指弾き入門', count: 16, at: now, seconds: 8 }]);
    expect(getPracticeCalendar(now).days[0].activities[0]).toMatchObject({ steps: true, runs: 1, repetitions: 16 });
  });

  it('月境界の回答を端末のローカル日付に振り分ける', () => {
    const timestamp = new Date(2026, 11, 1, 0, 15).getTime();
    save('gft-attempts-v1', [answer('start', timestamp), answer('previous', timestamp - 30 * 60000)]);
    expect(localDateKey(new Date(timestamp))).toBe('2026-12-01');
    expect(getPracticeCalendar(now).days.map((day) => day.date)).toEqual(['2026-11-30', '2026-12-01']);
  });

  it('月曜始まりで、うるう年と6週ある月を扱う', () => {
    const leap = calendarMonthCells(2024, 1);
    expect(leap.slice(0, 4)).toEqual([null, null, null, '2024-02-01']);
    expect(leap.filter(Boolean)).toHaveLength(29);
    expect(calendarMonthCells(2026, 2)).toHaveLength(42);
    expect(calendarMonthCells(2026, 1).filter(Boolean)).toHaveLength(28);
  });

  it('日付だけの完了を記録し、未来日の記録を表示しない', () => {
    save(PRACTICE_DAYS_KEY, ['2026-12-01', '2026-12-29']);
    save('gft-attempts-v1', [answer('future', now + 1)]);
    save('gft-drills-v1', [{ mode: 'rhythm', label: '未来', count: 1, seconds: 10, at: now + 1 }]);
    expect(getPracticeCalendar(now).days).toEqual([{ date: '2026-12-01', answers: 0, milliseconds: 0, activities: [] }]);
  });

  it('壊れた保存値や行を無視し、有効な履歴を残す', () => {
    save(PRACTICE_DAYS_KEY, ['2026-02-30', null, '2026-12-01']);
    save('gft-attempts-v1', [null, answer('good'), { ...answer('bad'), responseTimeMs: -1 }]);
    localStorage.setItem('gft-drills-v1', '{broken');
    const result = getPracticeCalendar(now);
    expect(result.incomplete).toBe(true);
    expect(result.days.map((day) => day.date)).toEqual(['2026-12-01', '2026-12-28']);
    expect(result.days[1].answers).toBe(1);
  });

  it('連続日数が壊れていても日付だけの練習完了を保存する', () => {
    save('gft-streak-v1', null);
    expect(recordPracticeDay()).toBe(1);
    expect(getPracticeCalendar(now).days[0].date).toBe('2026-12-28');
  });

  it('読み書きが失敗しても例外を投げず、架空の日付記録を増やさない', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(recordCalendarDay(now)).toBe(false);
    expect(() => recordPracticeDay()).not.toThrow();
    expect(getPracticeCalendar(now).days).toEqual([]);
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('unavailable'); });
    expect(getPracticeCalendar(now)).toEqual({ days: [], incomplete: true });
  });

  it('日付記録はバックアップ対象になり、練習履歴の削除で消える', () => {
    recordPracticeDay();
    save('gft-routine-v1', {});
    save('gft-accompaniment-achieved-v1', {});
    expect(exportBackup(now).data[PRACTICE_DAYS_KEY]).toBe('["2026-12-28"]');
    clearPracticeData();
    expect(getPracticeCalendar(now).days).toEqual([]);
    expect(localStorage.getItem('gft-routine-v1')).toBeNull();
    expect(localStorage.getItem('gft-accompaniment-achieved-v1')).toBeNull();
  });

  it('実測時間を秒・分で表示し、1秒未満をゼロ秒に丸めない', () => {
    expect(calendarDuration(500)).toBe('1秒未満');
    expect(calendarDuration(65000)).toBe('1分5秒');
    expect(calendarDuration(120000)).toBe('2分');
    expect(calendarDuration(0)).toBe('0秒');
  });
});
