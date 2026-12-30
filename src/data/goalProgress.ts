// Only the catalog is needed on the home screen. Day-by-day material loads on demand.
export const GOAL_PLANS = [
  { id: 'barre', title: 'Fコード克服', count: 7, tags: 'バレー セーハ' },
  { id: 'changes', title: 'コードチェンジ特訓', count: 14, tags: '押さえ替え 伴奏' },
  { id: 'notes', title: '指板完全暗記', count: 30, tags: '指板暗記 音名' },
  { id: 'improv', title: 'アドリブ入門', count: 30, tags: 'ペンタトニック ソロ' },
  { id: 'blues', title: 'ブルースギター入門', count: 14, tags: 'シャッフル 12小節' },
  { id: 'jazz', title: 'ジャズギター入門', count: 30, tags: 'コード セブンス ii-V-I ガイド音' },
  { id: 'ear', title: '耳コピ入門', count: 21, tags: '耳トレ 音程 作曲' },
] as const;
export type GoalPlan = typeof GOAL_PLANS[number];
export type CourseId = GoalPlan['id'];
export interface PlanProgress {
  day: number;
  done: number[];
  recorded: number[];
}
const LAST_PLAN = 'gft-last-plan-v1';
const key = (id: CourseId) => 'gft-plan-v1-' + id;
export const PLAN_KEYS = [LAST_PLAN, ...GOAL_PLANS.map(p => key(p.id))];

export function planLink(id: CourseId, day?: number) {
  return '/fretboard/?drill=courses&preset=' + id + (day ? '-' + day : '');
}

export function parsePlan(value?: string) {
  const match = /^([a-z]+)(?:-([1-9]\d?))?$/.exec(value ?? '');
  const plan = GOAL_PLANS.find(p => p.id === match?.[1]);
  if (!plan) return;
  const day = Number(match?.[2]);
  return { plan, day: day >= 1 && day <= plan.count ? day : undefined };
}

export function lastPlan() {
  try { return GOAL_PLANS.find(p => p.id === localStorage.getItem(LAST_PLAN)); }
  catch { return undefined; }
}

export function readProgress(plan: GoalPlan): PlanProgress {
  const valid = (n: unknown): n is number => Number.isInteger(n) && Number(n) > 0 && Number(n) <= plan.count;
  const days = (list: unknown) => Array.isArray(list) ? [...new Set(list.filter(valid))] : [];
  try {
    const raw = JSON.parse(localStorage.getItem(key(plan.id)) ?? '{}');
    const done = days(raw.done);
    return { day: valid(raw.day) ? raw.day : 1, done, recorded: [...new Set([...days(raw.recorded), ...done])] };
  } catch { return { day: 1, done: [], recorded: [] }; }
}

export function saveProgress(plan: GoalPlan, progress: PlanProgress) {
  try {
    localStorage.setItem(key(plan.id), JSON.stringify(progress));
    localStorage.setItem(LAST_PLAN, plan.id);
    return true;
  } catch { return false; }
}

export function togglePlanDay(progress: PlanProgress, day: number, total: number): PlanProgress {
  if (!Number.isInteger(day) || day < 1 || day > total) return progress;
  if (progress.done.includes(day)) {
    return { ...progress, day, done: progress.done.filter(d => d !== day) };
  }
  const done = [...progress.done, day].sort((a, b) => a - b);
  let next = day;
  for (let i = 0; i < total; i++) {
    next = next % total + 1;
    if (!done.includes(next)) break;
  }
  return { day: next, done, recorded: [...new Set([...progress.recorded, day])] };
}
