import { recordPracticeDay } from './practiceStore';
import { isPracticalDrill, type PracticalDrill } from './practicalDrills';
import { safeActivity } from './favorites';

export interface DrillResult {
  mode: PracticalDrill;
  label: string;
  count: number;
  seconds: number;
  correct?: number;
  /** クリックの設定と予定した反復を最後まで再生したか。演奏精度の判定には使わない。 */
  bpm?: number;
  completed?: boolean;
}

type Completed = DrillResult & { at: number };
const HISTORY = 'gft-drills-v1';
const RECENT = 'gft-recent-v1';

function valid(item: Completed): boolean {
  return !!item && isPracticalDrill(item.mode) && typeof item.label === 'string'
    && Number.isInteger(item.count) && item.count > 0 && Number.isFinite(item.at)
    && Number.isFinite(item.seconds) && item.seconds >= 0
    && (item.bpm === undefined || (Number.isInteger(item.bpm) && item.bpm > 0 && item.bpm <= 400))
    && (item.completed === undefined || typeof item.completed === 'boolean')
    && (item.correct === undefined || (Number.isInteger(item.correct) && item.correct >= 0 && item.correct <= item.count));
}

export function drillHistory(): Completed[] {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY) ?? '[]');
    return Array.isArray(list) ? list.filter(valid).slice(0, 500) : [];
  } catch { return []; }
}

export function recordDrill(result: DrillResult) {
  const item = { ...result, seconds: Math.round(result.seconds), at: Date.now() };
  if (!valid(item)) return;
  try {
    localStorage.setItem(HISTORY, JSON.stringify([item, ...drillHistory().slice(0, 499)]));
    recordPracticeDay();
  } catch { /* 保存できなくても練習は続ける */ }
}

export function rememberActivity(query: string, title: string) {
  const activity = safeActivity(query, title);
  if (!activity) return;
  try { localStorage.setItem(RECENT, JSON.stringify(activity)); } catch { /* 端末内にのみ保存 */ }
}

export function recentActivity(): {query: string; title: string} | undefined {
  try {
    const item = JSON.parse(localStorage.getItem(RECENT) ?? 'null');
    return safeActivity(item?.query, item?.title);
  } catch { /* 古い記録を無視 */ }
}
