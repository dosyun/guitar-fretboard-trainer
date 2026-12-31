import { isNoteRecognition, type PracticeAttempt } from '../types/practice';
import type { drillHistory } from './drillHistory';
import { isPracticalDrill } from './practicalDrills';
import { PASS_BEATS, TIMING_BEATS } from './timingPractice';

type Answer = Pick<PracticeAttempt, 'quizType' | 'createdAt' | 'responseTimeMs' | 'isCorrect' | 'string' | 'fret'>;
type Sessions = ReturnType<typeof drillHistory>;

// Local midnights keep a practice day intact across a change in UTC offset.
export function weeklyProgress(attempts: Answer[], sessions: Sessions, now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    return { start: date.getTime(), date: date.getDate(), seconds: 0, count: 0 };
  });
  function dayFor(at: number) {
    if (at < days[0].start || at > now.getTime()) return;
    for (let i = 6; i >= 0; i--) if (at >= days[i].start) return days[i];
  }
  const recovery = new Map<string, { run: number; recovered: boolean }>();
  for (const a of attempts) {
    if (a.createdAt > now.getTime()) continue;
    const day = dayFor(a.createdAt);
    if (day) {
      day.count++;
      if (Number.isFinite(a.responseTimeMs)) day.seconds += Math.max(0, a.responseTimeMs) / 1000;
    }
    if (!isNoteRecognition(a.quizType)) continue;
    const key = a.string + '/' + a.fret;
    if (!a.isCorrect) recovery.set(key, { run: 0, recovered: false });
    else {
      const state = recovery.get(key);
      if (state && ++state.run === 3 && day) state.recovered = true;
    }
  }
  let best: Sessions[number] | undefined;
  for (const s of sessions) {
    const day = dayFor(s.at);
    if (!day) continue;
    day.seconds += s.seconds;
    day.count++;
    if (s.completed && s.bpm && s.bpm > (best?.bpm ?? 0)) best = s;
  }
  return {
    days, best,
    seconds: Math.round(days.reduce((total, day) => total + day.seconds, 0)),
    activeDays: days.filter(day => day.count > 0).length,
    recovered: [...recovery.values()].filter(s => s.recovered).length,
  };
}

const REPORT_QUIZZES = new Set(['position-to-note', 'note-to-position', 'interval', 'chordtone',
  'progression', 'guidetone', 'keyfunc', 'ear']);
const timestamp = (value: number) => Number.isFinite(value) && value >= 0 && Number.isFinite(new Date(value).getTime());

/** 今日までの7暦日と、その直前の7暦日を端末のローカル日付で比較する。 */
export function growthReport(attempts: Answer[], sessions: Sessions, now = new Date()) {
  // 同時刻の回答は、古い順に追記される保存順を維持する。
  const answers = attempts.filter(a => a && REPORT_QUIZZES.has(a.quizType)
    && timestamp(a.createdAt) && Number.isFinite(a.responseTimeMs) && a.responseTimeMs >= 0
    && typeof a.isCorrect === 'boolean').sort((a, b) => a.createdAt - b.createdAt);
  const drills = sessions.filter(s => s && isPracticalDrill(s.mode) && typeof s.label === 'string'
    && timestamp(s.at) && Number.isFinite(s.seconds) && s.seconds >= 0
    && Number.isInteger(s.count) && s.count > 0
    && (s.correct === undefined || (Number.isInteger(s.correct) && s.correct >= 0 && s.correct <= s.count))
    && (s.completed === undefined || typeof s.completed === 'boolean')
    && (s.bpm === undefined || (Number.isInteger(s.bpm) && s.bpm > 0 && s.bpm <= 400)));
  const currentStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
  const previousEnd = new Date(currentStart - 1);
  const eligibleBest = (s: Sessions[number]) => s.completed === true && s.bpm !== undefined
    && (s.mode !== 'mic' || s.label !== 'リズム判定'
      || (s.count === TIMING_BEATS && (s.correct ?? 0) >= PASS_BEATS));

  function period(end: Date) {
    // weeklyProgress の公開挙動は変えず、レポート用に最高テンポと克服位置を補う。
    const base = weeklyProgress(answers, drills, end);
    const start = base.days[0].start;
    const until = end.getTime();
    const inPeriod = (at: number) => at >= start && at <= until;
    const periodAnswers = answers.filter(a => inPeriod(a.createdAt));
    const recovery = new Map<string, { string: number; fret: number; run: number; recoveredAt?: number }>();
    for (const a of answers) {
      if (a.createdAt > until) break;
      if (!isNoteRecognition(a.quizType) || !Number.isInteger(a.string) || a.string < 0 || a.string > 5
        || !Number.isInteger(a.fret) || a.fret < 0 || a.fret > 24) continue;
      const key = `${a.string}/${a.fret}`;
      if (!a.isCorrect) recovery.set(key, { string: a.string, fret: a.fret, run: 0 });
      else {
        const state = recovery.get(key);
        if (state && ++state.run === 3) state.recoveredAt = a.createdAt;
      }
    }
    const recoveredCells = [...recovery.values()]
      .filter(s => s.recoveredAt !== undefined && inPeriod(s.recoveredAt))
      .map(({ string, fret }) => ({ string, fret }));
    let best: Sessions[number] | undefined;
    for (const s of drills) {
      if (inPeriod(s.at) && eligibleBest(s) && s.bpm! > (best?.bpm ?? 0)) best = s;
    }
    return { ...base, best, recovered: recoveredCells.length, recoveredCells,
      answerCount: periodAnswers.length, correctCount: periodAnswers.filter(a => a.isCorrect).length };
  }

  const current = period(now);
  const previous = period(previousEnd);
  const comparable = drills.filter(s => s.at >= previous.days[0].start && s.at <= previousEnd.getTime()
    && eligibleBest(s) && s.mode === current.best?.mode && s.label === current.best?.label);
  const previousBestForCurrent = comparable.length ? Math.max(...comparable.map(s => s.bpm!)) : undefined;
  return { current, previous, previousBestForCurrent };
}
