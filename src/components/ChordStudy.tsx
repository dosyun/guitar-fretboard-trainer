import { useState } from 'react';
import { isSoundEnabled, playChord, playMidi } from '../data/audio';
import { CHORD_STUDIES } from '../data/chordStudy';
import type { ChordStudyData } from '../data/chordStudy';
import { VoicingDiagram } from './VoicingDiagram';

export function ChordStudy({ chord, onSelect, onClose }: {
  chord: ChordStudyData;
  onSelect: (slug: string) => void;
  onClose: () => void;
}) {
  const soundEnabled = isSoundEnabled();
  const [selected, setSelection] = useState<number | 'all' | null>(null);
  const selectedString = chord.strings.find((string) => string.number === selected);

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
      <nav aria-label="確認するコード" className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {CHORD_STUDIES.map((item) => (
          <button key={item.slug} type="button" onClick={() => { setSelection(null); onSelect(item.slug); }} aria-pressed={item.slug === chord.slug}
            className={`min-h-12 rounded-lg border px-2 font-mono text-base ${item.slug === chord.slug ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-ink hover:border-dim'}`}>
            {item.name}
          </button>
        ))}
      </nav>
      <div className="mt-3 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(14rem,35%)_minmax(0,1fr)] sm:gap-x-6">
        <div className="rounded-lg bg-glass sm:row-span-2" role="img" aria-label={`${chord.name}の指板図。左から6弦、右が1弦です。`}>
          <VoicingDiagram voicing={{ label: chord.name, frets: chord.frets }} rootNote={chord.root} absolute noteLabels={chord.strings.map((string) => string.note)} activeString={selectedString?.number} />
        </div>
        <div className="min-w-0 space-y-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:space-y-0">
          <div>
            <p className="text-xs text-dim">構成音</p>
            <p className="break-words font-mono text-lg text-ink sm:text-3xl">{chord.tones.join(' / ')}</p>
          </div>
          <button type="button" onClick={playAll} disabled={!soundEnabled} className="min-h-12 w-full rounded-lg bg-accent px-3 text-sm font-semibold text-bg disabled:bg-panel disabled:text-dim sm:w-auto sm:px-8">全体を弾く</button>
          {!soundEnabled && <p className="text-xs text-dim">音は無効です。音名のみ確認できます。</p>}
        </div>
        <div className="col-span-full mt-3 sm:col-span-1 sm:mt-0">
          <p className="mb-2 text-sm text-dim">各弦を押すと、その音を確認できます。×は鳴らさない弦です。</p>
          <div className="grid grid-cols-3 gap-2">
            {chord.strings.map((string) => (
              <button key={string.number} type="button" disabled={string.midi === null}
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
            {selectedString ? `${selectedString.number}弦：${selectedString.note}（${selectedString.degree}）` : selected === 'all' ? `${chord.name}：${chord.tones.join(' / ')}` : '6弦から順に、図と音名を照らし合わせてください。'}
          </p>
        </div>
      </div>
      <a href={`/fretboard/chords/${chord.slug}/`} className="inline-flex min-h-12 items-center text-sm text-accent underline underline-offset-4">{`${chord.name}の押さえ方を読む`}</a>
    </section>
  );
}
