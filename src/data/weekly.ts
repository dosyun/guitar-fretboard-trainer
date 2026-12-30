import { isNoteRecognition, type PracticeAttempt } from '../types/practice';
import type { drillHistory } from './drillHistory';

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
