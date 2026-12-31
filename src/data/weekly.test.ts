import { describe, expect, it } from 'vitest';
import { growthReport, weeklyProgress } from './weekly';

type Answer = Parameters<typeof growthReport>[0][number];
type Drill = Parameters<typeof growthReport>[1][number];
const now = new Date(2027, 0, 4, 12);
const at = (day: number, hour = 12) => new Date(2027, 0, day, hour).getTime();
const answer = (createdAt: number, isCorrect = true, extra: Partial<Answer> = {}): Answer => ({
  quizType: 'position-to-note', string: 0, fret: 5, responseTimeMs: 1000, createdAt, isCorrect, ...extra,
});
const drill = (time: number, bpm?: number, extra: Partial<Drill> = {}): Drill => ({
  mode: 'changes', label: 'C / G', count: 8, seconds: 10, at: time, bpm, completed: true, ...extra,
});

describe('成長レポート', () => {
  it('記録なしでは両週に7日分の空欄を返す', () => {
    const report = growthReport([], [], now);
    for (const week of [report.current, report.previous]) {
      expect(week.days).toHaveLength(7);
      expect(week).toMatchObject({ seconds: 0, activeDays: 0, answerCount: 0, correctCount: 0,
        recovered: 0, recoveredCells: [], best: undefined });
    }
    expect(report.current.days[0].start).toBe(at(-2, 0));
    expect(report.previous.days[0].start).toBe(at(-9, 0));
    expect(report.previousBestForCurrent).toBeUndefined();
  });

  it('年をまたぐローカル日付の境界を重複させず、現在時刻までを集計する', () => {
    const start = at(-2, 0);
    const previousStart = at(-9, 0);
    const answers = [answer(previousStart - 1), answer(previousStart), answer(start - 1, false),
      answer(start), answer(now.getTime()), answer(now.getTime() + 1)];
    const report = growthReport(answers, [drill(start - 1), drill(start), drill(now.getTime() + 1)], now);
    expect(report.current).toMatchObject({ answerCount: 2, correctCount: 2, seconds: 12, activeDays: 2 });
    expect(report.previous).toMatchObject({ answerCount: 2, correctCount: 1, seconds: 12, activeDays: 2 });
    expect(report.current.days[0]).toMatchObject({ start, count: 2 });
    expect(report.previous.days[6]).toMatchObject({ count: 2 });
  });

  it('回答数にドリルの反復数を混ぜず、完走情報のない旧記録も活動時間に含める', () => {
    const answers = [answer(at(1)), answer(at(1), false, { quizType: 'ear' })];
    const sessions = [drill(at(1), undefined, { completed: undefined, count: 100 }),
      drill(at(2), 140, { completed: false })];
    const report = growthReport(answers, sessions, now);
    expect(report.current).toMatchObject({ answerCount: 2, correctCount: 1, activeDays: 2, seconds: 22, best: undefined });
    expect(weeklyProgress(answers, sessions, now)).toMatchObject({ seconds: 22, best: undefined });
  });

  it('各週の終了時点で誤答後3連続正解した位置を判定し、翌週の回答を前週に混ぜない', () => {
    const previousRecovery = [answer(at(-8), false), answer(at(-7)), answer(at(-6)), answer(at(-5))];
    const unfinished = [answer(at(-4), false, { fret: 7 }), answer(at(-3), true, { fret: 7 })];
    const current = [answer(at(1), false), answer(at(1), true, { fret: 7 }), answer(at(2), true, { fret: 7 })];
    const report = growthReport([...previousRecovery, ...unfinished, ...current], [], now);
    expect(report.previous.recoveredCells).toEqual([{ string: 0, fret: 5 }]);
    expect(report.current.recoveredCells).toEqual([{ string: 0, fret: 7 }]);
    expect(report.previous.recovered).toBe(1);
    expect(report.current.recovered).toBe(1);
  });

  it('古い誤答からの克服を数え、再発で取り消し、音名以外の回答は連続判定に混ぜない', () => {
    const answers = [answer(at(-20), false), answer(at(-3)), answer(at(1)),
      answer(at(2), false, { quizType: 'interval' }), answer(at(3)), answer(at(4))];
    expect(growthReport(answers, [], now).current.recoveredCells).toEqual([{ string: 0, fret: 5 }]);
    expect(growthReport([...answers, answer(now.getTime(), false)], [], now).current.recoveredCells).toEqual([]);
    expect(growthReport(answers.map(a => ({ ...a, quizType: 'interval' })), [], now).current.recoveredCells).toEqual([]);
    expect(growthReport(answers.slice(1), [], now).current.recoveredCells).toEqual([]);
  });

  it('時刻順に判定し、同時刻では保存順を保ち、入力配列を並べ替えない', () => {
    const answers = [answer(at(3)), answer(at(1), false), answer(at(2)), answer(at(4))];
    const original = [...answers];
    expect(growthReport(answers, [], now).current.recovered).toBe(1);
    expect(answers).toEqual(original);
    const sameTime = [answer(at(1), false), answer(at(1)), answer(at(1)), answer(at(1))];
    expect(growthReport(sameTime, [], now).current.recovered).toBe(1);
    expect(growthReport([...sameTime, answer(at(1), false)], [], now).current.recovered).toBe(0);
  });

  it('最高完走テンポと、同じ種目・ラベルだけの前週最高テンポを返す', () => {
    const sessions = [drill(at(3), 300, { completed: false }), drill(at(2), 120), drill(at(1), 100),
      drill(at(-3), 110), drill(at(-4), 90), drill(at(-5), 250, { label: 'Am / F' }),
      drill(at(-6), 280, { mode: 'rhythm' })];
    const report = growthReport([], sessions, now);
    expect(report.current.best?.bpm).toBe(120);
    expect(report.previous.best?.bpm).toBe(280);
    expect(report.previousBestForCurrent).toBe(110);
    expect(growthReport([], [drill(at(1), 120), drill(at(-3), 200, { label: 'Am / F' })], now)
      .previousBestForCurrent).toBeUndefined();
  });

  it('マイクのリズムは8拍中7拍以上の合格時だけ最高テンポにする', () => {
    const mic = { mode: 'mic' as const, label: 'リズム判定' };
    const report = growthReport([], [drill(at(1), 160, { ...mic, correct: 6 }),
      drill(at(1), 150, mic), drill(at(2), 100, { ...mic, correct: 7 }),
      drill(at(-3), 120, { ...mic, correct: 5 }), drill(at(-4), 80, { ...mic, correct: 8 })], now);
    expect(report.current.best?.bpm).toBe(100);
    expect(report.previous.best?.bpm).toBe(80);
    expect(report.previousBestForCurrent).toBe(80);
    expect(report.current.seconds).toBe(30);
  });

  it('壊れた記録を除外し、不正な位置を克服として表示しない', () => {
    const invalidAnswers = [null, {}, answer(NaN), answer(Infinity), answer(-1),
      answer(at(1), true, { responseTimeMs: NaN }), answer(at(1), true, { responseTimeMs: -1 }),
      answer(at(1), true, { isCorrect: undefined }), answer(at(1), true, { quizType: 'course-triad' })] as Answer[];
    const invalidSessions = [null, {}, drill(NaN, 100), drill(at(1), 401), drill(at(1), -1),
      drill(at(1), 100, { seconds: -1 }), drill(at(1), 100, { correct: 9 })] as Drill[];
    expect(growthReport(invalidAnswers, invalidSessions, now).current).toMatchObject({
      answerCount: 0, correctCount: 0, activeDays: 0, seconds: 0, best: undefined, recoveredCells: [],
    });
    for (const extra of [{ string: -1 }, { string: 6 }, { fret: -1 }, { fret: 25 }, { fret: NaN }]) {
      const answers = [false, true, true, true].map(correct => answer(at(1), correct, extra));
      expect(growthReport(answers, [], now).current.recoveredCells).toEqual([]);
    }
  });
});
