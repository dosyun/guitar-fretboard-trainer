import type { QuizType } from '../types/practice';

export type CourseEventName =
  | 'course_view'
  | 'course_day_start'
  | 'course_step_complete'
  | 'course_day_complete'
  | 'course_to_looper'
  | 'fretboard_quiz_start'
  | 'ear_training_start';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (
      command: 'event',
      name: CourseEventName,
      params?: Record<string, string | number | boolean>,
    ) => void;
  }
}

export function track(
  name: CourseEventName,
  params?: Record<string, string | number | boolean>,
): void {
  try {
    if (typeof window === 'undefined') return;
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params);
    } else {
      window.dataLayer ??= [];
      const queue: NonNullable<Window['gtag']> = function () {
        // eslint-disable-next-line prefer-rest-params -- gtag の標準キューは Arguments を保持する。
        window.dataLayer!.push(arguments);
      };
      queue('event', name, params);
    }
  } catch {
    // 計測の失敗で練習を止めない。
  }
}

const sentEvents = new Set<CourseEventName>();

export function trackOnce(
  name: CourseEventName,
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined' || sentEvents.has(name)) return;
  sentEvents.add(name);
  track(name, params);
}

export function trackNoteQuizAttempt(quizType: QuizType): void {
  if (quizType === 'position-to-note' || quizType === 'note-to-position') {
    trackOnce('fretboard_quiz_start', { tool_name: 'fretboard' });
  }
}
