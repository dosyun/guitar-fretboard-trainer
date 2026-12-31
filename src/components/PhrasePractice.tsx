import { useEffect, useMemo, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, type ScheduledAudio } from '../data/audio';
import { BOARD } from '../data/boardPalette';
import { recordDrill } from '../data/drillHistory';
import { PHRASE_EXERCISES, PHRASE_KEYS, phraseNoteName, transposePhrase, type PhraseExercise } from '../data/phrasePractice';
import { PhraseEchoTransport } from '../data/phraseEcho';
import { parsePhrasePreset, phrasePreset, type PhraseMode } from '../data/phrasePreset';
import { phraseBeat } from '../data/phraseBeat';
import { LessonRecording } from './LessonRecording';
import { useDrillSetting } from '../hooks/useDrillSetting';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';
const selectStyle = 'min-h-12 w-full min-w-0 rounded-lg border border-hair bg-panel px-2 text-sm text-ink';
const modes = [
  ['play', '見本と弾く'], ['backing', '伴奏のみ'], ['echo', 'コール＆レスポンス'],
] as const;
interface Props {
  initialPreset?: string;
  onSelect?: (id: string) => void;
  onClose: () => void;
  leftHanded?: boolean;
}

export function PhrasePractice({ initialPreset, onSelect, onClose, leftHanded = false }: Props) {
  const preset = parsePhrasePreset(initialPreset);
  const [storedBpm, setBpm] = useDrillSetting('phrase-bpm', 72, 160);
  const bpm = Math.max(40, storedBpm);
  const [index, setIndex] = useDrillSetting('phrase-exercise', 0, PHRASE_EXERCISES.length - 1, preset?.index);
  const [root, setRoot] = useDrillSetting('phrase-key', 9, 11, preset?.root);
  const [echo, setEcho] = useDrillSetting('phrase-echo', 0, 1, preset && Number(preset.mode === 'echo'));
  const [backing, setBacking] = useDrillSetting('phrase-backing', 0, 1, preset && Number(preset.mode === 'backing'));
  const mode = echo ? 'echo' : backing ? 'backing' : 'play';
  const exercise = PHRASE_EXERCISES[index];
  function choose(next: number, key: number, type: PhraseMode) {
    setIndex(next);
    setRoot(key);
    setEcho(Number(type === 'echo'));
    setBacking(Number(type === 'backing'));
    onSelect?.(phrasePreset(next, key, type));
  }
  return <section className="mx-auto w-full max-w-3xl space-y-3" aria-label="伴奏でフレーズ練習">
    <header className="flex items-center justify-between gap-2">
      <h1 className="text-lg font-semibold text-ink">ペンタとTAB譜</h1>
      <button type="button" onClick={onClose} className={secondary}>ホームに戻る</button>
    </header>
    <div className="space-y-2 rounded-2xl border border-hair border-t-case-edge bg-surface p-2 sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
        <label className="min-w-0 text-xs text-dim">{`課題 ${index + 1} / ${PHRASE_EXERCISES.length}`}
          <select aria-label="課題" value={index} className={selectStyle} onChange={e => choose(Number(e.target.value), root, mode)}>
            {(['minor', 'major'] as const).map(kind => <optgroup key={kind} label={kind === 'major' ? 'メジャーペンタ' : 'マイナーペンタ'}>
              {PHRASE_EXERCISES.map((item, i) => item.tonality === kind &&
                <option key={item.id} value={i}>{String(i + 1).padStart(2, '0')} · {item.title}</option>)}
            </optgroup>)}
          </select>
        </label>
        <label className="text-xs text-dim">キー
          <select aria-label="キー" value={root} onChange={e => choose(index, Number(e.target.value), mode)} className={selectStyle + ' font-mono'}>
            {PHRASE_KEYS.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
      </div>
      <div role="group" aria-label="練習方法" className="grid grid-cols-[1fr_1fr_1.6fr] gap-1">
        {modes.map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value}
          className="min-h-12 rounded-lg border border-hair bg-panel px-1 text-xs text-ink aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent sm:text-sm"
          onClick={() => choose(index, root, value)}>{label}</button>)}
      </div>
      <PhrasePlayer key={phrasePreset(index, root, mode)} {...{ exercise, root, mode, leftHanded, bpm, setBpm }} />
    </div>
    <LessonRecording id={'phrases:' + exercise.id + ':' + root}
      title={exercise.title + ' · ' + PHRASE_KEYS[root] + (exercise.tonality === 'minor' ? 'm' : '')} bpm={bpm} />
    <div className="space-y-2 text-sm leading-relaxed text-ink">
      <h2 className="font-semibold">{exercise.title}</h2>
      <p>{exercise.tip}</p>
      <p className="text-dim">{exercise.tonality === 'major'
        ? 'メジャーペンタは長3度と6度が目印です。明るい響きを聴きながら、4拍目でコードの音に着地します。'
        : 'マイナーペンタは短3度と短7度が目印です。4拍目の着地音を伴奏に重ねてみましょう。'}</p>
      <p className="text-xs text-dim">TABは上が1弦、下が6弦です。「休」は1拍休みます。画面を離れると一時停止し、手動で再開します。</p>
    </div>
  </section>;
}

function PhrasePlayer({ exercise, root, mode, leftHanded, bpm, setBpm }: {
  bpm: number; setBpm: (bpm: number) => void;
  exercise: PhraseExercise; root: number; mode: PhraseMode; leftHanded: boolean;
}) {
  const score = useMemo(() => transposePhrase(exercise, root), [exercise, root]);
  const isEcho = mode === 'echo';
  const [repeat, setRepeat] = useDrillSetting('phrase-repeat', 1, 1);
  const [hide, setHide] = useDrillSetting('phrase-hide', 0, 1);
  const hidden = isEcho && !!hide;
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(isSoundEnabled);
  const [saved, setSaved] = useState(false);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState(false);
  const tempo = useRef(bpm);
  const loop = useRef(!!repeat);
  const transport = useRef<PhraseEchoTransport | null>(null);
  const live = useRef<HTMLDivElement>(null);
  const audio = useRef<ScheduledAudio[]>([]);
  const bar = Math.floor(step / 4);
  const current = score.notes[step];
  const chord = score.chords[bar];
  const landing = score.notes[bar * 4 + 3];
  const positions = score.notes.filter(note => !note.rest).map(note => note.fret);
  const firstFret = Math.min(...positions);
  const frets = Array.from({ length: Math.max(...positions) - firstFret + 1 }, (_, i) => firstFret + i);
  if (leftHanded) frets.reverse();
  const keyName = PHRASE_KEYS[root] + (exercise.tonality === 'minor' ? 'm' : '');
  const modeName = modes.find(([id]) => id === mode)![1];
  const label = [exercise.title, keyName, modeName].join(' · ');

  useEffect(() => {
    const handles = audio.current;
    function silence() { cancelScheduled(handles); handles.length = 0; }
    const engine = new PhraseEchoTransport({
      step(index, phase) {
        setStep(index);
        setAnswer(phase === 'response');
        silence();
        const time = getAudioTime();
        if (time === null) return;
        const beat = phraseBeat(score, index, mode, phase);
        const duration = 60 / tempo.current;
        handles.push(scheduleChord([...beat.chord], time, duration * .86, .32));
        if (beat.lead !== undefined) handles.push(scheduleChord([beat.lead], time, duration * .95, .92));
      },
      record(count, seconds, completed) {
        recordDrill({ mode: 'phrases', label, count, seconds, bpm: tempo.current, completed });
        setSaved(true);
      },
      stopped() { silence(); setPlaying(false); setStep(0); setAnswer(false); },
    }, tempo.current, isEcho);
    engine.repeat = loop.current;
    transport.current = engine;
    function pause() { engine.pause(); silence(); setPlaying(false); }
    function visibility() { if (document.hidden) pause(); }
    function soundChanged() { silence(); setSound(isSoundEnabled()); }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    window.addEventListener('gft-sound-change', soundChanged);
    return () => {
      engine.reset(); silence();
      transport.current = null;
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('gft-sound-change', soundChanged);
    };
  }, [score, isEcho, mode, label]);

  function toggle() {
    const engine = transport.current;
    if (!engine) return;
    if (engine.running) {
      engine.pause(); cancelScheduled(audio.current); setPlaying(false);
    } else {
      live.current?.scrollIntoView({ block: 'center' });
      engine.start(); setPlaying(true); setSaved(false);
    }
  }
  function restart() {
    transport.current?.reset(); cancelScheduled(audio.current);
    setStep(0); setAnswer(false); setPlaying(false);
  }
  return <>
    {isEcho && <p className="px-1 text-xs leading-relaxed text-dim">見本を4拍聴き、次の4拍で同じフレーズを弾き返します。自分の番は伴奏だけが鳴ります。</p>}
    <div ref={live} className="phrase-deck grid min-w-0 scroll-mb-16 gap-2">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-ink"><span className="font-mono">{PHRASE_KEYS[root]}</span> {exercise.tonality === 'major' ? 'メジャーペンタ' : 'マイナーペンタ'}</span>
        <span aria-live="polite" className={answer ? 'font-bold text-correct' : 'font-semibold text-accent'}>
          {isEcho ? (answer ? '自分の番' : '見本を聴く') : modeName}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1" aria-label="伴奏コード">
        {score.chords.map((item, i) => <span key={i} aria-current={bar === i ? 'step' : undefined}
          className={`rounded border py-1 text-center font-mono text-sm ${bar === i ? 'border-accent bg-accent-soft text-accent' : 'border-hair text-dim'}`}>{item.name}</span>)}
      </div>
      <div className="phrase-board min-w-0 rounded-lg bg-glass p-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-dim">{`小節 ${bar + 1} / 4 · 拍 ${step % 4 + 1} / 4`}</span>
          <span className="font-mono text-sm text-ink">{hidden ? chord.name : `→ ${chord.landing}`}</span>
        </div>
        {hidden ? <div className="grid h-28 place-items-center text-center text-dim">
          <span className="font-mono text-4xl text-accent">{step % 4 + 1}</span>耳だけで挑戦
        </div> : <>
          <p className="font-mono text-2xl text-accent sm:text-3xl">{current.rest ? '休符' : `${phraseNoteName(current)} · ${6 - current.string}弦${current.fret}F`}</p>
          <p className="text-xs text-dim">{`着地: ${chord.name} → ${chord.landing}（${6 - landing.string}弦${landing.fret}F）`}</p>
          <svg viewBox="0 0 320 112" className="mt-1 max-h-28 w-full" role="img" aria-label="現在音の指板位置">
          <rect x="24" y="8" width="286" height="92" rx="2" fill={BOARD.board} />
          {frets.map((fret, i) => <g key={fret}><line x1={24 + (i + 1) * 286 / frets.length} y1="8" x2={24 + (i + 1) * 286 / frets.length} y2="100" stroke={BOARD.fretwire} /><text x={24 + (i + .5) * 286 / frets.length} y="111" textAnchor="middle" fill="var(--dim)" fontSize="10">{fret}</text></g>)}
          {[5,4,3,2,1,0].map((string, i) => <g key={string}><text x="8" y={19 + i * 16} textAnchor="middle" fill="var(--dim)" fontSize="10">{6 - string}</text><line x1="24" y1={16 + i * 16} x2="310" y2={16 + i * 16} stroke={BOARD.string} strokeWidth={.6 + i * .2} /></g>)}
          {!current.rest && <circle cx={24 + (frets.indexOf(current.fret) + .5) * 286 / frets.length} cy={16 + (5 - current.string) * 16} r="7" fill="var(--accent)" />}
        </svg>
        </>}
      </div>
      {hidden ? <div className="phrase-tab grid grid-cols-4 gap-1" aria-label="拍の位置">
        {[1, 2, 3, 4].map(n => <span key={n} className={`rounded py-2 text-center font-mono ${step % 4 === n - 1 ? 'bg-accent-soft text-accent' : 'bg-glass text-dim'}`}>{n}</span>)}
      </div> : <div aria-label="6弦のTAB譜" className="phrase-tab grid grid-cols-[2rem_repeat(4,minmax(0,1fr))] rounded-lg bg-glass p-1 font-mono text-sm tabular-nums">
        <span className="text-xs text-dim">TAB</span>
        {score.notes.slice(bar * 4, bar * 4 + 4).map((note, beat) => <span key={beat} className="text-center text-xs text-dim">{note.rest ? '休' : beat + 1}</span>)}
        {[5,4,3,2,1,0].map(string => <div key={string} className="contents">
          <span className="text-dim">{['E','A','D','G','B','e'][string]}</span>
          {score.notes.slice(bar * 4, bar * 4 + 4).map((note, beat) => <span key={beat} aria-current={step % 4 === beat ? 'step' : undefined}
            className={`border-t border-hair text-center ${step % 4 === beat ? 'bg-accent-soft text-accent' : 'text-ink'}`}>{!note.rest && note.string === string ? note.fret : '—'}</span>)}
        </div>)}
      </div>}
      <div className="phrase-actions grid grid-cols-2 gap-2">
        <button type="button" className={primary} onClick={toggle}>{playing ? '一時停止' : '試聴・再開'}</button>
        <button type="button" className={secondary} onClick={restart}>先頭に戻す</button>
      </div>
      <label className="flex min-h-12 items-center gap-3 text-sm text-ink">
        <span className="shrink-0 font-mono">{`${bpm} BPM`}</span>
        <input className="min-h-12 min-w-0 flex-1 accent-[var(--accent)]" type="range" min="40" max="160" step="1" value={bpm} aria-label="テンポ"
          onChange={e => { const value = Number(e.target.value); transport.current?.setTempo(value); tempo.current = value; setBpm(value); }} />
      </label>
    </div>
    <div className="flex flex-wrap gap-x-4 text-sm text-ink">
      <label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={!!repeat} onChange={e => {
        loop.current = e.target.checked; setRepeat(Number(e.target.checked));
        if (transport.current) transport.current.repeat = e.target.checked;
      }} />反復する</label>
      {isEcho && <label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={!!hide} onChange={e => setHide(Number(e.target.checked))} />TABと指板を隠す</label>}
    </div>
    {!sound && <p role="status" className="text-sm text-dim">音はOFFです。設定でONにすると試聴できます。TABと拍の表示は進みます。</p>}
    {saved && <p role="status" className="text-sm text-correct">練習時間と拍数を履歴に保存しました。演奏の採点は行いません。</p>}
  </>;
}
