import { DRILL_NAMES, isPracticalDrill } from './practicalDrills';

export const PRACTICE_DAYS_KEY = 'gft-practice-days-v1';

export interface CalendarActivity {
  label: string;
  answers: number;
  repetitions: number;
  milliseconds: number;
  runs: number;
  steps: boolean;
  beats: boolean;
}

export interface PracticeCalendarDay {
  date: string;
  answers: number;
  milliseconds: number;
  activities: CalendarActivity[];
}

const QUIZ_NAMES: Record<string, string> = {
  'position-to-note': '位置から音名', 'note-to-position': '音名から位置', interval: '度数',
  chordtone: 'コードトーン', progression: 'コード進行', guidetone: 'ガイド音',
  keyfunc: 'キー機能', ear: '耳トレ', 'course-triad': 'トライアドのコース',
};

/** UTCへ変換せず、端末で表示される日付をキーにする。 */
export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function validDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  return year >= 1970 && localDateKey(new Date(year, month - 1, day)) === value;
}

function readList(key: string): { items: unknown[]; incomplete: boolean } {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return { items: [], incomplete: false };
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? { items: parsed, incomplete: false } : { items: [], incomplete: true };
  } catch { return { items: [], incomplete: true }; }
}

/** 時間や回数を推定せず、練習したという日付だけを残す。 */
export function recordCalendarDay(now = Date.now()): boolean {
  if (!Number.isFinite(now) || now < 0 || !Number.isFinite(new Date(now).getTime())) return false;
  const today = localDateKey(new Date(now));
  const days = readList(PRACTICE_DAYS_KEY).items.filter(validDateKey);
  if (days.includes(today)) return true;
  try {
    localStorage.setItem(PRACTICE_DAYS_KEY, JSON.stringify([...new Set([...days, today])].sort()));
    return true;
  } catch { return false; }
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const nonnegative = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** 生の回答とドリルのみを足す。セッション要約と日付記録は回数・時間へ加算しない。 */
export function getPracticeCalendar(now = Date.now()): { days: PracticeCalendarDay[]; incomplete: boolean } {
  const today = localDateKey(new Date(now));
  const byDate = new Map<string, PracticeCalendarDay>();
  let incomplete = false;
  const day = (key: string) => {
    if (!byDate.has(key)) byDate.set(key, { date: key, answers: 0, milliseconds: 0, activities: [] });
    return byDate.get(key)!;
  };
  const append = (timestamp: number, label: string, answers: number, repetitions: number, milliseconds: number, runs: number, steps = false, beats = false) => {
    if (timestamp > now || !Number.isFinite(new Date(timestamp).getTime())) return;
    const current = day(localDateKey(new Date(timestamp)));
    current.answers += answers;
    current.milliseconds += milliseconds;
    let activity = current.activities.find((item) => item.label === label);
    if (!activity) {
      activity = { label, answers: 0, repetitions: 0, milliseconds: 0, runs: 0, steps, beats };
      current.activities.push(activity);
    }
    activity.answers += answers;
    activity.repetitions += repetitions;
    activity.milliseconds += milliseconds;
    activity.runs += runs;
  };
  const load = (key: string) => {
    const result = readList(key);
    incomplete ||= result.incomplete;
    return result.items;
  };
  for (const value of load(PRACTICE_DAYS_KEY)) {
    if (!validDateKey(value)) { incomplete = true; continue; }
    if (value <= today) day(value);
  }
  const ids = new Set<string>();
  for (const value of load('gft-attempts-v1')) {
    if (!record(value) || typeof value.id !== 'string' || !value.id
      || typeof value.quizType !== 'string' || !Object.hasOwn(QUIZ_NAMES, value.quizType)
      || !nonnegative(value.createdAt) || !nonnegative(value.responseTimeMs)) {
      incomplete = true; continue;
    }
    if (ids.has(value.id)) continue;
    ids.add(value.id);
    append(value.createdAt, QUIZ_NAMES[value.quizType], 1, 0, value.responseTimeMs, 0);
  }
  for (const value of load('gft-drills-v1')) {
    if (!record(value) || typeof value.mode !== 'string' || !isPracticalDrill(value.mode)
      || typeof value.label !== 'string' || !nonnegative(value.at) || !nonnegative(value.seconds)
      || !nonnegative(value.count) || !Number.isInteger(value.count) || value.count === 0
      || !Number.isFinite(value.seconds * 1000)) {
      incomplete = true; continue;
    }
    append(value.at, `${DRILL_NAMES[value.mode]} · ${value.label}`, 0, value.count, value.seconds * 1000, 1, value.mode === 'accompaniment', value.mode === 'phrases' || (value.mode === 'mic' && typeof value.bpm === 'number'));
  }
  return { days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), incomplete };
}

/** 月曜始まり。前後の月は選択できない空欄にする。 */
export function calendarMonthCells(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, index) => {
    const date = index - offset + 1;
    return date > 0 && date <= count ? localDateKey(new Date(year, month, date)) : null;
  });
}

export function calendarDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  if (milliseconds > 0 && seconds === 0) return '1秒未満';
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  return seconds % 60 ? `${minutes}分${seconds % 60}秒` : `${minutes}分`;
}
