import { useEffect, useState } from 'react';
import { GOAL_COURSES } from '../data/goalCourses';
import { GOAL_PLANS, lastPlan, parsePlan, readProgress, saveProgress, togglePlanDay, type GoalPlan, type PlanProgress } from '../data/goalProgress';
import { recordPracticeDay } from '../data/practiceStore';

const groups = [
  { name: 'すべて', ids: GOAL_PLANS.map(p => p.id) },
  { name: '伴奏・コード', ids: ['barre', 'changes', 'finger', 'sing', 'rhythm'] },
  { name: 'ソロ・奏法', ids: ['improv', 'rock', 'blues', 'licks', 'expression'] },
  { name: '指板・耳・作曲', ids: ['notes', 'positions', 'ear', 'jazz', 'compose'] },
];
const totalDays = GOAL_PLANS.reduce((n, p) => n + p.count, 0);
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-lg border border-hair bg-panel px-3 text-sm text-ink hover:border-dim';
const panel = 'rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5';
const planFor = (plan: GoalPlan) => GOAL_COURSES.find(item => item.id === plan.id)!;

function catalogProgress() {
  return Object.fromEntries(GOAL_PLANS.map(plan => [plan.id, readProgress(plan)])) as Record<GoalPlan['id'], PlanProgress>;
}

export function GoalCourses({ preset, onSelect, onClose }: {
  preset?: string;
  onSelect: (value?: string) => void;
  onClose: () => void;
}) {
  const [group, setGroup] = useState(0);
  const selection = parsePlan(preset);
  const plan = selection?.plan;
  const [all, setAll] = useState(() => {
    const progress = catalogProgress();
    if (plan && selection.day) progress[plan.id].day = selection.day;
    return progress;
  });
  const [saved, setSaved] = useState(true);
  const [notice, setNotice] = useState('');
  const [last, setLast] = useState(lastPlan);
  const progress = plan ? all[plan.id] : undefined;
  const day = selection?.day ?? progress?.day ?? 1;

  useEffect(() => {
    if (plan && progress) {
      const ok = saveProgress(plan, { ...progress, day });
      // Browser storage may be disabled; keep the working copy usable.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSaved(ok);
    }
  }, [plan, progress, day]);

  function select(item?: GoalPlan, number?: number) {
    setNotice('');
    if (plan) setLast(plan);
    if (item && number) setAll(prev => ({ ...prev, [item.id]: { ...prev[item.id], day: number } }));
    onSelect(item ? item.id + (number ? '-' + number : '') : undefined);
    window.scrollTo(0, 0);
  }

  if (!plan || !progress) {
    const selected = last && all[last.id];
    return <section className="mx-auto w-full max-w-4xl space-y-3" aria-labelledby="plans-title">
      <div className="flex items-center justify-between gap-2">
        <h1 id="plans-title" className="text-xl font-semibold text-ink">目的別コース</h1>
        <button className={secondary} onClick={onClose}>ホームに戻る</button>
      </div>
      <p className="text-sm leading-relaxed text-dim">{`全${GOAL_PLANS.length}コース・${totalDays}日分。好きな日から始められます。`}</p>
      {last && selected && selected.done.length < last.count &&
        <button className="min-h-12 w-full rounded-lg bg-accent px-3 py-3 font-semibold text-bg" onClick={() => select(last, selected.day)}>
          {`${last.title}の第${selected.day}日を開く`} →
        </button>}
      <div role="group" aria-label="目的で絞り込む" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {groups.map(({ name }, i) => <button key={name} aria-pressed={group === i} onClick={() => setGroup(i)}
          className={secondary + ' aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent'}>{name}</button>)}
      </div>
      <ul className="divide-y divide-hair border-y border-hair">
        {GOAL_PLANS.filter(item => groups[group].ids.includes(item.id)).map(item => {
          const n = all[item.id].done.length;
          return <li key={item.id}>
            <button onClick={() => select(item)} className="flex w-full items-center gap-3 py-4 text-left hover:bg-surface sm:px-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{item.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-dim">{planFor(item).goal}</span>
              </span>
              <span className="shrink-0 text-right text-sm">
                <span className={n === item.count ? 'text-correct' : 'font-mono text-ink'}>{n === item.count ? '修了' : n ? `${n} / ${item.count}日` : `${item.count}日間`}</span>
                <span className="ml-2 text-dim" aria-hidden="true">›</span>
              </span>
            </button>
          </li>;
        })}
      </ul>
    </section>;
  }

  const course = planFor(plan);
  const lesson = course.days[day - 1];
  const source = '&from=plan-' + plan.id + '-' + day;
  const complete = progress.done.includes(day);
  const finished = progress.done.length === plan.count;
  function toggle() {
    if (!plan || !progress) return;
    const next = togglePlanDay(progress, day, plan.count);
    if (!complete && !progress.recorded.includes(day)) recordPracticeDay();
    setAll(prev => ({ ...prev, [plan.id]: next }));
    setNotice(complete ? `第${day}日の完了を取り消しました。` : `第${day}日を完了しました。`);
    onSelect(plan.id + '-' + next.day);
    window.scrollTo(0, 0);
  }
  return <section className="mx-auto w-full max-w-5xl space-y-3" aria-labelledby="plan-title">
    <div className="flex items-center justify-between gap-2">
      <button className="min-h-12 shrink-0 text-sm text-dim hover:text-ink" onClick={() => select()}>‹ コース一覧</button>
      <h1 id="plan-title" className="text-right text-lg font-semibold text-ink">{course.title}</h1>
    </div>
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className={panel + ' space-y-3'}>
        <div className="space-y-2 rounded-lg bg-glass p-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-mono text-xl text-accent">{`第${day}日`}</span>
            <span className="text-dim">{`約${lesson.minutes}分`}</span>
            <span className="font-mono text-ink">{`${progress.done.length} / ${plan.count}日完了`}</span>
          </div>
          <progress aria-label="コースの進み具合" className="block h-1.5 w-full accent-[var(--accent)]" max={plan.count} value={progress.done.length} />
        </div>
        {notice && <p role="status" className="text-sm text-correct">{notice}</p>}
        {!saved && <p role="alert" className="text-sm text-wrong">この端末には保存できません。画面を離れると進み具合が失われます。</p>}
        {finished && <p className="font-semibold text-correct">全日程を修了しました。気になる日を選んで復習できます。</p>}
        <h2 className="text-lg font-semibold leading-snug text-ink">{lesson.title}</h2>
        <p className="text-[15px] leading-relaxed text-ink">{lesson.task}</p>
        <a className="flex min-h-12 items-center justify-center rounded-lg bg-accent px-2 py-3 font-semibold text-bg"
          href={'/fretboard/' + lesson.query + source}>この日の練習を開く ↗</a>
        <div className="space-y-1 border-t border-hair pt-3">
          <h3 className="text-xs text-dim">できたか確認</h3>
          <p className="text-sm leading-relaxed text-ink">{lesson.check}</p>
        </div>
        <button onClick={toggle} className={secondary + ' w-full'}>
          {complete ? 'この日の完了を取り消す' : progress.done.length === plan.count - 1 ? '達成してコースを修了' : '達成して次の課題へ'}
        </button>
      </div>
      <aside className="space-y-3">
        <label className="flex items-center justify-between gap-2 text-sm text-dim">
          <span className="shrink-0">日を選ぶ</span>
          <select aria-label="練習日を選ぶ" className="min-h-12 min-w-0 flex-1 rounded-lg border border-hair bg-panel px-2 text-ink"
            value={day} onChange={e => select(plan, Number(e.target.value))}>
            {course.days.map((item, i) => <option key={i} value={i + 1}>{progress.done.includes(i + 1) ? '✓ ' : ''}{`第${i + 1}日 ${item.title}`}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={day === 1} className={secondary + ' disabled:opacity-40'} onClick={() => select(plan, day - 1)}>前の日</button>
          <button disabled={day === plan.count} className={secondary + ' disabled:opacity-40'} onClick={() => select(plan, day + 1)}>次の日</button>
        </div>
        <div className="divide-y divide-hair border-y border-hair text-sm text-ink">
          {lesson.query !== '?drill=mic&preset=record' && <a className="flex min-h-12 items-center justify-between hover:underline" href={'/fretboard/?drill=mic&preset=record' + source}>
            この日の録音・聴き比べ<span aria-hidden="true">›</span>
          </a>}
          <a className="flex min-h-12 items-center justify-between hover:underline" href={'/fretboard/?report=week' + source}>
            成長レポートを見る<span aria-hidden="true">›</span>
          </a>
        </div>
        <p className="text-sm leading-relaxed text-dim">{course.goal}</p>
        <p className="text-xs leading-relaxed text-dim">達成は自分で確認します。完了した日は「日を選ぶ」から見直せます。</p>
        <button className="min-h-12 w-full text-sm text-dim hover:text-ink" onClick={onClose}>ホームに戻る</button>
      </aside>
    </div>
  </section>;
}
