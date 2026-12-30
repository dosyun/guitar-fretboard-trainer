import { drillHistory } from '../data/drillHistory';
import { TECHNIQUES } from '../data/techniques';
import { DRILL_NAMES } from '../data/practicalDrills';
import { currentLanguageUrl } from '../i18n';

function historyLink(mode: string, label: string) {
  if (mode === 'mic') return '/fretboard/?drill=mic&preset=play';
  const technique = mode === 'techniques' && TECHNIQUES.find(item => item.title === label);
  return '/fretboard/?drill=' + mode + (technique ? '&preset=' + technique.id : '');
}

export function DrillLog() {
  const records = drillHistory();
  if (!records.length || currentLanguageUrl() !== '/fretboard/') return null;
  const seconds = records.reduce((sum, item) => sum + item.seconds, 0);
  return (
    <section aria-label="実践練習の履歴" className="rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold text-ink">実践練習の履歴</h3>
        <p className="font-mono text-sm tabular-nums text-accent">{`${records.length}回・${Math.floor(seconds / 60)}分${seconds % 60}秒`}</p>
      </div>
      <p className="my-2 text-xs leading-relaxed text-dim">直近500回までの記録です。演奏は自分で振り返り、クイズは正解数を表示します。</p>
      <ul className="divide-y divide-hair">
        {records.slice(0, 10).map(({ mode, at, label, seconds, count, correct, bpm, completed }, idx) => (
          <li key={at + '-' + idx}>
            <a className="flex min-h-12 items-center justify-between gap-2 py-3 hover:underline" href={historyLink(mode, label)}>
              <span className="min-w-0 text-sm text-ink">
                <span className="block text-xs text-dim">{new Date(at).toLocaleDateString('ja-JP')} · {DRILL_NAMES[mode]}</span>
                {label}
              </span>
              <span className="shrink-0 text-right font-mono text-sm tabular-nums">
                {bpm && <span className="block text-accent">{bpm} BPM</span>}
                {completed !== undefined && <span className="block text-xs text-dim">{completed ? '完走' : '途中まで'}</span>}
                {correct !== undefined && <span className="block text-accent">{correct} / {count}</span>}
                <span className="text-xs text-dim">{`${Math.floor(seconds / 60)}分${seconds % 60}秒`}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
