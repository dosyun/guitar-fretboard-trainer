import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, scheduleClick, type ScheduledAudio } from '../data/audio';
import { BACKING_EXERCISES, PERFORMANCE_BEATS, PERFORMANCE_COUNT_IN, RHYTHM_PATTERNS, backingFrame, rhythmStep, type TargetDegree } from '../data/performancePractice';
import { createPerformanceClock } from '../data/performanceClock';
import { recordDrill } from '../data/drillHistory';
import { findChordStudy } from '../data/chordStudy';
import { useDrillSetting } from '../hooks/useDrillSetting';
import { VoicingDiagram } from './VoicingDiagram';

const secondary = 'min-h-12 min-w-0 rounded-lg border border-hair bg-panel px-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function PerformancePractice({ mode, onClose }: { mode: 'rhythm' | 'backing'; onClose: () => void }) {
  const [rhythmIndex, setRhythmIndex] = useDrillSetting('rhythm-pattern', 0, RHYTHM_PATTERNS.length - 1);
  const [backingIndex, setBackingIndex] = useDrillSetting('backing-exercise', 0, BACKING_EXERCISES.length - 1);
  const [bpm, setBpm] = useState(60);
  const [target, setTarget] = useState<TargetDegree>('third');
  const [click, setClick] = useState(true);
  const [tick, setTick] = useState(-1);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [sound, setSound] = useState(isSoundEnabled);
  const handles = useRef<ScheduledAudio[]>([]);
  const clock = useRef<ReturnType<typeof createPerformanceClock> | null>(null);
  const recorded = useRef(false);
  const pattern = RHYTHM_PATTERNS[rhythmIndex];
  const divisions = mode === 'rhythm' ? pattern.subdivisions : 1;
  const activeTick = tick - PERFORMANCE_COUNT_IN * divisions;
  const countIn = activeTick < 0;
  const frame = backingFrame(Math.max(0, activeTick), backingIndex, target);
  const step = rhythmStep(Math.max(0, activeTick), rhythmIndex);
  const count = Math.max(0, Math.min(PERFORMANCE_BEATS, Math.floor(activeTick / divisions) + 1));
  const label = mode === 'rhythm' ? pattern.name : BACKING_EXERCISES[backingIndex].name;
  const silence = () => { cancelScheduled(handles.current); handles.current = []; };

  useEffect(() => {
    const selectedPattern = RHYTHM_PATTERNS[rhythmIndex];
    const sub = mode === 'rhythm' ? selectedPattern.subdivisions : 1;
    const resultLabel = mode === 'rhythm' ? selectedPattern.name : BACKING_EXERCISES[backingIndex].name;
    const stopSound = () => { cancelScheduled(handles.current); handles.current = []; };
    const player = createPerformanceClock({
      totalBeats: (PERFORMANCE_COUNT_IN + PERFORMANCE_BEATS) * sub,
      subdivisions: sub,
      onBeat: (next) => setTick(next),
      onSchedule: (next, deadline) => {
        if (!isSoundEnabled()) return;
        const now = getAudioTime();
        if (now === null) return;
        const time = now + Math.max(0, deadline - performance.now()) / 1000;
        const practiceTick = next - PERFORMANCE_COUNT_IN * sub;
        if (practiceTick < 0) {
          if (next % sub === 0 && click) handles.current.push(scheduleClick(time, next === 0));
        } else if (mode === 'rhythm') {
          const nextStep = rhythmStep(practiceTick, rhythmIndex);
          if (click) handles.current.push(scheduleClick(time, nextStep.accent));
        } else {
          if (click) handles.current.push(scheduleClick(time, practiceTick % 4 === 0));
          if (practiceTick % 4 === 0) handles.current.push(scheduleChord(backingFrame(practiceTick, backingIndex, target).chord.midis, time));
        }
      },
      onFinish: () => {
        stopSound(); setRunning(false); setFinished(true);
        const duration = PERFORMANCE_BEATS * 60 / bpm;
        setSeconds(duration);
        if (!recorded.current) {
          recordDrill({ mode, label: resultLabel, count: PERFORMANCE_BEATS, seconds: duration });
          recorded.current = true;
        }
      },
    });
    clock.current = player;
    const leave = () => { player.pause(); stopSound(); setRunning(false); };
    const hide = () => { if (document.hidden) leave(); };
    const soundChanged = () => { setSound(isSoundEnabled()); if (!isSoundEnabled()) stopSound(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    window.addEventListener('gft-sound-change', soundChanged);
    return () => {
      player.reset(); stopSound(); clock.current = null;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('gft-sound-change', soundChanged);
    };
  }, [mode, rhythmIndex, backingIndex, target, click, bpm]);

  function reset() {
    clock.current?.reset(); silence(); setTick(-1); setStarted(false); setRunning(false); setFinished(false); setSeconds(0); recorded.current = false;
  }
  function toggle() {
    if (running) { clock.current?.pause(); silence(); setRunning(false); return; }
    if (finished) reset();
    setStarted(true); setRunning(true); clock.current?.start(bpm);
  }
  function end() {
    clock.current?.pause(); silence(); setRunning(false); setFinished(true);
    const duration = Math.max(0, (clock.current?.elapsedSeconds() ?? 0) - PERFORMANCE_COUNT_IN * 60 / bpm);
    setSeconds(duration);
    if (!recorded.current && count > 0) {
      recordDrill({ mode, label, count, seconds: duration }); recorded.current = true;
    }
  }
  const locked = started && !finished;
  return <section className="mx-auto w-full max-w-4xl space-y-2">
    <div className="flex items-center justify-between gap-2"><h1 className="text-xl font-semibold text-ink">{mode === 'rhythm' ? 'リズム練習' : '伴奏と一緒に弾く'}</h1><button type="button" className={secondary} onClick={() => { reset(); onClose(); }}>ホームに戻る</button></div>
    <div className={`play-deck space-y-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6 ${running ? 'is-playing' : ''}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
        <label className="grid min-w-0 gap-1 text-xs text-dim">練習パターン
          {mode === 'rhythm' ? <select className={`${secondary} w-full`} value={rhythmIndex} onChange={(event) => { reset(); setRhythmIndex(Number(event.target.value)); }}>{RHYTHM_PATTERNS.map((option, index) => <option key={option.id} value={index}>{option.name}</option>)}</select>
            : <select className={`${secondary} w-full`} value={backingIndex} onChange={(event) => { reset(); setBackingIndex(Number(event.target.value)); }}>{BACKING_EXERCISES.map((option, index) => <option key={option.id} value={index}>{option.name}</option>)}</select>}
        </label>
        <label className="grid gap-1 text-xs text-dim">テンポ（BPM）<select className={secondary} value={bpm} disabled={locked} onChange={(event) => { reset(); setBpm(Number(event.target.value)); }}>{[30, 40, 50, 60, 70, 80, 90, 100, 120, 150, 180].map((tempo) => <option key={tempo} value={tempo}>{tempo}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {mode === 'backing' && <label className="flex items-center gap-2 text-xs text-dim">狙う音<select className={secondary} value={target} disabled={locked} onChange={(event) => { reset(); setTarget(event.target.value as TargetDegree); }}><option value="root">ルート</option><option value="third">3度</option><option value="fifth">5度</option></select></label>}
        <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={click} disabled={locked} onChange={(event) => { reset(); setClick(event.target.checked); }} />クリック音</label>
        <span className="font-mono text-sm tabular-nums text-dim">{count} / 32</span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2"><button type="button" className={primary} onClick={toggle}>{running ? '一時停止' : finished ? '同じ設定でもう一度' : started ? '再開' : '練習を開始'}</button><button type="button" className={secondary} onClick={started && !finished ? end : reset}>{started && !finished ? '終了' : 'リセット'}</button></div>
      {countIn ? <div className="play-display flex min-h-32 items-center justify-center gap-4 rounded-lg bg-glass p-3"><span className="text-sm text-dim">{started ? '準備カウント' : '4拍の準備から開始'}</span><span className="font-mono text-7xl tabular-nums text-accent">{started ? Math.floor(Math.max(0, tick) / divisions) + 1 : '4'}</span></div>
        : mode === 'rhythm' ? <div className="play-display space-y-3 rounded-lg bg-glass p-3">
          <div className="flex items-center justify-between gap-3"><p className="font-mono text-7xl tabular-nums text-accent">{step.label}</p><p className="text-xl text-ink">{step.strum ? step.down ? '↓ 弾く' : '↑ 弾く' : '↓ 空振り'}</p></div>
          <ol className={`grid gap-1 ${pattern.subdivisions === 4 ? 'grid-cols-8' : 'grid-cols-4 sm:grid-cols-8'}`} aria-label="1小節のストローク">
            {Array.from({ length: pattern.subdivisions * 4 }, (_, index) => {
              const cell = rhythmStep(index, rhythmIndex);
              const current = activeTick % (pattern.subdivisions * 4) === index;
              return <li key={index} aria-current={current ? 'step' : undefined} className={`flex min-h-14 flex-col items-center justify-center rounded border font-mono ${current ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-dim'}`}><span>{cell.label}</span><span className="text-sm">{cell.strum ? cell.down ? '↓' : '↑' : '—'}</span></li>;
            })}
          </ol>
        </div>
        : <div className="play-display space-y-3 rounded-lg bg-glass p-3">
          <div className="grid grid-cols-2 gap-3">{[frame.chord, frame.next].map((chord, index) => <div key={index} className="mx-auto w-full min-w-0 max-w-48"><p className="text-center text-xs text-dim">{index === 0 ? '今' : '次'}</p><p className={`text-center font-mono text-3xl ${index === 0 ? 'text-accent' : 'text-dim'}`}>{chord.name}</p><VoicingDiagram voicing={{ label: '', frets: chord.frets }} rootNote={chord.root} absolute noteLabels={chord.strings.map((string) => string.note)} selected={index === 0} /></div>)}</div>
          <p className="text-sm text-ink">狙う音：<span className="font-mono text-3xl text-accent">{frame.note}</span> <span className="text-dim">{target === 'root' ? 'ルート' : target === 'third' ? '3度' : '5度'}</span></p>
          <ul className="flex flex-wrap gap-2 text-sm text-ink">{frame.positions.map((position) => <li key={position.number} className="rounded border border-hair px-2 py-1 font-mono">{`${position.number}弦 ${position.fret}F`}</li>)}</ul>
          <p className="font-mono text-sm text-dim">{BACKING_EXERCISES[backingIndex].chords.map((slug) => findChordStudy(slug)?.name ?? slug).join(' / ')} · {activeTick % 4 + 1} / 4</p>
        </div>}
      <p role="status" className="text-sm text-ink">{finished ? '練習を終了しました。拍を保てたか振り返ります。' : !sound ? '音はOFFです。画面の拍に合わせて弾きます。' : running ? countIn ? '4拍数えてから弾き始めます。' : mode === 'rhythm' ? '強拍と裏拍を見ながら、手の往復を続けます。' : 'コードを聴き、表示した構成音を1つ選んで弾きます。' : started ? '一時停止中。再開で拍の続きを進めます。' : '最初の形を準備し、無理のない速さで始めます。'}</p>
      {finished && <div className="space-y-2 border-t border-hair pt-3"><p className="text-sm text-dim">練習した拍数 <span className="font-mono text-ink">{count}</span> ／ 練習時間 <span className="font-mono text-ink">{Math.round(seconds)}</span> 秒</p><p className="text-sm text-ink">{mode === 'rhythm' ? '裏拍でも手が止まらなかったか、弾く向きが崩れなかったかを確認します。' : 'コードが替わっても狙う音を見つけられたか、音を伸ばして確かめます。'}</p><button type="button" className={`${secondary} w-full`} onClick={() => { reset(); setBpm(Math.max(30, bpm - 10)); }}>10 BPM下げて準備</button></div>}
      <details className="text-sm text-dim"><summary className="flex min-h-12 cursor-pointer items-center">練習のヒント</summary><p className="py-2 leading-relaxed">{mode === 'rhythm' ? pattern.advice : '1コードを4拍ずつ、全8小節練習します。まずルートを弾き、慣れたら3度と5度を選びます。図の弦番号と位置例を確認します。'}</p><p>音のON/OFFは設定に従います。タブを離れると一時停止します。</p><p>マイクでの採点はありません。手元のギターの音で確かめます。</p></details>
    </div>
  </section>;
}
