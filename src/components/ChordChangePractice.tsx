import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { findChordStudy } from '../data/chordStudy';
import { CHORD_CHANGE_PAIRS, chordChangeFrame, createChordChangeClock } from '../data/chordChanges';
import { VoicingDiagram } from './VoicingDiagram';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50';

export function ChordChangePractice({ onClose }: { onClose: () => void }) {
  const [pairIndex, setPairIndex] = useState(0);
  const [bpm, setBpm] = useState(60);
  const [tick, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(isSoundEnabled);
  const sounds = useRef<ScheduledAudio[]>([]);
  const pair = CHORD_CHANGE_PAIRS[pairIndex];
  const chords = pair.chords.map((slug) => findChordStudy(slug));
  const frame = chordChangeFrame(tick);
  const clock = useRef<ReturnType<typeof createChordChangeClock> | null>(null);

  const silence = () => { cancelScheduled(sounds.current); sounds.current = []; };
  const soundChord = (index: number) => {
    silence();
    const chord = chords[index];
    const now = getAudioTime();
    if (chord && now !== null) sounds.current.push(scheduleChord(chord.midis, now));
  };

  useEffect(() => {
    const selectedChords = CHORD_CHANGE_PAIRS[pairIndex].chords.map((slug) => findChordStudy(slug));
    const stopSound = () => { cancelScheduled(sounds.current); sounds.current = []; };
    const player = createChordChangeClock((nextTick) => {
      setTick(nextTick);
      if (nextTick % 4 === 0) {
        stopSound();
        const chord = selectedChords[chordChangeFrame(nextTick).chordIndex];
        const now = getAudioTime();
        if (chord && now !== null) sounds.current.push(scheduleChord(chord.midis, now));
      }
    }, () => { stopSound(); setRunning(false); setFinished(true); });
    clock.current = player;
    const hide = () => {
      if (document.hidden) { player.pause(); stopSound(); setRunning(false); }
    };
    const leave = () => { player.pause(); stopSound(); setRunning(false); };
    const soundChanged = () => setSoundEnabled(isSoundEnabled());
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    window.addEventListener('gft-sound-change', soundChanged);
    return () => {
      player.reset(); stopSound(); clock.current = null;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('gft-sound-change', soundChanged);
    };
  }, [pairIndex]);

  function reset() {
    clock.current?.reset(); silence(); setTick(0); setRunning(false); setStarted(false); setFinished(false);
  }
  function toggle() {
    if (running) { clock.current?.pause(); silence(); setRunning(false); }
    else {
      if (finished) { clock.current?.reset(); setFinished(false); }
      setStarted(true); setRunning(true); clock.current?.start(bpm);
    }
  }
  function manualSwitch() {
    reset();
    const next = frame.chordIndex === 0 ? 4 : 0;
    setTick(next); soundChord(chordChangeFrame(next).chordIndex);
  }

  return <section className="mx-auto w-full max-w-3xl space-y-2">
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-xl font-semibold text-ink">コードチェンジ練習</h1>
      <button type="button" className={secondary} onClick={() => { reset(); onClose(); }}>ホームに戻る</button>
    </div>
    <p className="text-sm text-dim">4拍ごとにコードを替えて、8回繰り返します。</p>
    <div className="space-y-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6">
      <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-1 text-xs text-dim sm:flex sm:items-center sm:gap-3">組み合わせ
        <select value={pairIndex} className={secondary} onChange={(event) => { reset(); setPairIndex(Number(event.target.value)); }}>
          {CHORD_CHANGE_PAIRS.map((option, index) => <option key={option.id} value={index}>{option.chords.map((slug) => findChordStudy(slug)?.name ?? slug).join(' / ')}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs text-dim sm:flex sm:items-center sm:gap-3">テンポ（BPM）
        <select value={bpm} disabled={started && !finished} className={secondary} onChange={(event) => setBpm(Number(event.target.value))}>
          {[30, 40, 50, 60, 70, 80, 90, 100, 120, 150, 180].map((tempo) => <option key={tempo} value={tempo}>{tempo}</option>)}
        </select>
      </label>
      </div>
      <div className="grid grid-cols-2 gap-3 rounded-lg bg-glass p-3">
        {chords.map((chord, index) => chord && <div key={chord.slug} className="mx-auto w-full min-w-0 max-w-48">
          <p className="text-center text-xs text-dim">{frame.chordIndex === index ? '今' : '次'}</p>
          <p className={`text-center font-mono text-3xl tabular-nums ${frame.chordIndex === index ? 'text-accent' : 'text-dim'}`}>{chord.name}</p>
          <VoicingDiagram voicing={{ label: '', frets: chord.frets }} rootNote={chord.root} absolute noteLabels={chord.strings.map((string) => string.note)} selected={frame.chordIndex === index} />
        </div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-glass p-2">
        <p className="text-sm text-dim">切り替え <span className="font-mono text-3xl tabular-nums text-accent">{started ? frame.changes : 0}</span><span className="font-mono"> / 8</span></p>
        <ol className="flex gap-1" aria-label="4拍の位置">
          {[1, 2, 3, 4].map((beat) => <li key={beat} aria-current={started && frame.beat === beat ? 'step' : undefined} className={`flex size-8 items-center justify-center rounded font-mono tabular-nums ${started && frame.beat === beat ? 'bg-accent text-bg' : 'bg-panel text-dim'}`}>{beat}</li>)}
        </ol>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <button type="button" className="min-h-12 rounded-lg bg-accent px-1 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink" onClick={toggle}>{running ? '一時停止' : started && !finished ? '再開' : '自動練習を開始'}</button>
        <button type="button" className={secondary} disabled={running} onClick={manualSwitch}>手動で切り替え</button>
        <button type="button" className={`${secondary} col-span-2 sm:col-span-1`} onClick={reset}>リセット</button>
      </div>
      <p role="status" className="text-sm text-ink">{finished ? '8回の切り替えが終わりました。音が途切れた組み合わせは、テンポを下げて繰り返します。' : running ? soundEnabled ? '練習中：1拍目にコードが鳴ります。' : '練習中：音はOFFです。拍表示に合わせて弾きます。' : started ? '一時停止中。再開すると次の拍から進みます。' : '準備：最初のコードを押さえてから開始します。'}</p>
      <p className="text-sm leading-relaxed text-ink">{pair.advice}</p>
      <p className="text-sm text-dim">図は6弦が左、1弦が右です。○は開放弦、×は弾かない弦です。逆向きの切り替えは、同じ動きを戻します。</p>
    </div>
    <p className="text-sm text-dim">音のON/OFFは設定に従います。タブを離れると一時停止します。ボタンはTabで選び、EnterまたはSpaceで操作できます。</p>
    <a className="inline-flex min-h-12 items-center text-sm text-dim underline hover:text-ink" href={`${import.meta.env.BASE_URL}guides/chord-changes/`}>コードチェンジの練習手順を読む</a>
  </section>;
}
