import { useEffect, useState } from 'react';
import { calendarDuration, calendarMonthCells, getPracticeCalendar, localDateKey } from '../data/practiceCalendar';

export function PracticeCalendar() {
  const now = new Date();
  const today = localDateKey(now);
  const [month, setMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((version) => version + 1);
    window.addEventListener('storage', update);
    window.addEventListener('focus', update);
    const timer = window.setInterval(update, 60_000);
    return () => {
      window.removeEventListener('storage', update);
      window.removeEventListener('focus', update);
      window.clearInterval(timer);
    };
  }, []);
  const history = getPracticeCalendar(now.getTime());
  const cells = calendarMonthCells(month.getFullYear(), month.getMonth());
  const monthKey = localDateKey(month).slice(0, 7);
  const days = history.days.filter((day) => day.date.startsWith(monthKey));
  const details = history.days.find((day) => day.date === selected);
  const totalMs = days.reduce((sum, day) => sum + day.milliseconds, 0);
  const move = (direction: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + direction, 1);
    setMonth(next);
    setSelected(next.getFullYear() === now.getFullYear() && next.getMonth() === now.getMonth() ? today : localDateKey(next));
  };
  const currentMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const button = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40';

  return <section aria-labelledby="practice-calendar-heading" className="min-w-0 space-y-4 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="practice-calendar-heading" className="text-sm font-semibold text-ink">練習カレンダー</h2>
      <button type="button" className={button} onClick={() => { setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); setSelected(today); }}>今日</button>
    </div>
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label="前の月" className={button} disabled={month.getFullYear() <= 1970 && month.getMonth() === 0} onClick={() => move(-1)}>‹</button>
      <h3 aria-live="polite" className="font-mono text-base tabular-nums text-ink">{month.getFullYear()}年{month.getMonth() + 1}月</h3>
      <button type="button" aria-label="次の月" className={button} disabled={currentMonth} onClick={() => move(1)}>›</button>
    </div>
    <dl className="grid grid-cols-2 gap-3 rounded-lg bg-glass p-3">
      <div><dt className="text-xs text-dim">今月の練習日数</dt><dd className="font-mono text-3xl tabular-nums text-accent">{days.length}<span className="ml-1 text-xs text-dim">日</span></dd></div>
      <div><dt className="text-xs text-dim">今月の記録時間</dt><dd className="break-words font-mono text-base tabular-nums text-ink">{calendarDuration(totalMs)}</dd></div>
    </dl>
    <div className="grid grid-cols-7 gap-1 text-center">
      {['月', '火', '水', '木', '金', '土', '日'].map((weekday) => <span key={weekday} className="py-1 text-xs text-dim">{weekday}</span>)}
      {cells.map((date, index) => {
        if (!date) return <span key={`blank-${index}`} aria-hidden="true" />;
        const practiced = days.some((day) => day.date === date);
        const future = date > today;
        const chosen = date === selected;
        return <button key={date} type="button" disabled={future} aria-pressed={chosen}
          aria-current={date === today ? 'date' : undefined}
          aria-label={`${date} ${practiced ? '練習あり' : future ? '未来の日付' : '記録なし'}`}
          onClick={() => setSelected(date)}
          className={`min-h-14 min-w-0 rounded-lg border py-1 font-mono text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40 ${chosen ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-ink'} ${date === today ? 'underline underline-offset-4' : ''}`}>
          <span className="block">{Number(date.slice(-2))}</span>
          <span aria-hidden="true" className="block h-4 text-xs">{practiced ? '✓' : '·'}</span>
        </button>;
      })}
    </div>
    <p className="text-xs text-dim">✓ 練習した日 · 下線は今日</p>
    <div className="space-y-3 border-t border-hair pt-4" aria-live="polite">
      <h3 className="text-sm font-semibold text-ink">{selected}の記録</h3>
      {details ? <>
        <p className="text-sm text-ink">記録時間 <span className="font-mono tabular-nums">{calendarDuration(details.milliseconds)}</span> · 回答 <span className="font-mono tabular-nums">{details.answers}</span>問</p>
        {details.activities.length > 0 ? <ul className="divide-y divide-hair">
          {details.activities.map((activity) => <li key={activity.label} className="space-y-1 py-3">
            <p className="break-words text-sm text-ink">{activity.label}</p>
            <p className="text-xs text-dim"><span className="font-mono tabular-nums">{calendarDuration(activity.milliseconds)}</span>{activity.answers > 0 ? ` · ${activity.answers}問回答` : activity.beats ? ` · ${activity.runs}回の練習 / ${activity.repetitions}拍` : activity.steps ? ` · ${activity.runs}回の練習 / ${activity.repetitions}区画` : ` · ${activity.runs}回の練習 / ${activity.repetitions}回反復`}</p>
          </li>)}
        </ul> : <p className="text-sm text-dim">練習した日付のみの記録です。時間・回数は記録されていません。</p>}
      </> : <p className="text-sm text-dim">この日の練習記録はありません。</p>}
    </div>
    <p className="text-xs leading-relaxed text-dim">時間は回答の反応時間と実践ドリルの記録時間の合計です。アプリを開いていた総時間ではありません。ドリルは終了した日付に集計します。端末に残っている履歴だけを表示します。</p>
    {history.incomplete && <p role="status" className="text-sm text-dim">一部の履歴を読み込めませんでした。読み込めた記録だけを表示しています。</p>}
  </section>;
}
