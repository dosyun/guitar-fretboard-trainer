import { GOAL_COURSES } from '../data/goalCourses';
import type { GoalPlan } from '../data/goalProgress';

export function CourseCriterion({ plan, day, technique }: { plan: GoalPlan; day: number; technique: string }) {
  const task = GOAL_COURSES.find(item => item.id === plan.id)?.days[day - 1];
  if (!task || task.query !== '?drill=techniques&preset=' + technique) return null;
  return <div className="space-y-1 border-t border-hair pt-3 text-sm text-ink">
    <h2 className="font-semibold">コースの達成基準</h2>
    <p>{task.check}</p>
  </div>;
}
