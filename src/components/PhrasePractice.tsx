import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { BOARD } from '../data/boardPalette';
import { recordDrill } from '../data/drillHistory';
import { PHRASE_CHORDS, PHRASE_EXERCISES, PhraseTransport, phraseMidi, phraseNoteName } from '../data/phrasePractice';
import { useDrillSetting } from '../hooks/useDrillSetting';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function PhrasePractice({ onClose, leftHanded = false }: { onClose: () => void; leftHanded?: boolean }) {
  const [exerciseIndex, setExerciseIndex] = useDrillSetting('phrase-exercise', 0, PHRASE_EXERCISES.length - 1);
  const [storedBpm, setStoredBpm] = useDrillSetting('phrase-bpm', 72, 160);
  const bpm = Math.max(40, storedBpm);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [repeatOption, setRepeat] = useDrillSetting('phrase-repeat', 1, 1);
  const repeat = !!repeatOption;
  const [backingOption, setBacking] = useDrillSetting('phrase-backing', 0, 1);
  const backing = !!backingOption;
  const [sound, setSound] = useState(isSoundEnabled);
  const [saved, setSaved] = useState(false);
  const selected = useRef(PHRASE_EXERCISES[exerciseIndex]);
  const tempo = useRef(bpm);
  const backingOnly = useRef(backing);
  const repeatRef = useRef(repeat);
  const transport = useRef<PhraseTransport | null>(null);
  const audioHandles = useRef<ScheduledAudio[]>([]);
  const exercise = PHRASE_EXERCISES[exerciseIndex];
  const bar = Math.floor(step / 4);
  const current = exercise.notes[step];
  const chord = PHRASE_CHORDS[bar];
  const landing = exercise.notes[bar * 4 + 3];
  const firstFret = Math.min(...exercise.notes.map((note) => note.fret));
  const lastFret = Math.max(...exercise.notes.map((note) => note.fret));
  const frets = Array.from({ length: lastFret - firstFret + 1 }, (_, i) => firstFret + i);
  if (leftHanded) frets.reverse();

  function stopAudio() { cancelScheduled(audioHandles.current); audioHandles.current.length = 0; }

  useEffect(() => {
    const handles = audioHandles.current;
    const engine = new PhraseTransport({
      step(index) {
        setStep(index);
        cancelScheduled(handles); handles.length = 0;
        const now = getAudioTime();
        if (now === null) return;
        handles.push(scheduleChord([...PHRASE_CHORDS[Math.floor(index / 4)].midi], now));
        if (!backingOnly.current) handles.push(scheduleChord([phraseMidi(selected.current.notes[index])], now));
      },
      record(count, seconds, completed) {
        recordDrill({ mode: 'phrases', label: selected.current.title, count, seconds, bpm: tempo.current, completed });
        setSaved(true);
      },
      stopped() { cancelScheduled(handles); handles.length = 0; setPlaying(false); },
    }, tempo.current);
    engine.repeat = repeatRef.current;
    transport.current = engine;
    const hide = () => {
      if (!document.hidden) return;
      engine.pause(); cancelScheduled(handles); handles.length = 0; setPlaying(false);
    };
    const soundChanged = () => { setSound(isSoundEnabled()); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', hidePage);
    window.addEventListener('gft-sound-change', soundChanged);
    function hidePage() { engine.pause(); cancelScheduled(handles); handles.length = 0; setPlaying(false); }
    return () => {
      engine.reset(); cancelScheduled(handles);
      transport.current = null;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', hidePage);
      window.removeEventListener('gft-sound-change', soundChanged);
    };
  }, []);

  function toggle() {
    const engine = transport.current;
    if (!engine) return;
    if (engine.running) { engine.pause(); stopAudio(); setPlaying(false); }
    else { engine.start(); setPlaying(true); setSaved(false); }
  }
  function selectExercise(index: number) {
    transport.current?.reset(); stopAudio(); setPlaying(false); setStep(0); setSaved(false);
    selected.current = PHRASE_EXERCISES[index]; setExerciseIndex(index);
  }
  function setTempo(value: number) {
    transport.current?.setTempo(value); tempo.current = value; setStoredBpm(value);
  }
  function restart() { transport.current?.reset(); stopAudio(); setStep(0); setPlaying(false); }
  function close() { transport.current?.reset(); stopAudio(); onClose(); }

  return <section className="mx-auto w-full max-w-3xl space-y-3" aria-label="伴奏でフレーズ練習">
    <div className="flex items-center justify-between gap-3"><h1 className="text-xl font-semibold text-ink">伴奏でフレーズ練習</h1><button type="button" onClick={close} className={secondary}>ホームに戻る</button></div>
    <div className="phrase-deck grid min-w-0 gap-2 rounded-2xl border border-hair border-t-case-edge bg-surface p-2 sm:p-4">
      <label className="flex min-w-0 items-center gap-2 text-sm text-ink"><span className="shrink-0">課題</span><select value={exerciseIndex} onChange={(event) => selectExercise(Number(event.target.value))} className="min-h-12 w-full min-w-0 rounded-lg border border-hair bg-panel px-3 text-ink">{PHRASE_EXERCISES.map((item, index) => <option key={item.id} value={index}>{item.title}</option>)}</select></label>
      <div className="grid grid-cols-4 gap-1" aria-label="伴奏コード">{PHRASE_CHORDS.map((item, index) => <span key={index} aria-current={bar === index ? 'step' : undefined} className={`rounded border px-2 py-1 text-center font-mono text-sm ${bar === index ? 'border-accent bg-accent-soft text-accent' : 'border-hair text-dim'}`}>{item.name}</span>)}</div>
      <div className="phrase-board rounded-lg bg-glass p-2">
        <div className="flex items-center justify-between gap-3"><span className="text-xs text-dim">{`小節 ${bar + 1} / 4 · 拍 ${step % 4 + 1} / 4`}</span><span className="font-mono text-sm text-ink">{`→ ${chord.landing}`}</span></div>
        <p className="font-mono text-3xl text-accent">{`${phraseNoteName(current)} · ${6 - current.string}弦${current.fret}F`}</p>
        <p className="text-xs text-dim">{`着地: ${chord.name} → ${chord.landing}（${6 - landing.string}弦${landing.fret}F）`}</p>
        <svg viewBox="0 0 320 112" className="mt-1 max-h-28 w-full" role="img" aria-label="現在音の指板位置">
          <rect x="24" y="8" width="286" height="92" rx="2" fill={BOARD.board} />
          {frets.map((fret, i) => <g key={fret}><line x1={24 + (i + 1) * 286 / frets.length} y1="8" x2={24 + (i + 1) * 286 / frets.length} y2="100" stroke={BOARD.fretwire} /><text x={24 + (i + .5) * 286 / frets.length} y="111" textAnchor="middle" fill="var(--dim)" fontSize="10">{fret}</text></g>)}
          {[5,4,3,2,1,0].map((string, i) => <g key={string}><text x="8" y={19 + i * 16} textAnchor="middle" fill="var(--dim)" fontSize="10">{6 - string}</text><line x1="24" y1={16 + i * 16} x2="310" y2={16 + i * 16} stroke={BOARD.string} strokeWidth={.6 + i * .2} /></g>)}
          <circle cx={24 + (frets.indexOf(current.fret) + .5) * 286 / frets.length} cy={16 + (5 - current.string) * 16} r="7" fill="var(--accent)" />
        </svg>
      </div>
      <div aria-label="6弦のTAB譜" className="phrase-tab grid grid-cols-[2rem_repeat(4,minmax(0,1fr))] rounded-lg bg-glass p-1 font-mono text-sm tabular-nums">
        <span className="text-xs text-dim">TAB</span>{[0,1,2,3].map((beat) => <span key={beat} className="text-center text-xs text-dim">{beat + 1}</span>)}
        {[5,4,3,2,1,0].map((string) => <div key={string} className="contents"><span className="text-dim">{['E','A','D','G','B','e'][string]}</span>{exercise.notes.slice(bar * 4, bar * 4 + 4).map((note, beat) => <span key={beat} aria-current={step % 4 === beat ? 'step' : undefined} className={`border-t border-hair text-center ${step % 4 === beat ? 'bg-accent-soft text-accent' : 'text-ink'}`}>{note.string === string ? note.fret : '—'}</span>)}</div>)}
      </div>
      <div className="phrase-actions grid grid-cols-2 gap-2"><button type="button" className={primary} onClick={toggle}>{playing ? '一時停止' : '試聴・再開'}</button><button type="button" className={secondary} onClick={restart}>先頭に戻す</button></div>
      <label className="flex min-h-12 items-center gap-3 text-sm text-ink"><span className="shrink-0 font-mono">{`${bpm} BPM`}</span><input className="min-h-12 min-w-0 flex-1 accent-[var(--accent)]" type="range" min="40" max="160" step="1" value={bpm} aria-label="テンポ" onChange={(event) => setTempo(Number(event.target.value))} /></label>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink"><label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={repeat} onChange={(event) => { setRepeat(Number(event.target.checked)); repeatRef.current = event.target.checked; if (transport.current) transport.current.repeat = event.target.checked; }} />反復する</label><label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={backing} onChange={(event) => { stopAudio(); setBacking(Number(event.target.checked)); backingOnly.current = event.target.checked; }} />伴奏だけで弾く</label></div>
      {!sound && <p role="status" className="text-sm text-dim">音はOFFです。設定でONにすると試聴できます。TABと拍の表示は進みます。</p>}
      {saved && <p role="status" className="text-sm text-correct">練習時間と拍数を履歴に保存しました。演奏の採点は行いません。</p>}
    </div>
    <p className="text-sm text-dim">Aマイナーペンタの基礎練習です。1拍に1音、各小節の4拍目でコードの音に着地します。</p>
    <p className="text-sm text-dim">{exercise.tip}</p>
    <p className="text-xs text-dim">TABは上が1弦、下が6弦です。表示は4拍ごとに次の小節へ進みます。画面を離れると一時停止し、手動で再開します。</p>
    <p className="text-xs text-dim">伴奏だけに切り替えると、TABを見ながら自分のギターで練習できます。</p>
  </section>;
}
