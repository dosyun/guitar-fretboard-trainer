import type { GoalId } from './goal';
import type { SkillId } from './skillStore';

export const LENGTHS = [5, 10, 15, 30] as const;
export type Minutes = typeof LENGTHS[number];
const split = { 5: [1, 2, 2], 10: [2, 3, 5], 15: [2, 4, 4, 5], 30: [4, 8, 8, 10] };
const activities = {
  notes: ['指板の音名', '?practice=basic'],
  chord: ['コードトーン', '?practice=chord-tone'],
  triad: ['トライアド', '?practice=triad'],
  ear: ['耳トレ', '?practice=ear'],
  guide: ['ガイド音', '?practice=guide'],
  progression: ['コード進行', '?practice=progression'],
  key: ['キー機能', '?practice=key-func'],
  pentatonic: ['ペンタトニック', '?drill=pentatonic'],
  hammer: ['ハンマリング', '?drill=techniques&preset=hammer'],
  changes: ['コードチェンジ', '?drill=changes'],
  finger: ['指弾き入門', '?drill=accompaniment&preset=finger'],
  arp: ['アルペジオ実践', '?drill=accompaniment&preset=arp'],
  phrases: ['ペンタとTAB譜', '?drill=phrases'],
  listen: ['コード耳トレ', '?drill=listening'],
  backing: ['伴奏とコードトーン', '?drill=backing'],
  play: ['ギターで弾いて回答', '?drill=mic&preset=play'],
};
type Exercise = keyof typeof activities;
const plans: Record<GoalId, Exercise[]> = {
  note: ['notes', 'pentatonic', 'chord', 'play'],
  chord: ['triad', 'changes', 'finger', 'arp'],
  improv: ['chord', 'hammer', 'pentatonic', 'phrases'],
  compose: ['ear', 'key', 'listen', 'backing'],
};
const review: Partial<Record<SkillId, Exercise>> = {
  note: 'notes', triad: 'triad', chordtone: 'chord', guidetone: 'guide', progression: 'progression',
  keyfunc: 'key', ear: 'ear', 'ear-phrase': 'ear',
};
export interface Routine {
  goal: GoalId;
  minutes: Minutes;
  weak?: Exercise;
  index: number;
  remaining: number;
}
export function stepsFor(plan: Pick<Routine, 'minutes' | 'goal' | 'weak'>) {
  const times = split[plan.minutes];
  const order = [...plans[plan.goal]];
  if (times.length === 3) order.splice(2, 1);
  if (plan.weak && !order.slice(1).includes(plan.weak)) order[0] = plan.weak;
  return order.map((id, i) => ({
    title: activities[id][0], query: activities[id][1], duration: times[i], review: id === plan.weak,
  }));
}

export function makeRoutine(goal: GoalId, minutes: Minutes, stats: {id: SkillId; n: number; accuracy: number}[]): Routine {
  const weakest = stats.filter(s => s.n >= 5 && s.accuracy < .85 && review[s.id])
    .sort((a, b) => a.accuracy - b.accuracy)[0];
  return { goal, minutes, weak: weakest && review[weakest.id], index: 0, remaining: split[minutes][0] * 60 };
}

const KEY = 'gft-routine-v1';
export function readRoutine(): Routine | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!raw || !LENGTHS.includes(raw.minutes) || typeof raw.goal !== 'string' || !Object.hasOwn(plans, raw.goal)
      || (raw.weak !== undefined && !Object.values(review).includes(raw.weak))) return;
    const steps = stepsFor(raw);
    if (!Number.isInteger(raw.index) || !steps[raw.index] || !Number.isInteger(raw.remaining)
      || raw.remaining < 0 || raw.remaining > steps[raw.index].duration * 60) return;
    return raw;
  } catch { return; }
}

export function saveRoutine(plan?: Routine) {
  try {
    if (plan) localStorage.setItem(KEY, JSON.stringify(plan));
    else localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}

export function routineLink(plan: Routine) {
  return '/fretboard/' + stepsFor(plan)[plan.index].query + '&routine=' + (plan.index + 1);
}

export function routineAtEntry(query: string) {
  const current = readRoutine();
  if (!current) return;
  const params = new URLSearchParams(query);
  const expected = new URLSearchParams(routineLink(current).split('?')[1]);
  if (Array.from(expected).every(([key, value]) => params.get(key) === value)) return current;
}

export function nextStep(plan: Routine) {
  const next = stepsFor(plan)[plan.index + 1];
  if (next) return { ...plan, index: plan.index + 1, remaining: next.duration * 60 };
}
