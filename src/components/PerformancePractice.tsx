import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, scheduleClick, type ScheduledAudio } from '../data/audio';
import { BACKING_EXERCISES, BLUES_CHORDS, CUSTOM_CHORD_OPTIONS, PERFORMANCE_BEATS, PERFORMANCE_COUNT_IN, RHYTHM_PATTERNS, backingExercisePreset, rhythmPreset, backingFrame, loadCustomChords, parseTemporaryChords, saveCustomChords, shufflePulse, rhythmStep, type TargetDegree, type BackingPreset } from '../data/performancePractice';
import { createPerformanceClock } from '../data/performanceClock';
import { recordDrill } from '../data/drillHistory';
import { findChordStudy } from '../data/chordStudy';
import { LessonRecording, MicPracticeLink } from './LessonRecording';
import { useDrillSetting } from '../hooks/useDrillSetting';
import { VoicingDiagram } from './VoicingDiagram';

const secondary = 'min-h-12 min-w-0 rounded-lg border border-hair bg-panel px-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

function readChoice(key: string, fallback: number, max: number) {
  try { const value = Number(localStorage.getItem(key) ?? fallback); return Number.isInteger(value) && value >= 0 && value <= max ? value : fallback; }
  catch { return fallback; }
}

export function PerformancePractice({ mode, onClose, initialPreset }: { mode: 'rhythm' | 'backing'; onClose: () => void; initialPreset?: string }) {
  const [rhythmIndex, setRhythmIndex] = useState(() => rhythmPreset(initialPreset) ?? readChoice('gft-option-rhythm-pattern', 0, RHYTHM_PATTERNS.length - 1));
  const [backingIndex, setBackingIndex] = useDrillSetting('backing-exercise', 0, BACKING_EXERCISES.length - 1, backingExercisePreset(initialPreset));
  const [temporaryChords] = useState(() => {
    if (initialPreset || mode !== 'backing') return parseTemporaryChords(initialPreset);
    try { return parseTemporaryChords(localStorage.getItem('gft-option-backing-sequence') ?? undefined); }
    catch { return null; }
  });
  const [preset, setPreset] = useState<BackingPreset>(() => temporaryChords ? 'temporary' : backingExercisePreset(initialPreset) !== undefined ? 'standard' : initialPreset === 'blues' || initialPreset === 'custom' ? initialPreset : ['standard', 'blues', 'custom'][readChoice('gft-option-backing-preset', 0, 2)] as BackingPreset);
  const [customChords, setCustomChords] = useState(loadCustomChords);
  const [savedBpm, setBpm] = useDrillSetting(`performance-${mode}-bpm`, 60, 180);
  const bpm = savedBpm >= 30 && savedBpm % 10 === 0 ? savedBpm : 60;
  const [targetIndex, setTargetIndex] = useDrillSetting('backing-target', 1, 2);
  const target: TargetDegree = (['root', 'third', 'fifth'] as const)[targetIndex];
  const [clickOption, setClickOption] = useDrillSetting('performance-click', 1, 1);
  const click = clickOption === 1;
  const [shuffleOption, setShuffleOption] = useDrillSetting('backing-shuffle', 1, 1);
  const shuffle = mode === 'backing' && preset === 'blues' && shuffleOption === 1;
  const [tick, setTick] = useState(-1);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [sound, setSound] = useState(isSoundEnabled);
  const handles = useRef<ScheduledAudio[]>([]);
  const clock = useRef<ReturnType<typeof createPerformanceClock> | null>(null);
  const recorded = useRef(false);
  const editor = useRef<HTMLDetailsElement>(null);
  const pattern = RHYTHM_PATTERNS[rhythmIndex];
  const divisions = mode === 'rhythm' ? pattern.subdivisions : shuffle ? 3 : 1;
  const chords = preset === 'blues' ? BLUES_CHORDS : preset === 'custom' ? customChords : preset === 'temporary' && temporaryChords ? temporaryChords : BACKING_EXERCISES[backingIndex].chords;
  const looping = mode === 'backing' && preset !== 'standard';
  const activeTick = tick - PERFORMANCE_COUNT_IN * divisions;
  const countIn = activeTick < 0;
  const frame = backingFrame(Math.max(0, activeTick) / divisions, backingIndex, target, chords);
  const step = rhythmStep(Math.max(0, activeTick), rhythmIndex);
  const count = Math.max(0, Math.min(looping ? Infinity : PERFORMANCE_BEATS, Math.floor(activeTick / divisions) + 1));
  const label = mode === 'rhythm' ? pattern.name : preset === 'blues' ? '12小節ブルース' : preset === 'standard' ? BACKING_EXERCISES[backingIndex].name : chords.map(slug => findChordStudy(slug)?.name).join(' / ');
  const silence = () => { cancelScheduled(handles.current); handles.current = []; };
  useEffect(() => {
    if (mode === 'backing' && preset === 'custom') saveCustomChords(customChords);
  }, [mode, preset, customChords]);
  useEffect(() => {
    try {
      if (mode === 'rhythm') localStorage.setItem('gft-option-rhythm-pattern', String(rhythmIndex));
      else if (preset === 'temporary' && temporaryChords) {
        localStorage.setItem('gft-option-backing-sequence', 'play:' + temporaryChords.join(','));
      } else {
        localStorage.removeItem('gft-option-backing-sequence');
        localStorage.setItem('gft-option-backing-preset', String(['standard', 'blues', 'custom'].indexOf(preset)));
      }
    } catch { /* 端末内保存が使えない場合 */ }
  }, [mode, rhythmIndex, preset, temporaryChords]);

  useEffect(() => {
    const sub = divisions;
    const stopSound = () => { cancelScheduled(handles.current); handles.current = []; };
    const player = createPerformanceClock({
      totalBeats: looping ? Infinity : (PERFORMANCE_COUNT_IN + PERFORMANCE_BEATS) * sub,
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
          if (click) handles.current.push(scheduleClick(time, nextStep.accent && nextStep.strum));
        } else {
          if (shuffle) {
            const pulse = shufflePulse(practiceTick, bpm);
            if (pulse) {
              if (click) handles.current.push(scheduleClick(time, pulse.accent));
              handles.current.push(scheduleChord(backingFrame(practiceTick / sub, backingIndex, target, chords).chord.midis, time, pulse.duration, 0.35));
            }
          } else {
            if (click) handles.current.push(scheduleClick(time, practiceTick % 4 === 0));
            if (practiceTick % 4 === 0) handles.current.push(scheduleChord(backingFrame(practiceTick, backingIndex, target, chords).chord.midis, time));
          }
        }
        if (handles.current.length > 64) cancelScheduled(handles.current.splice(0, handles.current.length - 64));
      },
      onFinish: () => {
        stopSound(); setRunning(false); setFinished(true);
        const duration = PERFORMANCE_BEATS * 60 / bpm;
        setSeconds(duration);
        if (!recorded.current) {
          recordDrill({ mode, label, count: PERFORMANCE_BEATS, seconds: duration, bpm, completed: true });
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
  }, [mode, rhythmIndex, backingIndex, target, click, bpm, divisions, looping, shuffle, chords, label]);

  function reset() {
    clock.current?.reset(); silence(); setTick(-1); setStarted(false); setRunning(false); setFinished(false); setSeconds(0); recorded.current = false;
  }
  function toggle() {
    if (running) { clock.current?.pause(); silence(); setRunning(false); return; }
    if (finished) reset();
    if (editor.current) editor.current.open = false;
    setStarted(true); setRunning(true); clock.current?.start(bpm);
  }
  function end() {
    clock.current?.pause(); silence(); setRunning(false); setFinished(true);
    const duration = Math.max(0, (clock.current?.elapsedSeconds() ?? 0) - PERFORMANCE_COUNT_IN * 60 / bpm);
    setSeconds(duration);
    if (!recorded.current && count > 0) {
      recordDrill({ mode, label, count, seconds: duration, bpm, completed: looping && duration >= chords.length * 4 * 60 / bpm }); recorded.current = true;
    }
  }
  const locked = started && !finished;
  return <section className="mx-auto w-full max-w-4xl space-y-2">
    <div className="flex items-center justify-between gap-2"><h1 className="text-xl font-semibold text-ink">{mode === 'rhythm' ? 'リズム練習' : '伴奏と一緒に弾く'}</h1><button type="button" className={secondary} onClick={() => { reset(); onClose(); }}>ホームに戻る</button></div>
    <div className={`play-deck space-y-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6 ${running ? 'is-playing' : ''}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
        <label className="grid min-w-0 gap-1 text-xs text-dim">練習パターン
          {mode === 'rhythm' ? <select className={`${secondary} w-full`} value={rhythmIndex} onChange={(event) => { reset(); setRhythmIndex(Number(event.target.value)); }}>{RHYTHM_PATTERNS.map((option, index) => <option key={option.id} value={index}>{option.name}</option>)}</select>
            : <select className={`${secondary} w-full`} value={preset === 'standard' ? String(backingIndex) : preset} onChange={(event) => { reset(); const value = event.target.value; if (value === 'custom' || value === 'blues' || value === 'temporary') setPreset(value); else { setPreset('standard'); setBackingIndex(Number(value)); } }}>{BACKING_EXERCISES.map((option, index) => <option key={option.id} value={index}>{option.name}</option>)}<option value="custom">自作のコード進行</option><option value="blues">12小節ブルース</option>{temporaryChords && <option value="temporary">今回のコード進行</option>}</select>}
        </label>
        <label className="grid gap-1 text-xs text-dim">テンポ（BPM）<select className={secondary} value={bpm} disabled={locked} onChange={(event) => { reset(); setBpm(Number(event.target.value)); }}>{Array.from({ length: 16 }, (_, index) => 30 + index * 10).map((tempo) => <option key={tempo} value={tempo}>{tempo}</option>)}</select></label>
      </div>
      {mode === 'backing' && preset === 'custom' && <details ref={editor} className="border-t border-hair text-sm text-dim"><summary className="flex min-h-12 cursor-pointer items-center">コード進行を編集（2〜8個・自動保存）</summary>
        <p className="pb-2">各コードを4拍ずつ反復します。順番を選び、矢印で入れ替えます。</p>
        <ol className="space-y-2">{customChords.map((slug, index) => <li key={index} className="grid grid-cols-[1rem_minmax(0,1fr)_3rem_3rem_3rem] items-center gap-1"><span className="font-mono">{index + 1}</span><select aria-label={`コード ${index + 1}`} className={secondary} value={slug} disabled={locked} onChange={(event) => { reset(); setCustomChords(customChords.map((value, i) => i === index ? event.target.value : value)); }}>{CUSTOM_CHORD_OPTIONS.map((chord) => <option key={chord.slug} value={chord.slug}>{chord.name}</option>)}</select><button type="button" aria-label={`コード ${index + 1} を前へ`} disabled={locked || index === 0} className={secondary} onClick={() => { reset(); const next = [...customChords]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setCustomChords(next); }}>↑</button><button type="button" aria-label={`コード ${index + 1} を後ろへ`} disabled={locked || index === customChords.length - 1} className={secondary} onClick={() => { reset(); const next = [...customChords]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; setCustomChords(next); }}>↓</button><button type="button" aria-label={`コード ${index + 1} を除く`} disabled={locked || customChords.length <= 2} className={secondary} onClick={() => { reset(); setCustomChords(customChords.filter((_, i) => i !== index)); }}>−</button></li>)}</ol>
        <button type="button" className={`${secondary} mt-2 w-full`} disabled={locked || customChords.length >= 8} onClick={() => { reset(); setCustomChords([...customChords, 'c']); }}>コードを追加</button>
      </details>}
      <div className="performance-options flex flex-wrap items-center justify-between gap-2">
        {mode === 'backing' && <label className="flex items-center gap-2 text-xs text-dim">狙う音<select className={secondary} value={target} disabled={locked} onChange={(event) => { reset(); setTargetIndex(['root', 'third', 'fifth'].indexOf(event.target.value)); }}><option value="root">ルート</option><option value="third">3度</option><option value="fifth">5度</option></select></label>}
        <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={click} disabled={locked} onChange={(event) => { reset(); setClickOption(event.target.checked ? 1 : 0); }} />クリック音</label>
        {mode === 'backing' && preset === 'blues' && <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={shuffle} disabled={locked} onChange={(event) => { reset(); setShuffleOption(event.target.checked ? 1 : 0); }} />シャッフル</label>}
        <span className="font-mono text-sm tabular-nums text-dim">{count} / {looping ? '∞' : '32'}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2"><button type="button" className={primary} onClick={toggle}>{running ? '一時停止' : finished ? '同じ設定でもう一度' : started ? '再開' : '練習を開始'}</button><button type="button" className={secondary} onClick={started && !finished ? end : reset}>{started && !finished ? '終了' : 'リセット'}</button></div>
      {countIn && mode === 'backing' && <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-sm text-ink" aria-label="伴奏コード">
        {chords.map((slug, index) => <span key={index} className={index === 0 ? 'text-accent' : ''}>{findChordStudy(slug)?.name}</span>)}
      </div>}
      {countIn ? <div className="play-display flex min-h-32 items-center justify-center gap-4 rounded-lg bg-glass p-3"><span className="text-sm text-dim">{started ? '準備カウント' : '4拍の準備から開始'}</span><span className="font-mono text-7xl tabular-nums text-accent">{started ? Math.floor(Math.max(0, tick) / divisions) + 1 : '4'}</span></div>
        : mode === 'rhythm' ? <div className="play-display space-y-3 rounded-lg bg-glass p-3">
          <div className="flex items-center justify-between gap-3"><p className="font-mono text-7xl tabular-nums text-accent">{step.label}</p><div className="text-right text-xl text-ink"><p>{step.strum ? step.mute ? '↓ ミュート' : step.down ? '↓ 弾く' : '↑ 弾く' : step.down ? '↓ 空振り' : '↑ 空振り'}</p>{step.accent && step.strum && <p className="text-sm text-dim">{'アクセント >'}</p>}</div></div>
          <ol className={`grid gap-1 ${pattern.subdivisions === 4 ? 'grid-cols-8' : 'grid-cols-4 sm:grid-cols-8'}`} aria-label="1小節のストローク">
            {Array.from({ length: pattern.subdivisions * 4 }, (_, index) => {
              const cell = rhythmStep(index, rhythmIndex);
              const current = activeTick % (pattern.subdivisions * 4) === index;
              return <li key={index} aria-current={current ? 'step' : undefined} className={`flex min-h-14 flex-col items-center justify-center rounded border font-mono ${current ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-dim'}`}><span>{cell.label}</span><span className="text-sm">{cell.strum ? cell.mute ? '×' : cell.down ? '↓' : '↑' : '—'}{cell.accent && cell.strum ? '>' : ''}</span></li>;
            })}
          </ol>
        </div>
        : <div className="play-display space-y-3 rounded-lg bg-glass p-3">
          <div className="grid grid-cols-2 gap-3">{[frame.chord, frame.next].map((chord, index) => <div key={index} className="mx-auto w-full min-w-0 max-w-48"><p className="text-center text-xs text-dim">{index === 0 ? '今' : '次'}</p><p className={`text-center font-mono text-3xl ${index === 0 ? 'text-accent' : 'text-dim'}`}>{chord.name}</p><VoicingDiagram voicing={{ label: '', frets: chord.frets }} rootNote={chord.root} absolute noteLabels={chord.strings.map((string) => string.note)} selected={index === 0} /></div>)}</div>
          <p className="text-sm text-ink">狙う音：<span className="font-mono text-3xl text-accent">{frame.note || '—'}</span> <span className="text-dim">{target === 'root' ? 'ルート' : target === 'third' ? '3度' : '5度'}</span></p>
          {!frame.positions.length && <p className="text-sm text-dim">この形には狙う音がありません。ルートを選んで練習できます。</p>}
          <ul className="flex flex-wrap gap-2 text-sm text-ink">{frame.positions.map((position) => <li key={position.number} className="rounded border border-hair px-2 py-1 font-mono">{`${position.number}弦 ${position.fret}F`}</li>)}</ul>
          <ol className="grid grid-cols-4 gap-1 text-center font-mono text-sm" aria-label="コード進行の位置">{chords.map((slug, index) => <li key={index} aria-current={index === frame.index ? 'step' : undefined} className={`rounded border p-1 ${index === frame.index ? 'border-accent bg-accent-soft text-accent' : 'border-hair text-dim'}`}><span className="text-xs">{index + 1}. </span>{findChordStudy(slug)?.name ?? slug}</li>)}</ol>
          <p className="font-mono text-sm text-dim">{`${frame.index + 1} / ${chords.length}小節`} · {Math.floor(activeTick / divisions) % 4 + 1} / 4 {looping && '反復再生'}</p>
        </div>}
      <p role="status" className="text-sm text-ink">{finished ? '練習を終了しました。拍を保てたか振り返ります。' : !sound ? '音はOFFです。画面の拍に合わせて弾きます。' : running ? countIn ? '4拍数えてから弾き始めます。' : mode === 'rhythm' ? '強拍と裏拍を見ながら、手の往復を続けます。' : 'コードを聴き、表示した構成音を1つ選んで弾きます。' : started ? '一時停止中。再開で拍の続きを進めます。' : '最初の形を準備し、無理のない速さで始めます。'}</p>
      {finished && <div className="space-y-2 border-t border-hair pt-3"><p className="text-sm text-dim">練習した拍数 <span className="font-mono text-ink">{count}</span> ／ 練習時間 <span className="font-mono text-ink">{Math.round(seconds)}</span> 秒</p><p className="text-sm text-ink">{mode === 'rhythm' ? '裏拍でも手が止まらなかったか、弾く向きが崩れなかったかを確認します。' : 'コードが替わっても狙う音を見つけられたか、音を伸ばして確かめます。'}</p><button type="button" className={`${secondary} w-full`} onClick={() => { reset(); setBpm(Math.max(30, bpm - 10)); }}>10 BPM下げて準備</button></div>}
      <details className="text-sm text-dim"><summary className="flex min-h-12 cursor-pointer items-center">練習のヒント</summary><p className="py-2 leading-relaxed">{mode === 'rhythm' ? pattern.advice : looping ? '1コードを4拍ずつ、終了するまで繰り返します。1巡弾けたら完了として記録します。' : '1コードを4拍ずつ、全8小節練習します。まずルートを弾き、慣れたら3度と5度を選びます。図の弦番号と位置例を確認します。'}</p><p>音のON/OFFは設定に従います。タブを離れると一時停止します。</p><p>マイクでの採点はありません。手元のギターの音で確かめます。</p></details>
    </div>
    {mode === 'rhythm' && <MicPracticeLink mode="timing" />}
    <LessonRecording id={mode === 'rhythm' ? 'rhythm:' + pattern.id : 'backing:' + chords.join(',') + ':' + target + ':' + Number(!!shuffle)}
      title={label} bpm={bpm} />
  </section>;
}
