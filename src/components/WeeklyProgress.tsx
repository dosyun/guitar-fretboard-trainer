import { useContext } from 'react';
import { CourseOrigin } from './courseOrigin';
import { drillHistory } from '../data/drillHistory';
import { growthReport } from '../data/weekly';
import { drillReview } from '../data/drillReview';
import { getNoteAt } from '../data/fretboard';
import type { Accidental } from '../types';
import { currentLanguageUrl } from '../i18n';
import type { PracticeAttempt } from '../types/practice';

type Week = ReturnType<typeof growthReport>['current'];
const accuracy = (week: Week) => week.answerCount ? Math.round(100 * week.correctCount / week.answerCount) : null;
const duration = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const range = (week: Week) => [week.days[0], week.days[6]].map(day => {
  const date = new Date(day.start);
  return (date.getMonth() + 1) + '/' + date.getDate();
}).join('–');

export function WeeklyProgress({ attempts, accidental, onDrill }: {
  attempts: PracticeAttempt[]; accidental: Accidental; onDrill: (note: string) => void;
}) {
  const origin = useContext(CourseOrigin);
  const source = origin ? '&from=plan-' + origin : '';
  if (currentLanguageUrl() !== '/fretboard/') return null;
  const { current, previous, previousBestForCurrent } = growthReport(attempts, drillHistory());
  const { best, recoveredCells, activeDays, seconds, days } = current;
  const rows = [
    { label: '練習時間', value: (w: Week) => w.activeDays ? w.seconds : null, format: duration },
    { label: '練習日数', value: (w: Week) => w.activeDays || null, format: (n: number) => n + '日' },
    { label: '回答数', value: (w: Week) => w.answerCount || null, format: (n: number) => n + '問' },
    { label: '正答率', value: accuracy, format: (n: number) => n + '%', delta: (n: number) => n + 'pt' },
    { label: '苦手克服', value: (w: Week) => w.answerCount ? w.recovered : null, format: (n: number) => n + 'か所' },
  ];
  const deltaBpm = best?.bpm && previousBestForCurrent ? best.bpm - previousBestForCurrent : null;
  const longest = Math.max(...days.map(day => day.seconds), 1);
  return <section aria-labelledby="week-heading" className="space-y-4 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 id="week-heading" className="font-semibold text-ink">成長レポート</h3>
      <span className="font-mono text-accent">直近7日 · {`${activeDays}日・${Math.floor(seconds / 60)}分${seconds % 60}秒`}</span>
    </div>
    <ol className="grid grid-cols-7 gap-1 rounded-lg bg-glass px-2 py-3 font-mono text-xs tabular-nums sm:gap-3">
      {days.map(({ date, count, seconds: time }, i) => <li key={date} className="flex min-w-0 flex-col items-center gap-2">
        <span className="text-ink">{count ? Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0') : '—'}</span>
        <div className="flex h-16 w-3 items-end rounded-sm bg-panel" aria-hidden="true">
          {count > 0 && <div className="w-full rounded-sm bg-accent" style={{ height: Math.max(5, time * 100 / longest) + '%' }} />}
        </div>
        <span className="text-dim">{i === 6 ? '今日' : date + '日'}</span>
      </li>)}
    </ol>
    <table className="w-full text-right text-xs tabular-nums sm:text-sm">
      <caption className="pb-2 text-left text-sm text-dim">直近7日間とその前の7日間</caption>
      <thead className="text-dim">
        <tr>
          <th scope="col" className="pb-2 text-left font-normal">項目</th>
          <th scope="col" className="pb-2 font-mono font-normal">{range(previous)}</th>
          <th scope="col" className="pb-2 font-mono font-normal text-ink">{range(current)}</th>
          <th scope="col" className="pb-2 font-normal">先週比</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, value, format, delta }) => {
          const a = value(previous), b = value(current);
          const diff = a === null || b === null ? null : b - a;
          return <tr key={label} className="border-t border-hair">
            <th scope="row" className="py-2.5 text-left font-normal">{label}</th>
            <td className="text-dim">{a === null ? '—' : format(a)}</td>
            <td className="font-medium text-ink">{b === null ? '—' : format(b)}</td>
            <td className="text-ink">{diff === null ? '—' : (diff > 0 ? '+' : diff < 0 ? '−' : '') + (delta ?? format)(Math.abs(diff))}</td>
          </tr>;
        })}
      </tbody>
    </table>
    {!previous.activeDays && <p className="text-sm text-dim">前の7日間に記録がないため、先週比はまだ表示できません。</p>}
    <dl className="grid gap-4 border-t border-hair pt-3 sm:grid-cols-2">
      <div>
        <dt className="text-sm text-dim">完走した最高テンポ</dt>
        <dd className="font-mono text-xl text-ink">{best ? best.bpm + ' BPM' : '—'}</dd>
        {best && <dd className="text-sm">
          <a href={drillReview(best.mode, best.label)} className="flex min-h-12 items-center gap-2 break-words text-ink hover:underline">{best.label} ›</a>
          <p className="text-dim">{deltaBpm === null ? '前の7日間に同じ課題の完走記録はありません。' :
            `同じ課題の前週最高 ${previousBestForCurrent} BPM（${deltaBpm > 0 ? '+' : ''}${deltaBpm} BPM）`}</p>
        </dd>}
      </div>
      <div>
        <dt className="text-sm text-dim">誤答後に3連続正解した位置</dt>
        <dd className="font-mono text-xl text-ink">{current.recovered}<span className="ml-1 text-xs text-dim">か所</span></dd>
        {recoveredCells.length > 0 && <dd className="mt-2">
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-sm text-ink">克服した音をもう一度練習</summary>
            {recoveredCells.map(({ string, fret }) => {
              const note = getNoteAt(string, fret, accidental);
              return <button key={string + '/' + fret} onClick={() => onDrill(note)}
                className="flex min-h-12 w-full items-center justify-between border-t border-hair font-mono text-sm">
                <span>{`${6 - string}弦 ${fret}F · ${note}`}</span><span>10問 ›</span>
              </button>;
            })}
          </details>
        </dd>}
      </div>
    </dl>
    <details className="text-sm text-dim">
      <summary className="min-h-11 cursor-pointer py-3">記録の見方</summary>
      <p>棒は各日のクイズ回答時間と実践練習時間の合計です。音名問題で間違えた位置は、3回続けて正解した日から数え、再び間違えたら外します。</p>
      <p className="mt-2">練習時間は分と秒で表示します。正答率はクイズの回答を集計し、差はポイントで示します。最高テンポは完走時の設定値です。マイクのリズム判定は合格した回だけを数えます。</p>
    </details>
    <div className="flex flex-wrap justify-between gap-x-4 border-t border-hair text-sm text-ink">
      <a className="inline-flex min-h-12 items-center hover:underline" href="/fretboard/?drill=courses">目的別コース一覧 ›</a>
      <a className="inline-flex min-h-12 items-center hover:underline" href={'/fretboard/?drill=mic&preset=record' + source}>録音を聴き比べる ›</a>
    </div>
  </section>;
}
