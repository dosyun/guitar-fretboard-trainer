import { currentLanguageUrl } from '../i18n';
import { GOAL_PLANS, lastPlan, planLink, readProgress } from '../data/goalProgress';
import { readTechniqueAchievements, TECHNIQUES } from '../data/techniques';

export function CourseProgress() {
  if (currentLanguageUrl() !== '/fretboard/') return null;
  const last = lastPlan();
  const plans = GOAL_PLANS.map(plan => ({ plan, done: readProgress(plan).done.length }))
    .filter(p => p.done || p.plan === last).sort((a, b) => Number(b.plan === last) - Number(a.plan === last));
  const achieved = readTechniqueAchievements();
  const techniques = TECHNIQUES.filter(t => achieved[t.id]);
  if (!plans.length && !techniques.length) return null;

  return <section className="space-y-2 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5">
    <h3 className="font-semibold text-ink">コースと奏法の達成記録</h3>
    <ul className="divide-y divide-hair text-sm text-ink">
      {plans.map(({ plan, done }) => <li key={plan.id}>
        <a href={planLink(plan.id)} className="flex min-h-12 items-center justify-between gap-2 hover:underline">
          {plan.title}
          <span className="shrink-0 font-mono tabular-nums text-accent">{done === plan.count ? '修了' : `${done} / ${plan.count}日`} ›</span>
        </a>
      </li>)}
    </ul>
    <a href="/fretboard/?drill=courses" className="flex min-h-12 items-center border-t border-hair text-sm text-ink hover:underline">目的別コース一覧 ›</a>
    {techniques.length > 0 && <details>
      <summary className="min-h-12 cursor-pointer py-3 text-sm text-ink">{`達成した奏法  ${techniques.length} / ${TECHNIQUES.length}`}</summary>
      {techniques.map(t => <a className="flex min-h-12 items-center justify-between border-t border-hair text-sm text-ink hover:underline"
        key={t.id} href={'/fretboard/?drill=techniques&preset=' + t.id}>{t.title}<span className="text-dim">復習 ›</span></a>)}
    </details>}
  </section>;
}
