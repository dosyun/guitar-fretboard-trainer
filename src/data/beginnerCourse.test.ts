import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BEGINNER_DAYS, BEGINNER_STORAGE_KEY, emptyBeginnerProgress, loadBeginnerProgress,
  nextBeginnerDay, saveBeginnerProgress, setBeginnerDayComplete } from './beginnerCourse';
import { recordPracticeDay } from './practiceStore';
import { LESSONS } from './lessons';
import { CHORD_STUDIES } from './chordStudy';
import { beginnerCourseEnglish } from '../i18n/beginnerCourse';

vi.mock('./practiceStore', () => ({ recordPracticeDay: vi.fn() }));
let values: Map<string, string>;
beforeEach(() => {
  values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllGlobals());

describe('beginner progress', () => {
  it('persists completion and selection, and finds the next unfinished day', () => {
    const progress = { ...setBeginnerDayComplete(emptyBeginnerProgress(), 1, true), selectedDay: 4 };
    expect(saveBeginnerProgress(progress)).toBe(true);
    expect(loadBeginnerProgress()).toEqual({ progress, available: true });
    expect(nextBeginnerDay(progress)).toBe(2);
    expect(values.has('gft-course-v1')).toBe(false);
  });
  it('records the first completion once even after undo, reload and recompletion', () => {
    let progress = setBeginnerDayComplete(emptyBeginnerProgress(), 2, true);
    progress = setBeginnerDayComplete(progress, 2, true);
    expect(recordPracticeDay).toHaveBeenCalledTimes(1);
    progress = setBeginnerDayComplete(progress, 2, false);
    expect(progress.completedDays).toEqual([]);
    saveBeginnerProgress(progress);
    progress = setBeginnerDayComplete(loadBeginnerProgress().progress, 2, true);
    expect(progress.completedDays).toEqual([2]);
    expect(recordPracticeDay).toHaveBeenCalledTimes(1);
    setBeginnerDayComplete(progress, 3, true);
    expect(recordPracticeDay).toHaveBeenCalledTimes(2);
  });
  it.each(['{', 'null', '[]', JSON.stringify({ ...emptyBeginnerProgress(), version: 2 }),
    JSON.stringify({ ...emptyBeginnerProgress(), selectedDay: 31 }),
    JSON.stringify({ ...emptyBeginnerProgress(), completedDays: [1], recordedDays: [] }),
    JSON.stringify({ ...emptyBeginnerProgress(), recordedDays: [0] }),
    JSON.stringify({ ...emptyBeginnerProgress(), recordedDays: [1, 1] }),
  ])('recovers from invalid stored data: %s', (raw) => {
    values.set(BEGINNER_STORAGE_KEY, raw);
    expect(loadBeginnerProgress()).toEqual({ progress: emptyBeginnerProgress(), available: false });
  });
  it('handles storage read and write failures without throwing', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('quota'); },
    });
    expect(loadBeginnerProgress().available).toBe(false);
    expect(saveBeginnerProgress(emptyBeginnerProgress())).toBe(false);
    expect(setBeginnerDayComplete(emptyBeginnerProgress(), 1, true).completedDays).toEqual([1]);
  });
  it('keeps the final review available after all thirty days and rejects invalid day IDs', () => {
    const progress = { ...emptyBeginnerProgress(), completedDays: Array.from({ length: 30 }, (_, i) => i + 1) };
    expect(nextBeginnerDay(progress)).toBe(30);
    for (const day of [0, 31, 1.5, NaN]) {
      expect(() => setBeginnerDayComplete(progress, day, true)).toThrow(RangeError);
    }
  });
});

describe('beginner curriculum', () => {
  it('has thirty short tasks with achievable goals and links to existing materials', () => {
    expect(BEGINNER_DAYS.map((day) => day.day)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    const drills = new Set(['changes', 'pentatonic', 'backing', 'rhythm', 'listening', 'beginner']);
    for (const day of BEGINNER_DAYS) {
      expect(day.steps).toHaveLength(2);
      for (const step of day.steps) expect(step).toMatch(/^4分：.+。$/);
      expect(day.goal.length).toBeGreaterThan(15);
      const params = new URLSearchParams(day.resource.query);
      if (params.has('lesson')) expect(LESSONS.some((lesson) => lesson.id === params.get('lesson'))).toBe(true);
      else if (params.has('chord')) expect(CHORD_STUDIES.some((chord) => chord.slug === params.get('chord'))).toBe(true);
      else if (params.has('drill')) expect(drills.has(params.get('drill')!)).toBe(true);
      else expect(params.get('practice')).toBe('basic');
    }
  });
  it('provides English for every curriculum title, instruction, goal and resource label', () => {
    for (const day of BEGINNER_DAYS) {
      for (const text of [day.title, ...day.steps, day.goal, day.resource.label]) {
        expect(beginnerCourseEnglish[text], text).toBeTruthy();
        expect(beginnerCourseEnglish[text]).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      }
    }
  });
});
