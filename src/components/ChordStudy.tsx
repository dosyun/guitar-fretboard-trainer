import { useRef, useState } from 'react';
import { isSoundEnabled, playChord, playMidi } from '../data/audio';
import { CHORD_STUDIES, compareChordStrings, findChordStudy } from '../data/chordStudy';
import type { ChordStudyData } from '../data/chordStudy';
import { VoicingDiagram } from './VoicingDiagram';
import { useLeftHanded } from '../hooks/useLeftHanded';

export function ChordStudy({ chord, onSelect, onClose }: {
  chord: ChordStudyData;
  onSelect: (slug: string) => void;
  onClose: () => void;
}) {
  const picker = useRef<HTMLDetailsElement>(null);
  const leftHanded = useLeftHanded();
  const seventh = chord.strings.find((s) => s.degree === '♭7' || s.degree === 'M7');
  const playedTones = chord.tones.filter((note) => chord.strings.some((s) => s.note === note));
  const omitted = chord.tones.filter((note) => !playedTones.includes(note));
  const soundEnabled = isSoundEnabled();
  const [selected, setSelection] = useState<number | 'all' | null>(null);
  const [comparisonSlug, setComparisonSlug] = useState(chord.slug === 'c7' ? 'cmaj7' : 'c7');
  const comparison = findChordStudy(comparisonSlug)!;
  const changes = compareChordStrings(chord, comparison);
  const changedStrings = changes.filter((string) => string.changed).map((string) => string.number);
  const [playedComparison, setPlayedComparison] = useState<string | null>(null);
  const selectedString = chord.strings.find((string) => string.number === selected);

  function selectChord(slug: string) {
    setSelection(null);
    setPlayedComparison(null);
    if (slug === comparisonSlug) setComparisonSlug(chord.slug);
    onSelect(slug);
  }

  function playAll() {
    setSelection('all');
    playChord(chord.midis);
  }

  return (
    <section className="mx-auto w-full min-w-0 max-w-5xl rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6" aria-labelledby="chord-study-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="chord-study-heading" className="text-base font-semibold text-ink">{`${chord.name}の音を確かめる`}</h2>
        <button type="button" onClick={onClose} className="min-h-12 text-sm text-dim hover:text-ink">一覧に戻る</button>
      </div>
      <details ref={picker} className="rounded-lg border border-hair">
        <summary className="min-h-12 cursor-pointer px-3 py-3 text-sm text-dim hover:text-ink">
          ほかのコードを選ぶ
        </summary>
        <nav aria-label="確認するコード" className="space-y-3 border-t border-hair p-2">
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                {CHORD_STUDIES.map((item) => (
                  <button key={item.slug} type="button" onClick={() => {
                    selectChord(item.slug);
                    if (picker.current) {
                      picker.current.open = false;
                      picker.current.querySelector('summary')?.focus();
                    }
                  }} aria-pressed={item.slug === chord.slug}
                    className={`min-h-12 rounded-lg border font-mono text-sm ${item.slug === chord.slug ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-ink hover:border-dim'}`}>
                    {item.name}
                  </button>
                ))}
              </div>
        </nav>
      </details>
      <div className="mt-3 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(14rem,35%)_minmax(0,1fr)] sm:gap-x-6">
        <div className="rounded-lg bg-glass sm:row-span-2" role="img" aria-label={leftHanded ? `${chord.name}の指板図。左から1弦、右が6弦です。` : `${chord.name}の指板図。左から6弦、右が1弦です。`}>
          <VoicingDiagram voicing={{ label: chord.name, frets: chord.frets }} rootNote={chord.root} absolute noteLabels={chord.strings.map((string) => string.note)} activeString={selectedString?.number} />
        </div>
        <div className="min-w-0 space-y-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:space-y-0">
          <div>
            <p className="text-xs text-dim">構成音</p>
            <p className="text-balance font-mono text-base text-ink sm:text-xl">{chord.tones.join(' / ')}</p>
            {omitted.length > 0 && <p className="mt-1 text-xs text-dim">{`この形では${omitted.join('・')}を省きます。`}</p>}
          </div>
          <button type="button" onClick={playAll} disabled={!soundEnabled} className="min-h-12 w-full rounded-lg bg-accent px-3 text-sm font-semibold text-bg disabled:bg-panel disabled:text-dim sm:w-auto sm:px-8">全体を弾く</button>
          {seventh && (
            <button type="button" className="min-h-12 w-full rounded-lg border border-hair bg-panel text-sm text-ink hover:border-dim sm:w-auto sm:px-4"
              onClick={() => {
                setSelection(seventh.number);
                if (seventh.midi !== null) playMidi(seventh.midi);
              }} disabled={!soundEnabled}>
              {`7度の${seventh.note}を確認`}
            </button>
          )}
          {!soundEnabled && <p className="text-xs text-dim">音は無効です。音名のみ確認できます。</p>}
        </div>
        <div className="col-span-full mt-3 sm:col-span-1 sm:mt-0">
          <p className="mb-2 text-sm text-dim">各弦を押すと、その音を確認できます。×は鳴らさない弦です。</p>
          <div className="grid grid-cols-3 gap-2">
            {chord.strings.map((string) => (
              <button key={string.number} type="button" disabled={string.midi === null || !soundEnabled}
                aria-pressed={string.midi === null ? undefined : selected === string.number}
                onClick={() => {
                  if (string.midi === null) return;
                  setSelection(string.number);
                  playMidi(string.midi);
                }}
                className={`min-h-12 min-w-0 rounded-lg border px-2 py-2 text-center disabled:opacity-60 ${selected === string.number ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-ink'}`}>
                <span className="block text-xs text-dim">{`${string.number}弦`}</span>
                <span className="block font-mono text-xl">{string.note ?? '×'} <span className="ml-2 text-xs">{string.degree}</span></span>
                <span className="block text-xs text-dim">{string.fret === 'x' ? '鳴らさない' : string.fret === 0 ? '開放' : `${string.fret}フレット`}</span>
              </button>
            ))}
          </div>
          <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-ink">
            {selectedString ? `${selectedString.number}弦：${selectedString.note}（${selectedString.degree}）` : selected === 'all' ? `${chord.name}：${playedTones.join(' / ')}` : '6弦から順に、図と音名を照らし合わせてください。'}
          </p>
        </div>
      </div>
      <section className="mt-6 border-t border-hair pt-6" aria-labelledby="chord-comparison-heading">
        <h3 id="chord-comparison-heading" className="text-sm font-semibold text-ink">2つのコードを比べる</h3>
        <p className="mt-2 text-sm text-dim">変わる弦を琥珀色で示します。音名が同じでも、オクターブやミュートが変わる弦を含みます。</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-6">
          {[chord, comparison].map((item, index) => (
            <div key={index} className="min-w-0 space-y-3">
              <label className="block text-xs text-dim">
                {index === 0 ? '比較元のコード' : '比較先のコード'}
                <select value={item.slug} onChange={(event) => {
                  setPlayedComparison(null);
                  setSelection(null);
                  if (index === 0) selectChord(event.target.value);
                  else setComparisonSlug(event.target.value);
                }} className="mt-1 min-h-12 w-full rounded-lg border border-hair bg-panel px-2 font-mono text-base text-ink">
                  {CHORD_STUDIES.map((option) => <option key={option.slug} value={option.slug} disabled={index === 1 && option.slug === chord.slug}>{option.name}</option>)}
                </select>
              </label>
              <div className="rounded-lg bg-glass">
                <VoicingDiagram voicing={{ label: item.name, frets: item.frets }} rootNote={item.root} absolute noteLabels={item.strings.map((string) => string.note)} changedStrings={changedStrings} />
              </div>
              <button type="button" disabled={!soundEnabled} onClick={() => {
                setPlayedComparison(item.name);
                playChord(item.midis);
              }} className="min-h-12 w-full rounded-lg border border-hair bg-panel px-2 text-sm text-ink disabled:text-dim">{`${item.name}を聴く`}</button>
            </div>
          ))}
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-dim"><tr><th className="py-2">弦</th><th className="py-2 font-mono">{chord.name}</th><th className="py-2 font-mono">{comparison.name}</th><th className="py-2">変化</th></tr></thead>
            <tbody>{changes.map(({ number, before, after, changed }) => (
              <tr key={number} className={`border-t border-hair ${changed ? 'bg-accent-soft text-accent' : 'text-dim'}`}>
                <th className="px-1 py-2 font-normal">{`${number}弦`}</th>
                {[before, after].map((string, index) => <td key={index} className="px-1 py-2"><span className="font-mono">{string.note ?? '×'}</span><span className="block text-xs">{string.fret === 'x' ? '鳴らさない' : string.fret === 0 ? '開放' : `${string.fret}フレット`}</span></td>)}
                <td className="px-1 py-2 text-xs">{!changed ? '共通' : before.midi === null ? '鳴らす' : after.midi === null ? 'ミュート' : after.midi > before.midi ? `${after.midi - before.midi}半音上がる` : `${before.midi - after.midi}半音下がる`}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {changedStrings.length === 0 && <p className="mt-2 text-sm text-dim">同じ押さえ方です。</p>}
        <a className="mt-3 flex min-h-12 items-center justify-center rounded-lg border border-hair bg-panel px-3 text-sm font-semibold text-ink" href={'/fretboard/?drill=backing&preset=play:' + chord.slug + ',' + comparison.slug}>
          {`${chord.name}と${comparison.name}を交互に弾く`} ↗
        </a>
        <p role="status" aria-live="polite" className="mt-2 min-h-6 text-sm text-ink">{playedComparison ? `${playedComparison}を再生しました。` : '左右の再生ボタンで、和音を交互に聴き比べられます。'}</p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm underline-offset-4">
        <a href={`/fretboard/chords/${chord.slug}/`} className="inline-flex min-h-12 items-center text-accent underline">{`${chord.name}の押さえ方を読む`}</a>
        <a href="/fretboard/?drill=changes" className="inline-flex min-h-12 items-center text-dim underline hover:text-ink">コードチェンジを練習する</a>
      </div>
    </section>
  );
}
