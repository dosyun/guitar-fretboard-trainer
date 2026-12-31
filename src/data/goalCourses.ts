import { acousticJa } from '../i18n/goalCoursesAcousticJa';
import { leadJa } from '../i18n/goalCoursesLeadJa';
import { basicsJa } from '../i18n/goalCoursesBasicsJa';
import { playingJa } from '../i18n/goalCoursesPlayingJa';
import type { CourseId } from './goalProgress';

export interface GoalDay {
  title: string;
  minutes: number;
  task: string;
  check: string;
  query: string;
}

export interface GoalCourse {
  id: CourseId;
  title: string;
  goal: string;
  days: GoalDay[];
}

export const GOAL_COURSES = [...basicsJa, ...playingJa, ...acousticJa, ...leadJa];
