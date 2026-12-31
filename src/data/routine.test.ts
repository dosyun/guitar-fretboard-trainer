import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LENGTHS, makeRoutine, nextStep, readRoutine, routineAtEntry, routineLink, saveRoutine, stepsFor } from './routine';
import { activityLink } from './activityLink';
import { safeActivity } from './favorites';
import { getSkillMetrics } from './skillStore';

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('builds a distinct set of reachable exercises for each duration and goal', () => {
  for (const minutes of LENGTHS) for (const goal of ['note', 'chord', 'improv', 'compose'] as const) {
    const steps = stepsFor(makeRoutine(goal, minutes, []));
    expect(steps.reduce((sum, step) => sum + step.duration, 0)).toBe(minutes);
    expect(new Set(steps.map(step => step.query)).size).toBe(steps.length);
    for (const step of steps) expect(safeActivity(step.query, step.title), step.query).toBeDefined();
  }
});

it('reviews a supported weakness with enough observations and avoids duplicate steps', () => {
  const plan = makeRoutine('improv', 5, [
    { id: 'note', n: 4, accuracy: 0 }, { id: 'keyfunc', n: 5, accuracy: .4 },
    { id: 'chordtone', n: 12, accuracy: .7 },
  ]);
  expect(stepsFor(plan)[0]).toMatchObject({ review: true, query: '?practice=key-func' });
  expect(stepsFor({ ...plan, goal: 'compose' }).filter(step => step.review)).toHaveLength(1);
});

it('restores only the current exercise and time, and clears the completed routine', () => {
  const first = makeRoutine('improv', 5, []);
  const second = { ...nextStep(first)!, remaining: 13 };
  saveRoutine(second);
  expect(routineAtEntry(routineLink(first).slice('/fretboard/'.length))).toBeUndefined();
  expect(routineAtEntry('?drill=techniques&preset=slide&routine=2')).toBeUndefined();
  expect(routineAtEntry('?drill=techniques&preset=hammer&routine=2')).toEqual(second);
  const last = nextStep(second)!;
  expect(last.remaining).toBe(120);
  expect(nextStep(last)).toBeUndefined();
  saveRoutine(nextStep(last));
  expect(readRoutine()).toBeUndefined();
});

it('ignores malformed settings on home', () => {
  const valid = makeRoutine('note', 10, []);
  for (const invalid of [{ remaining: 999 }, { index: -1 }, { minutes: 1 }, { goal: 'toString' }, { weak: 'bogus' }]) {
    localStorage.setItem('gft-routine-v1', JSON.stringify({ ...valid, ...invalid }));
    expect(readRoutine()).toBeUndefined();
  }
  localStorage.setItem('gft-skills-v1', 'null');
  expect(() => getSkillMetrics()).not.toThrow();
});

it('resumes the selected subpage, rejecting unrecognized microphone presets', () => {
  for (const [mode, preset] of [['mic','record'], ['techniques','hammer'], ['courses','improv-11'], ['accompaniment','capo']]) {
    const link = activityLink(mode, '', preset);
    expect(link.query).toBe('?drill=' + mode + '&preset=' + preset);
    expect(safeActivity(link.query, link.title)).toBeDefined();
  }
  expect(activityLink('mic', '', 'unknown').query).toBe('?drill=mic&preset=tuner');
});
