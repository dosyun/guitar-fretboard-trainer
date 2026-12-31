import { useEffect, useState } from 'react';
import type { GoalId } from '../data/goal';
import { getSkillMetrics } from '../data/skillStore';
import { LENGTHS, makeRoutine, nextStep, readRoutine, routineLink, saveRoutine, stepsFor, type Minutes, type Routine } from '../data/routine';
import { usePracticeSetting } from '../hooks/usePracticeSetting';

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function PracticeRoutine({ goal }: { goal: GoalId }) {
  const [choice, choose] = usePracticeSetting<Minutes>('routine-minutes', 10, LENGTHS);
  const [saved, setSaved] = useState(readRoutine);
  const [error, setError] = useState(false);
  const active = saved?.goal === goal ? saved : undefined;
  const plan = active ?? makeRoutine(goal, choice, getSkillMetrics());
  const steps = stepsFor(plan);
  const step = steps[plan.index];
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h2 id="daily-title" className="text-lg font-semibold text-ink">今日の練習</h2>
      {active ? <button className="min-h-12 text-sm text-dim hover:text-ink" onClick={() => {
        saveRoutine(); setSaved(undefined);
      }}>メニューを組み直す</button> : <span className="text-sm text-dim">練習時間を選ぶ</span>}
    </div>
    {!active && <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="練習時間を選ぶ">
      {LENGTHS.map(time => <button key={time} aria-pressed={choice === time} onClick={() => choose(time)}
        className="min-h-12 rounded-lg border border-hair bg-panel text-sm text-ink aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent">{`${time}分`}</button>)}
    </div>}
    <ol className="divide-y divide-hair">
      {steps.map((entry, i) => <li key={entry.query} className="flex items-center justify-between gap-2 py-1.5 text-sm">
        <span className={i < plan.index ? 'text-dim' : 'text-ink'}>
          <span className="mr-2 font-mono text-dim">{i < plan.index ? '✓' : i+1}</span>
          {entry.title}{entry.review && <span className="ml-2 text-xs text-dim">苦手の復習</span>}
        </span>
        <span className="shrink-0 font-mono tabular-nums text-dim">{active && i === plan.index ? clock(plan.remaining) : `${entry.duration}分`}</span>
      </li>)}
    </ol>
    <a href={routineLink(plan)} onClick={e => { if (!saveRoutine(plan)) { e.preventDefault(); setError(true); } }}
      className="flex min-h-12 items-center justify-center rounded-lg bg-accent px-2 py-3 text-center font-semibold text-bg">
      {active ? `${step.title}から再開` : `${choice}分の練習をはじめる`} →
    </a>
    {error && <p role="alert" className="text-sm text-wrong">進み具合を保存できません。<a className="underline" href={'/fretboard/' + step.query}>この課題だけ開く</a></p>}
  </div>;
}

export function RoutineBar({ plan, onExit }: { plan: Routine; onExit: () => void }) {
  const [remaining, setRemaining] = useState(plan.remaining);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const steps = stepsFor(plan);
  const step = steps[plan.index];
  const next = nextStep(plan);

  useEffect(() => {
    if (paused || !remaining) return;
    const tick = window.setInterval(() => {
      if (document.hidden) return;
      // Another tab may have advanced or cleared the menu while this page was hidden.
      const current = readRoutine();
      if (!current || current.goal !== plan.goal || current.minutes !== plan.minutes ||
          current.index !== plan.index || current.weak !== plan.weak || current.remaining !== remaining) {
        setPaused(true);
        setFailed(true);
        return;
      }
      const left = remaining - 1;
      setRemaining(left);
      if (!saveRoutine({ ...plan, remaining: left })) setFailed(true);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [paused, plan, remaining]);

  return <aside className="flex flex-wrap items-center gap-x-3 rounded-lg border border-hair bg-glass px-3 text-sm text-ink" aria-label="時間別メニュー">
    <span className="flex-1 whitespace-nowrap py-1">{`${plan.minutes}分 · ${plan.index + 1}/${steps.length}`} {step.title}</span>
    {remaining > 0 ? <button className="min-h-12 font-mono tabular-nums text-accent" onClick={() => setPaused(!paused)}>
      {clock(remaining)} {paused ? '計時再開' : '時計を止める'}
    </button> : <span role="status" className="text-correct">目安時間に到達</span>}
    <a className="inline-flex min-h-12 items-center underline" href={next ? routineLink(next) : '/fretboard/'}
      onClick={e => { if (!saveRoutine(next)) { e.preventDefault(); setFailed(true); } else setPaused(true); }}>
      {next ? '次の課題へ' : '練習を終える'} →
    </a>
    <button className="min-h-12 text-dim hover:text-ink" onClick={onExit}>タイマーを閉じる</button>
    {failed && <p role="alert" className="w-full text-wrong">進み具合を保存できません。</p>}
  </aside>;
}
