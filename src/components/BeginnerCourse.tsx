import { useState } from 'react';
import { BEGINNER_DAYS, loadBeginnerProgress, nextBeginnerDay, saveBeginnerProgress,
  setBeginnerDayComplete, type BeginnerProgress } from '../data/beginnerCourse';
import { currentLanguageUrl } from '../i18n';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-4 py-3 text-sm text-ink hover:border-dim focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

export function BeginnerCourse({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState(() => {
    const loaded = loadBeginnerProgress();
    return { ...loaded, progress: { ...loaded.progress, selectedDay: loaded.progress.completedDays.includes(loaded.progress.selectedDay)
      ? nextBeginnerDay(loaded.progress) : loaded.progress.selectedDay } };
  });
  const [message, setMessage] = useState('');
  const { progress } = state;
  const day = BEGINNER_DAYS[progress.selectedDay - 1];
  const completed = progress.completedDays.includes(day.day);
  const allComplete = progress.completedDays.length === BEGINNER_DAYS.length;

  function persist(updated: BeginnerProgress) {
    const available = saveBeginnerProgress(updated);
    setState({ progress: updated, available });
  }
  function selectDay(selectedDay: number) {
    persist({ ...progress, selectedDay });
    setMessage('');
  }
  function toggleComplete() {
    persist(setBeginnerDayComplete(progress, day.day, !completed));
    setMessage(completed ? '完了を取り消しました。' : 'この日の練習を完了にしました。');
  }

  return (
    <section className="min-w-0 space-y-5" aria-labelledby="beginner-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="beginner-title" className="text-xl font-semibold text-ink">初心者30日コース</h1>
        <button type="button" onClick={onClose} className={secondary}>ホームに戻る</button>
      </div>
      <p className="text-sm leading-relaxed text-dim">1日約8分が目安です。ギターを使い、手順を試してから自分で完了にします。日付の連続や順番に関係なく、自分のペースで進められます。</p>
      <p className="text-sm leading-relaxed text-dim">痛みが出たら手を休めます。教材を開いた後はブラウザの戻る操作でこのコースへ戻れます。</p>
      {!state.available && <p role="alert" className="text-sm text-wrong">進捗を読み込めないか、保存できない状態です。この画面では続けられますが、閉じると進捗が失われることがあります。</p>}
      <div className="rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-glass p-3">
          <p className="font-mono text-3xl tabular-nums text-accent">{progress.completedDays.length}<span className="text-base text-dim"> / 30</span></p>
          <p className="text-sm text-dim">完了した日数</p>
        </div>
        {allComplete && <p className="mb-5 text-sm text-correct">30日分の練習を完了しました。全日一覧から苦手な日を復習できます。</p>}
        <p className="mb-2 font-mono text-sm text-dim">{`第${day.day}日`}{completed && '（完了）'}</p>
        <h2 className="text-lg font-semibold text-ink">{day.title}</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-6 text-sm leading-relaxed text-ink">
          {day.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <a href={`${currentLanguageUrl()}${day.resource.query}`} className="mt-3 inline-flex min-h-12 items-center text-sm text-ink underline underline-offset-4">{day.resource.label}</a>
        <h3 className="mt-4 text-sm font-semibold text-ink">今日の達成基準</h3>
        <p className="mt-2 text-sm leading-relaxed text-dim">{day.goal}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={toggleComplete} aria-pressed={completed}
            className={completed ? secondary : 'min-h-12 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink'}>
            {completed ? 'この日の完了を取り消す' : '基準を確認して完了にする'}
          </button>
          {completed && !allComplete && <button type="button" onClick={() => selectDay(nextBeginnerDay(progress))} className={secondary}>次の未完了日へ</button>}
        </div>
        <p role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-dim">{message}</p>
      </div>
      <details className="border-y border-hair py-1">
        <summary className="min-h-12 cursor-pointer py-3 text-sm text-ink">全日一覧から選ぶ</summary>
        <ol className="divide-y divide-hair">
          {BEGINNER_DAYS.map((item) => <li key={item.day}>
            <button type="button" onClick={() => selectDay(item.day)} aria-current={item.day === day.day ? 'step' : undefined}
              className={`flex min-h-12 w-full items-start gap-3 px-2 py-3 text-left text-sm hover:bg-panel focus-visible:outline focus-visible:outline-accent ${item.day === day.day ? 'bg-accent-soft text-accent' : 'text-ink'}`}>
              <span className="w-12 shrink-0 font-mono tabular-nums">{`第${item.day}日`}</span>
              <span className="min-w-0 flex-1">{item.title}</span>
              {progress.completedDays.includes(item.day) && <span className="shrink-0 text-correct">完了</span>}
            </button>
          </li>)}
        </ol>
      </details>
    </section>
  );
}
