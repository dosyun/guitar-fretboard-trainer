import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOAL_COURSES } from './goalCourses';
import { GOAL_PLANS, PLAN_KEYS, lastPlan, parsePlan, planLink, readProgress, saveProgress, togglePlanDay } from './goalProgress';
import { readPracticalDrill } from './practicalDrills';
import { chordChangePreset } from './chordChanges';
import { findChordStudy } from './chordStudy';
import { parseTemporaryChords } from './performancePractice';
import { PHRASE_EXERCISES } from './phrasePractice';
import { parsePhrasePreset } from './phrasePreset';
import { ACCOMPANIMENT_EXERCISES } from './accompaniment';
import { MIC_MODES } from './micModes';
import { techniqueIndex } from './techniques';
import { clearPracticeData } from './practiceStore';

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, String(value)); }
  removeItem(key: string) { this.values.delete(key); }
}
let storage: MemoryStorage;
beforeEach(() => { storage = new MemoryStorage(); vi.stubGlobal('localStorage', storage); });
afterEach(() => vi.unstubAllGlobals());

describe('目的別コースの教材と遷移先', () => {
  it('15コース計320日がカタログの予定日数に一致し、各日に具体的な練習と達成基準がある', () => {
    expect(GOAL_COURSES).toHaveLength(15);
    expect(new Set(GOAL_COURSES.map(({ id }) => id)).size).toBe(15);
    expect(Object.fromEntries(GOAL_COURSES.map(({ id, days }) => [id, days.length]))).toEqual({
      barre: 7, changes: 14, notes: 30, improv: 30, blues: 14, jazz: 30, ear: 21,
      finger: 14, sing: 30, rock: 14, rhythm: 21, licks: 30, expression: 14, compose: 30, positions: 21,
    });
    expect(GOAL_COURSES.reduce((total, { days }) => total + days.length, 0)).toBe(320);
    for (const plan of GOAL_PLANS) {
      const course = GOAL_COURSES.find(({ id }) => id === plan.id)!;
      expect(course.title).toBe(plan.title);
      expect(course.goal.trim().length).toBeGreaterThan(0);
      expect(course.days).toHaveLength(plan.count);
      for (const [index, day] of course.days.entries()) {
        const context = `${plan.id}: day ${index + 1}`;
        for (const field of ['title', 'task', 'check', 'query'] as const) expect(day[field].trim().length, `${context}: ${field}`).toBeGreaterThan(0);
        expect(Number.isInteger(day.minutes) && day.minutes > 0, context).toBe(true);
      }
    }
  });

  it('ペンタフレーズ特訓で全30課題に一度ずつ取り組む', () => {
    const days = GOAL_COURSES.find(item => item.id === 'licks')!.days;
    const indexes = days.map(day => parsePhrasePreset(new URLSearchParams(day.query).get('preset') ?? undefined)?.index);
    expect(new Set(indexes)).toEqual(new Set(PHRASE_EXERCISES.map((_, index) => index)));
  });

  it('全320日のリンクが実在する練習・コードへつながり、presetも実装で解決できる', () => {
    const practiceModes = ['basic', 'chord-tone', 'progression', 'triad', 'key-func', 'ear', 'guide'];
    for (const course of GOAL_COURSES) for (const day of course.days) {
      const context = `${course.id}: ${day.title}: ${day.query}`;
      expect(day.query.startsWith('?'), context).toBe(true);
      const url = new URL('/fretboard/' + day.query, 'https://guitartoolbox.site');
      expect(url.origin, context).toBe('https://guitartoolbox.site');
      expect(url.pathname, context).toBe('/fretboard/');
      const params = url.searchParams;
      expect(['drill', 'practice', 'chord'].filter(key => params.has(key)), context).toHaveLength(1);
      for (const key of params.keys()) expect(['drill','practice','chord','preset'], context).toContain(key);
      const preset = params.get('preset');
      if (params.has('chord')) {
        expect(findChordStudy(params.get('chord')), context).toBeDefined();
        expect(preset, context).toBeNull();
      } else if (params.has('practice')) {
        expect(practiceModes, context).toContain(params.get('practice'));
        expect(preset, context).toBeNull();
      } else {
        const drill = readPracticalDrill(url.pathname, url.search);
        expect(drill, context).toBeDefined();
        if (drill === 'changes') expect(chordChangePreset(preset ?? undefined), context).toBeDefined();
        else if (drill === 'techniques') expect(techniqueIndex(preset ?? undefined), context).toBeGreaterThanOrEqual(0);
        else if (drill === 'phrases') {
          const selection = parsePhrasePreset(preset ?? undefined);
          expect(selection, context).toBeDefined();
          if (course.id === 'improv') expect(selection, context).toMatchObject({ root: 9, mode: 'play' });
          expect(day.task, context).toContain(PHRASE_EXERCISES[selection!.index].title);
        } else if (drill === 'accompaniment') expect(ACCOMPANIMENT_EXERCISES.some(item => item.id === preset), context).toBe(true);
        else if (drill === 'mic') expect(MIC_MODES.some(item => item.id === preset), context).toBe(true);
        else if (drill === 'rhythm') expect([null, 'stroke'], context).toContain(preset);
        else if (drill === 'backing') {
          if (preset !== 'blues' && preset !== 'custom') expect(parseTemporaryChords(preset ?? undefined), context).not.toBeNull();
        } else expect(preset, context).toBeNull();
      }
    }
  });
});

describe('目的別コースのURLと端末保存', () => {
  it('全コースの初日・最終日リンクをparsePlanで往復できる', () => {
    for (const plan of GOAL_PLANS) {
      expect(parsePlan(plan.id)).toEqual({ plan, day: undefined });
      for (const day of [1, plan.count]) {
        const link = new URL(planLink(plan.id, day), 'https://guitartoolbox.site');
        expect(readPracticalDrill(link.pathname, link.search)).toBe('courses');
        expect(parsePlan(link.searchParams.get('preset') ?? undefined)).toEqual({ plan, day });
      }
      expect(parsePlan(`${plan.id}-${plan.count + 1}`)).toEqual({ plan, day: undefined });
    }
    for (const value of [undefined, '', 'unknown', 'BARRE', 'barre-0', 'barre--1', 'barre-01', 'barre-1.5', 'barre-100', 'barre-1-extra']) expect(parsePlan(value)).toBeUndefined();
  });

  it('コースごとに選択日と完了を保存し、最後のコースも再開できる', () => {
    const first = GOAL_PLANS[0], second = GOAL_PLANS[1];
    expect(lastPlan()).toBeUndefined();
    expect(readProgress(first)).toEqual({ day: 1, done: [], recorded: [] });
    expect(saveProgress(first, { day: 3, done: [1,2], recorded: [1,2] })).toBe(true);
    expect(saveProgress(second, { day: 5, done: [4], recorded: [4] })).toBe(true);
    expect(readProgress(first)).toEqual({ day: 3, done: [1,2], recorded: [1,2] });
    expect(readProgress(second)).toEqual({ day: 5, done: [4], recorded: [4] });
    expect(lastPlan()).toEqual(second);
    storage.setItem('gft-last-plan-v1', 'unknown');
    expect(lastPlan()).toBeUndefined();
  });

  it('壊れた保存値から復旧し、不正な日・重複を除外して旧完了記録を保持する', () => {
    const plan = GOAL_PLANS[0], key = 'gft-plan-v1-' + plan.id;
    for (const value of ['invalid', 'null', '[]', '{}']) {
      storage.setItem(key, value);
      expect(readProgress(plan), value).toEqual({ day: 1, done: [], recorded: [] });
    }
    storage.setItem(key, JSON.stringify({ day: 99, done: [1,1,3,0,-1,8,1.5,'2',null], recorded: [2,2,0,99] }));
    expect(readProgress(plan)).toEqual({ day: 1, done: [1,3], recorded: [2,1,3] });
    storage.setItem(key, JSON.stringify({ day: 7, done: [7] }));
    expect(readProgress(plan)).toEqual({ day: 7, done: [7], recorded: [7] });
  });

  it('完了で未完了の日へ進み、取消しても実施済み記録を消さず再完了で重複しない', () => {
    const original = { day: 1, done: [2], recorded: [2] };
    const complete = togglePlanDay(original, 1, 7);
    expect(complete).toEqual({ day: 3, done: [1,2], recorded: [2,1] });
    expect(original).toEqual({ day: 1, done: [2], recorded: [2] });
    const undo = togglePlanDay(complete, 1, 7);
    expect(undo).toEqual({ day: 1, done: [2], recorded: [2,1] });
    expect(togglePlanDay(undo, 1, 7)).toEqual(complete);
    for (const day of [0,-1,8,1.5,NaN]) expect(togglePlanDay(original, day, 7)).toBe(original);
    let full = { day: 1, done: [] as number[], recorded: [] as number[] };
    for (let day = 1; day <= 7; day++) full = togglePlanDay(full, day, 7);
    expect(full.done).toEqual([1,2,3,4,5,6,7]);
    expect(full.recorded).toHaveLength(7);
    const reopened = togglePlanDay(full, 4, 7);
    expect(reopened.day).toBe(4);
    expect(reopened.done).toEqual([1,2,3,5,6,7]);
    expect(reopened.recorded).toHaveLength(7);
  });

  it('保存が拒否されても読み出しは初期値を返し、保存失敗を呼出元に通知する', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); },
    });
    expect(lastPlan()).toBeUndefined();
    expect(readProgress(GOAL_PLANS[0])).toEqual({ day: 1, done: [], recorded: [] });
    expect(saveProgress(GOAL_PLANS[0], { day: 1, done: [], recorded: [] })).toBe(false);
  });

  it('練習履歴の削除で全コースと奏法自己評価を消し、音・運指・自作伴奏の設定には干渉しない', () => {
    for (const plan of GOAL_PLANS) saveProgress(plan, { day: 2, done: [1], recorded: [1] });
    storage.setItem('gft-techniques-v1', '{"hammer":true}');
    storage.setItem('gft-drills-v1', '[{"mode":"techniques"}]');
    const settings = {
      'gft-sound-v1': 'off', 'gft-left-v1': '1',
      'gft-option-technique-bpm': '85', 'gft-option-technique-preset': '2',
      'gft-option-rhythm-pattern': '3', 'gft-custom-backing-v1': '["am","e"]',
    };
    for (const [key, value] of Object.entries(settings)) storage.setItem(key, value);
    clearPracticeData();
    for (const key of [...PLAN_KEYS, 'gft-techniques-v1', 'gft-drills-v1']) expect(storage.getItem(key), key).toBeNull();
    expect(lastPlan()).toBeUndefined();
    for (const plan of GOAL_PLANS) expect(readProgress(plan)).toEqual({ day: 1, done: [], recorded: [] });
    expect(Object.fromEntries(storage.values)).toEqual(settings);
  });
});
