/**
 * 練習ログの永続化レイヤ (docs/milestone-1-plan.md)
 *
 * localStorage 実装。API をこのモジュールに閉じ込めることで、
 * 量が増えたら IndexedDB へ差し替え可能にする。
 *
 * 保持するもの:
 *  - 生 PracticeAttempt (履歴用、直近 MAX_ATTEMPTS 件のローリング)
 *  - CellStat 集計 (ヒートマップ/弱点用、音名認識のみ)
 *  - SessionSummary (結果画面/前回比用)
 */
import { PLAN_KEYS } from './goalProgress';
import { PRACTICE_DAYS_KEY, recordCalendarDay } from './practiceCalendar';
import type {
  PracticeAttempt,
  SessionSummary,
  CellStatMap,
  CellStat,
  QuizType,
  CellMetrics,
  DegreeStatMap,
  DegreeMetrics,
} from '../types/practice';
import { cellKey, isNoteRecognition } from '../types/practice';
import { getNoteAt, getIntervalAt } from './fretboard';
import type { FretPosition, Accidental, NoteName, IntervalName } from '../types';

const ATTEMPTS_KEY = 'gft-attempts-v1';
const CELLS_KEY = 'gft-cellstats-v1';
const DEGREES_KEY = 'gft-degreestats-v1';
const SESSIONS_KEY = 'gft-sessions-v1';
const MAX_ATTEMPTS = 2000;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or unavailable — 失敗しても練習は続行 */
  }
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  }
}

/** 1問の回答を記録する。音名認識のときだけセル集計を更新する。 */
export function recordAttempt(attempt: PracticeAttempt): void {
  const attempts = loadRawAttempts();
  attempts.push(attempt);
  if (attempts.length > MAX_ATTEMPTS) {
    attempts.splice(0, attempts.length - MAX_ATTEMPTS);
  }
  save(ATTEMPTS_KEY, attempts);

  if (isNoteRecognition(attempt.quizType)) {
    const cells = load<CellStatMap>(CELLS_KEY, {});
    const key = cellKey(attempt.quizType, attempt.string, attempt.fret);
    const cur: CellStat = cells[key] ?? { n: 0, correct: 0, sumMs: 0, lastAt: 0 };
    cells[key] = {
      n: cur.n + 1,
      correct: cur.correct + (attempt.isCorrect ? 1 : 0),
      sumMs: cur.sumMs + attempt.responseTimeMs,
      lastAt: attempt.createdAt,
    };
    save(CELLS_KEY, cells);
  }

  // 度数(interval)は度数そのものを単位に集計
  if (attempt.quizType === 'interval' && attempt.degree) {
    const dmap = load<DegreeStatMap>(DEGREES_KEY, {});
    const cur = dmap[attempt.degree] ?? { n: 0, correct: 0, sumMs: 0, lastAt: 0 };
    dmap[attempt.degree] = {
      n: cur.n + 1,
      correct: cur.correct + (attempt.isCorrect ? 1 : 0),
      sumMs: cur.sumMs + attempt.responseTimeMs,
      lastAt: attempt.createdAt,
    };
    save(DEGREES_KEY, dmap);
  }
}

/** 度数モードの弱点指標（出題済みの度数のみ）。 */
export function getDegreeMetrics(): DegreeMetrics[] {
  const dmap = load<DegreeStatMap>(DEGREES_KEY, {});
  const out: DegreeMetrics[] = [];
  for (const [degree, s] of Object.entries(dmap)) {
    if (!s) continue;
    out.push({
      degree: degree as IntervalName,
      n: s.n,
      errorRate: s.n > 0 ? 1 - s.correct / s.n : 0,
      avgMs: s.n > 0 ? s.sumMs / s.n : 0,
      lastAt: s.lastAt,
    });
  }
  return out;
}

export function getCellStats(): CellStatMap {
  return load<CellStatMap>(CELLS_KEY, {});
}

/**
 * 指板ヒートマップ用のセル指標を返す。
 * 音名認識(position-to-note / note-to-position)を合算した「音名認識全体」の弱点。
 */
export function getNoteRecognitionMetrics(): CellMetrics[] {
  const cells = getCellStats();
  // (string, fret) ごとに position-to-note と note-to-position を合算
  const merged = new Map<string, CellStat>();
  for (const [key, stat] of Object.entries(cells)) {
    const [quizType, s, f] = key.split(':');
    if (!isNoteRecognition(quizType as QuizType)) continue;
    const cellId = `${s}:${f}`;
    const cur = merged.get(cellId) ?? { n: 0, correct: 0, sumMs: 0, lastAt: 0 };
    merged.set(cellId, {
      n: cur.n + stat.n,
      correct: cur.correct + stat.correct,
      sumMs: cur.sumMs + stat.sumMs,
      lastAt: Math.max(cur.lastAt, stat.lastAt),
    });
  }
  const out: CellMetrics[] = [];
  for (const [cellId, stat] of merged) {
    const [s, f] = cellId.split(':').map(Number);
    out.push({
      pos: { string: s, fret: f },
      n: stat.n,
      errorRate: stat.n > 0 ? 1 - stat.correct / stat.n : 0,
      avgMs: stat.n > 0 ? stat.sumMs / stat.n : 0,
      lastAt: stat.lastAt,
    });
  }
  return out;
}

// ===== 連続練習日数 (streak) =====

const STREAK_KEY = 'gft-streak-v1';
interface StreakData { lastDay: string; streak: number }

function dayKey(offsetDays = 0): string {
  const d = new Date(Date.now() - offsetDays * DAY_MS);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** 今日の練習完了を記録し、更新後の連続日数を返す。同日2回目以降は据え置き。 */
export function recordPracticeDay(): number {
  recordCalendarDay();
  const today = dayKey(0);
  const stored = load<Partial<StreakData> | null>(STREAK_KEY, null);
  const data: StreakData = stored && typeof stored.lastDay === 'string'
    && typeof stored.streak === 'number' && Number.isInteger(stored.streak) && stored.streak >= 0
    ? { lastDay: stored.lastDay, streak: stored.streak } : { lastDay: '', streak: 0 };
  if (data.lastDay === today) return data.streak;
  const streak = data.lastDay === dayKey(1) ? data.streak + 1 : 1;
  save(STREAK_KEY, { lastDay: today, streak });
  return streak;
}

/** 現在の連続練習日数。最終練習が今日/昨日でなければ途切れて0。 */
export function getStreak(): number {
  const data = load<StreakData>(STREAK_KEY, { lastDay: '', streak: 0 });
  if (!data.lastDay) return 0;
  return data.lastDay === dayKey(0) || data.lastDay === dayKey(1) ? data.streak : 0;
}

export function saveSession(summary: SessionSummary): void {
  const sessions = load<SessionSummary[]>(SESSIONS_KEY, []);
  sessions.push(summary);
  save(SESSIONS_KEY, sessions);
}

export function getAllSessions(): SessionSummary[] {
  return load<SessionSummary[]>(SESSIONS_KEY, []).filter((s) => s.quizType !== 'course-triad');
}

export interface OverallStats {
  count: number;
  correct: number;
  accuracy: number; // 0-1
  avgMs: number;
}

/**
 * Home / Stats 共通の全体サマリ。コースを除く実際の回答を母集団にする。
 * セッションは結果画面・推移・前回比のまとまりであり、途中で画面を閉じた回答も
 * 「解いた1問」として累計・正答率・平均反応に含める。
 */
export function getOverallStats(): OverallStats {
  const attempts = getAllAttempts();
  const count = attempts.length;
  const correct = attempts.filter((a) => a.isCorrect).length;
  const sumMs = attempts.reduce((a, attempt) => a + attempt.responseTimeMs, 0);
  return {
    count,
    correct,
    accuracy: count > 0 ? correct / count : 0,
    avgMs: count > 0 ? Math.round(sumMs / count) : 0,
  };
}

/** 指定クイズ種別の「直近の」セッション (前回比の比較対象)。なければ null。 */
export function getLastSession(quizType: QuizType): SessionSummary | null {
  const sessions = getAllSessions().filter((s) => s.quizType === quizType);
  return sessions.length > 0 ? sessions[sessions.length - 1] : null;
}

function loadRawAttempts(): PracticeAttempt[] {
  const value = load<unknown>(ATTEMPTS_KEY, []);
  return Array.isArray(value)
    ? value.filter((attempt): attempt is PracticeAttempt =>
      typeof attempt === 'object' && attempt !== null && !Array.isArray(attempt))
    : [];
}

/** 既存の成績集計向け。コースの回答は含めない。 */
export function getAllAttempts(): PracticeAttempt[] {
  return loadRawAttempts().filter((a) => a.quizType !== 'course-triad');
}

/** コース誤答の直近履歴。同時刻では保存順が後の回答を優先する。 */
export function getCourseMisses(limit: number): PracticeAttempt[] {
  if (limit <= 0) return [];
  const sorted = loadRawAttempts()
    .map((attempt, index) => ({ attempt, index }))
    .filter(({ attempt }) => attempt.quizType === 'course-triad')
    .sort((a, b) => b.attempt.createdAt - a.attempt.createdAt || b.index - a.index);
  const seen = new Set<string>();
  const misses: PracticeAttempt[] = [];
  for (const { attempt } of sorted) {
    const key = attempt.courseKey !== undefined
      ? JSON.stringify(['courseKey', attempt.courseKey])
      : JSON.stringify(['position', attempt.string, attempt.fret, attempt.degree, attempt.rootNote]);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!attempt.isCorrect) misses.push(attempt);
  }
  return misses.slice(0, limit);
}

/** すべての練習データを消去する (設定のリセット用)。 */
export function clearPracticeData(): void {
  [ATTEMPTS_KEY, CELLS_KEY, DEGREES_KEY, SESSIONS_KEY, STREAK_KEY, 'gft-course-v1',
    'gft-drills-v1', 'gft-recent-v1', 'gft-beginner-v1', 'gft-techniques-v1', PRACTICE_DAYS_KEY,
    'gft-accompaniment-achieved-v1', 'gft-routine-v1', ...PLAN_KEYS].forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  });
}

// ===== 弱点自動出題 (docs/adr/0002, ChatGPT提案3位) =====

const SEL_FAST_MS = 1200;
const SEL_SLOW_MS = 4000;
const DAY_MS = 86_400_000;
const clampU = (x: number) => Math.min(1, Math.max(0, x));

/**
 * 弱点スコア = 誤答率0.45 + 反応の遅さ0.35 + 経過(staleness)0.15。
 * (importance 0.05 は将来。現状は重要度重みなし)
 */
type WeakStat = { n: number; correct: number; sumMs: number; lastAt: number };

function statWeakness(stat: WeakStat, now: number): number {
  const errorRate = 1 - stat.correct / stat.n;
  const norm = clampU((stat.sumMs / stat.n - SEL_FAST_MS) / (SEL_SLOW_MS - SEL_FAST_MS));
  const staleness = clampU((now - stat.lastAt) / (14 * DAY_MS));
  return errorRate * 0.45 + norm * 0.35 + staleness * 0.15;
}

/** 配分 弱点60% / 復習30% / 新規10% でセルを1つ選ぶ。 */
function rollBuckets(tested: { pos: FretPosition; w: number }[], untested: FretPosition[]): FretPosition {
  const uniform = (arr: FretPosition[]) => arr[Math.floor(Math.random() * arr.length)];
  const roll = Math.random();
  if (roll < 0.6) {
    const total = tested.reduce((a, t) => a + (t.w + 0.05), 0);
    let r = Math.random() * total;
    for (const t of tested) {
      r -= t.w + 0.05;
      if (r <= 0) return t.pos;
    }
    return tested[tested.length - 1].pos;
  }
  if (roll < 0.9) return uniform(tested.map((t) => t.pos));
  return untested.length ? uniform(untested) : uniform(tested.map((t) => t.pos));
}

/**
 * 弱点重み付きで出題対象セルを選ぶ。配分: 弱点60% / 通常復習30% / 新規10%。
 * 範囲内に記録が無ければ null（呼び出し側で一様ランダムにフォールバック）。
 */
export function pickWeightedPosition(
  quizType: QuizType,
  strings: number[],
  fretRange: [number, number],
  noteFilter: string[] | null,
  accidental: Accidental,
  exclude?: (position: FretPosition) => boolean,
): FretPosition | null {
  const ss = strings.length ? strings : [0, 1, 2, 3, 4, 5];
  const [lo, hi] = fretRange;
  const candidates: FretPosition[] = [];
  for (const s of ss) {
    for (let f = lo; f <= hi; f++) {
      if (noteFilter && noteFilter.length && !noteFilter.includes(getNoteAt(s, f, accidental))) continue;
      // 直近に出した問題は候補から外す（同じ問題が続くと「進まない」ように見えるため）
      if (exclude?.({ string: s, fret: f })) continue;
      candidates.push({ string: s, fret: f });
    }
  }
  if (candidates.length === 0) return null;

  const cells = getCellStats();
  const now = Date.now();
  const tested: { pos: FretPosition; w: number }[] = [];
  const untested: FretPosition[] = [];
  for (const c of candidates) {
    const stat = cells[cellKey(quizType, c.string, c.fret)];
    if (stat && stat.n > 0) tested.push({ pos: c, w: statWeakness(stat, now) });
    else untested.push(c);
  }
  // 記録ゼロなら適応しない（呼び出し側で一様 random）
  if (tested.length === 0) return null;
  return rollBuckets(tested, untested);
}

/**
 * 度数モードの弱点優先選択。各候補の (ルートからの) 度数の弱点で重み付け。
 * 度数の記録が無ければ null（呼び出し側で一様 random）。
 */
export function pickWeightedIntervalPosition(
  rootNote: NoteName,
  strings: number[],
  fretRange: [number, number],
  noteFilter: string[] | null,
  accidental: Accidental,
  exclude?: (position: FretPosition) => boolean,
): FretPosition | null {
  const ss = strings.length ? strings : [0, 1, 2, 3, 4, 5];
  const [lo, hi] = fretRange;
  const candidates: FretPosition[] = [];
  for (const s of ss) {
    for (let f = lo; f <= hi; f++) {
      if (noteFilter && noteFilter.length && !noteFilter.includes(getNoteAt(s, f, accidental))) continue;
      // 直近に出した問題は候補から外す（同じ問題が続くと「進まない」ように見えるため）
      if (exclude?.({ string: s, fret: f })) continue;
      candidates.push({ string: s, fret: f });
    }
  }
  if (candidates.length === 0) return null;

  const dmap = load<DegreeStatMap>(DEGREES_KEY, {});
  const now = Date.now();
  const tested: { pos: FretPosition; w: number }[] = [];
  const untested: FretPosition[] = [];
  for (const c of candidates) {
    const stat = dmap[getIntervalAt(c.string, c.fret, rootNote)];
    if (stat && stat.n > 0) tested.push({ pos: c, w: statWeakness(stat, now) });
    else untested.push(c);
  }
  if (tested.length === 0) return null;
  return rollBuckets(tested, untested);
}

/** 配列の中央値 (セッション結果用)。 */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}
