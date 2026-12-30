import { drillHistory } from '../data/drillHistory';
import { weeklyProgress } from '../data/weekly';
import { currentLanguageUrl } from '../i18n';
import type { PracticeAttempt } from '../types/practice';

export function WeeklyProgress({ attempts }: { attempts: PracticeAttempt[] }) {
  if (currentLanguageUrl() !== '/fretboard/') return null;
  const { best, recovered, activeDays, seconds, days } = weeklyProgress(attempts, drillHistory());
  const longest = Math.max(...days.map(day => day.seconds), 1);
  return <section aria-labelledby="week-heading" className="space-y-4 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 id="week-heading" className="font-semibold text-ink">直近7日間の練習</h3>
      <span className="font-mono text-accent">{`${activeDays}日・${Math.floor(seconds / 60)}分${seconds % 60}秒`}</span>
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
    <dl className="grid gap-4 sm:grid-cols-2">
      <div>
        <dt className="text-sm text-dim">完走した最高テンポ</dt>
        <dd className="font-mono text-xl text-ink">{best ? best.bpm + ' BPM' : '—'}</dd>
        {best && <dd className="break-words text-sm text-ink">{best.label}</dd>}
      </div>
      <div>
        <dt className="text-sm text-dim">誤答後に3連続正解した位置</dt>
        <dd className="font-mono text-xl text-ink">{recovered}<span className="ml-1 text-xs text-dim">か所</span></dd>
      </div>
    </dl>
    <details className="text-sm text-dim">
      <summary className="min-h-11 cursor-pointer py-3">記録の見方</summary>
      <p>棒は各日のクイズ回答時間と実践練習時間の合計です。音名問題で間違えた位置は、3回続けて正解した日から数え、再び間違えたら外します。</p>
      <p className="mt-2">テンポは最後まで再生した練習の設定値です。演奏の正確さは採点しません。端末に残っている記録を集計します。</p>
    </details>
  </section>;
}
