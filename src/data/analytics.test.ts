import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from './analytics';
import type { CourseEventName } from './analytics';
import type { QuizType } from '../types/practice';

afterEach(() => vi.unstubAllGlobals());

describe('コース計測', () => {
  it('windowもgtagもないときは何もしない', () => {
    vi.stubGlobal('window', undefined);
    expect(() => track('course_view')).not.toThrow();
    vi.stubGlobal('window', {});
    expect(() => track('course_view')).not.toThrow();
    vi.stubGlobal('window', { gtag: 'unavailable' });
    expect(() => track('course_view')).not.toThrow();
  });

  it.each<CourseEventName>([
    'course_view', 'course_day_start', 'course_step_complete', 'course_day_complete', 'course_to_looper',
  ])('%sをeventとして1回送る', (name) => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    track(name, { course_day: 1, entry: 'direct', is_repeat: false });
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith('event', name, { course_day: 1, entry: 'direct', is_repeat: false });
  });

  it('パラメータ省略時も送信できる', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    track('course_view');
    expect(gtag).toHaveBeenCalledWith('event', 'course_view', undefined);
  });

  it('gtagの例外を外に出さない', () => {
    vi.stubGlobal('window', { gtag: () => { throw new Error('blocked'); } });
    expect(() => track('course_day_complete')).not.toThrow();
  });

  it('gtagプロパティへのアクセスが失敗しても例外を外に出さない', () => {
    vi.stubGlobal('window', { get gtag() { throw new Error('unavailable'); } });
    expect(() => track('course_view')).not.toThrow();
  });
});

it('gtagの読込前も既存キューを保持してArguments形式で追加する', () => {
  vi.stubGlobal('window', {});
  track('course_view', { entry: 'direct' });
  const queue = window.dataLayer!;
  expect(queue).toHaveLength(1);
  expect(Object.prototype.toString.call(queue[0])).toBe('[object Arguments]');
  expect(Array.from(queue[0] as IArguments)).toEqual(['event', 'course_view', { entry: 'direct' }]);
  track('course_day_start', { course_day: 2 });
  expect(window.dataLayer).toBe(queue);
  expect(queue).toHaveLength(2);
  expect(Array.from(queue[1] as IArguments)).toEqual(['event', 'course_day_start', { course_day: 2 }]);
});

describe('ツール利用の初回計測', () => {
  beforeEach(() => vi.resetModules());

  it.each(['fretboard_quiz_start', 'ear_training_start'] as const)(
    '%sは同じページで初回だけ送る',
    async (name) => {
      const { trackOnce } = await import('./analytics');
      const gtag = vi.fn();
      vi.stubGlobal('window', { gtag });
      trackOnce(name, { tool_name: 'fretboard' });
      expect(gtag.mock.calls).toEqual([['event', name, { tool_name: 'fretboard' }]]);
      trackOnce(name, { tool_name: 'fretboard' });
      expect(gtag).toHaveBeenCalledTimes(1);
    },
  );

  it('音名と耳トレは互いに独立して初回を数える', async () => {
    const { trackOnce } = await import('./analytics');
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackOnce('fretboard_quiz_start', { tool_name: 'fretboard' });
    trackOnce('ear_training_start', { tool_name: 'fretboard' });
    trackOnce('fretboard_quiz_start', { tool_name: 'fretboard' });
    trackOnce('ear_training_start', { tool_name: 'fretboard' });
    expect(gtag.mock.calls).toEqual([
      ['event', 'fretboard_quiz_start', { tool_name: 'fretboard' }],
      ['event', 'ear_training_start', { tool_name: 'fretboard' }],
    ]);
  });

  it.each(['position-to-note', 'note-to-position'] as const)(
    '%sの最初の回答で送り、もう一方の音名モードでも再送しない',
    async (quizType) => {
      const { trackNoteQuizAttempt } = await import('./analytics');
      const gtag = vi.fn();
      vi.stubGlobal('window', { gtag });
      trackNoteQuizAttempt(quizType);
      expect(gtag.mock.calls).toEqual([
        ['event', 'fretboard_quiz_start', { tool_name: 'fretboard' }],
      ]);
      trackNoteQuizAttempt('position-to-note');
      trackNoteQuizAttempt('note-to-position');
      expect(gtag).toHaveBeenCalledTimes(1);
    },
  );

  it.each<QuizType>([
    'interval', 'chordtone', 'progression', 'guidetone', 'keyfunc', 'ear', 'course-triad',
  ])('%sの回答では送らず、その後の音名回答は数える', async (quizType) => {
    const { trackNoteQuizAttempt } = await import('./analytics');
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackNoteQuizAttempt(quizType);
    expect(gtag).not.toHaveBeenCalled();
    trackNoteQuizAttempt('position-to-note');
    expect(gtag.mock.calls).toEqual([
      ['event', 'fretboard_quiz_start', { tool_name: 'fretboard' }],
    ]);
  });

  it('gtag読込前も既存キューに初回だけ追加する', async () => {
    const { trackOnce } = await import('./analytics');
    vi.stubGlobal('window', { dataLayer: ['existing'] });
    trackOnce('ear_training_start', { tool_name: 'fretboard' });
    trackOnce('ear_training_start', { tool_name: 'fretboard' });
    expect(window.dataLayer).toHaveLength(2);
    expect(window.dataLayer![0]).toBe('existing');
    expect(Object.prototype.toString.call(window.dataLayer![1])).toBe('[object Arguments]');
    expect(Array.from(window.dataLayer![1] as IArguments)).toEqual([
      'event', 'ear_training_start', { tool_name: 'fretboard' },
    ]);
  });

  it('送信が失敗しても例外を出さず、同じイベントを再試行しない', async () => {
    const { trackOnce } = await import('./analytics');
    const gtag = vi.fn(() => { throw new Error('blocked'); });
    vi.stubGlobal('window', { gtag });
    expect(() => trackOnce('ear_training_start', { tool_name: 'fretboard' })).not.toThrow();
    expect(() => trackOnce('ear_training_start', { tool_name: 'fretboard' })).not.toThrow();
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it('windowがないときは送信済みにしない', async () => {
    const { trackOnce } = await import('./analytics');
    vi.stubGlobal('window', undefined);
    expect(() => trackOnce('ear_training_start', { tool_name: 'fretboard' })).not.toThrow();
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackOnce('ear_training_start', { tool_name: 'fretboard' });
    expect(gtag.mock.calls).toEqual([['event', 'ear_training_start', { tool_name: 'fretboard' }]]);
  });
});
