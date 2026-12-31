import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, scheduleClick } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { findChordStudy } from '../data/chordStudy';
import { CHORD_CHANGE_BEATS, CHORD_CHANGE_COUNT, CHORD_CHANGE_PAIRS, CHORD_CHANGE_TEMPOS, chordChangeFrame, chordChangePreset, chordChangeSection } from '../data/chordChanges';
import { createPerformanceClock } from '../data/performanceClock';
import { recordDrill } from '../data/drillHistory';
import { LessonRecording } from './LessonRecording';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { VoicingDiagram } from './VoicingDiagram';

const secondary = 'min-h-12 min-w-0 rounded-lg border border-hair bg-panel px-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function ChordChangePractice({ onClose, initialPreset }: { onClose: () => void; initialPreset?: string }) {
  const [preset] = useState(() => chordChangePreset(initialPreset));
  const [pairIndex, setPairIndex] = usePracticeSetting('changes-pair', 0, CHORD_CHANGE_PAIRS.map((_, index) => index), preset?.pairIndex);
  const [sectionIndex, setSection] = usePracticeSetting<number | null>('changes-section', null, [null, 0, 1, 2, 3], preset?.section);
  const section = sectionIndex !== null && sectionIndex < CHORD_CHANGE_PAIRS[pairIndex].chords.length ? sectionIndex : null;
  const [bpm, setBpm] = usePracticeSetting('changes-bpm', 60, CHORD_CHANGE_TEMPOS);
  const [tick, setTick] = useState(-4);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [manual, setManual] = usePracticeSetting('changes-manual', false, [false, true]);
  const [seconds, setSeconds] = useState(0);
  const [click, setClick] = usePracticeSetting('changes-click', true, [false, true]);
  const [soundEnabled, setSoundEnabled] = useState(isSoundEnabled);
  const clickRef = useRef(click);
  const sounds = useRef<ScheduledAudio[]>([]);
  const manualTime = useRef<number | null>(null);
  const recorded = useRef(false);
  const pair = CHORD_CHANGE_PAIRS[pairIndex];
  const slugs = chordChangeSection(pair.chords, section);
  const chords = slugs.map((slug) => findChordStudy(slug)!);
  const frame = chordChangeFrame(tick, chords.length);
  const nextIndex = (frame.chordIndex + 1) % chords.length;
  const clock = useRef<ReturnType<typeof createPerformanceClock> | null>(null);
  const silence = () => { cancelScheduled(sounds.current); sounds.current = []; };

  useEffect(() => {
    const selected = chordChangeSection(CHORD_CHANGE_PAIRS[pairIndex].chords, section).map((slug) => findChordStudy(slug)!);
    const label = selected.map((chord) => chord.name).join(' / ');
    const stopSound = () => { cancelScheduled(sounds.current); sounds.current = []; };
    const player = createPerformanceClock({
      totalBeats: CHORD_CHANGE_BEATS + 4,
      onBeat: (beat) => setTick(beat - 4),
      onSchedule: (beat, deadline) => {
        const now = getAudioTime();
        if (now === null || !isSoundEnabled()) return;
        const time = now + Math.max(0, deadline - performance.now()) / 1000;
        if (clickRef.current) sounds.current.push(scheduleClick(time, beat % 4 === 0));
        if (beat >= 4 && beat % 4 === 0) {
          const chord = selected[chordChangeFrame(beat - 4, selected.length).chordIndex];
          sounds.current.push(scheduleChord(chord.midis, time));
        }
      },
      onFinish: () => {
        stopSound(); setRunning(false); setFinished(true);
        const duration = CHORD_CHANGE_BEATS * 60 / bpm;
        setSeconds(duration);
        if (!recorded.current) {
          recordDrill({ mode: 'changes', label, count: CHORD_CHANGE_COUNT, seconds: duration, bpm, completed: true });
          recorded.current = true;
        }
      },
    });
    clock.current = player;
    const leave = () => {
      player.pause(); stopSound(); setRunning(false);
      // Manual practice uses a wall clock only while the page is visible.
      if (manualTime.current !== null) {
        const duration = (performance.now() - manualTime.current) / 1000;
        setSeconds((previous) => previous + duration);
        manualTime.current = null;
      }
    };
    const hide = () => { if (document.hidden) leave(); };
    const soundChanged = () => { setSoundEnabled(isSoundEnabled()); if (!isSoundEnabled()) stopSound(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    window.addEventListener('gft-sound-change', soundChanged);
    return () => {
      player.reset(); stopSound(); clock.current = null;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('gft-sound-change', soundChanged);
    };
  }, [pairIndex, section, bpm]);

  function reset() {
    clock.current?.reset(); silence(); setTick(-4); setRunning(false); setStarted(false); setFinished(false); setSeconds(0);
    manualTime.current = null; recorded.current = false;
  }
  function end() {
    clock.current?.pause(); silence(); setRunning(false); setFinished(true);
    const duration = manual ? seconds + (manualTime.current === null ? 0 : (performance.now() - manualTime.current) / 1000)
      : Math.max(0, (clock.current?.elapsedSeconds() ?? 0) - 240 / bpm);
    manualTime.current = null; setSeconds(duration);
    if (!recorded.current && tick >= 0) {
      recordDrill({ mode: 'changes', label: chords.map((chord) => chord.name).join(' / '), count: frame.changes, seconds: duration, bpm: manual ? undefined : bpm, completed: false });
      recorded.current = true;
    }
  }
  function toggle() {
    if (running) { clock.current?.pause(); silence(); setRunning(false); return; }
    if (finished) reset();
    setStarted(true);
    if (manual) {
      if (manualTime.current === null) manualTime.current = performance.now();
      const next = !started || finished ? 0 : Math.min(tick + 4, 32);
      setTick(next);
      const now = getAudioTime();
      silence();
      if (now !== null) sounds.current.push(scheduleChord(chords[chordChangeFrame(next, chords.length).chordIndex].midis, now));
      if (next === 32) {
        const duration = (finished ? 0 : seconds) + (performance.now() - manualTime.current) / 1000;
        manualTime.current = null; setSeconds(duration); setFinished(true);
        recordDrill({ mode: 'changes', label: chords.map((chord) => chord.name).join(' / '), count: 8, seconds: duration, completed: true });
        recorded.current = true;
      }
    } else { setRunning(true); clock.current?.start(bpm); }
  }

  return <section className="mx-auto w-full max-w-4xl space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h1 className="text-xl font-semibold text-ink">コードチェンジ練習</h1>
      <button type="button" className={secondary} onClick={() => { reset(); onClose(); }}>ホームに戻る</button>
    </div>
    <div className={`play-deck space-y-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6 ${running ? 'is-playing' : ''}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
        <label className="grid min-w-0 gap-1 text-xs text-dim">組み合わせ
          <select value={pairIndex} className={`${secondary} w-full`} onChange={(event) => { reset(); setSection(null); setPairIndex(Number(event.target.value)); }}>
            {(['pair', 'beginner', 'intermediate', 'advanced'] as const).map((level) => <optgroup key={level} label={level === 'pair' ? '基本の2コード' : level === 'beginner' ? '初級：開放コード' : level === 'intermediate' ? '中級：バレーコード' : '発展：7thとバレー'}>
              {CHORD_CHANGE_PAIRS.map((option, index) => (option.level ?? 'pair') === level && <option key={option.id} value={index}>{option.chords.map((slug) => findChordStudy(slug)?.name ?? slug).join(' / ')}</option>)}
            </optgroup>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-dim">テンポ（BPM）
          <select value={bpm} disabled={started && !finished} className={secondary} onChange={(event) => { reset(); setBpm(Number(event.target.value)); }}>
            {CHORD_CHANGE_TEMPOS.map((tempo) => <option key={tempo} value={tempo}>{tempo}</option>)}
          </select>
        </label>
      </div>
      <div className="change-options grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="grid min-w-0 gap-1 text-xs text-dim">反復範囲
          <select className={secondary} value={section ?? 'all'} onChange={(event) => { reset(); setSection(event.target.value === 'all' ? null : Number(event.target.value)); }}>
            <option value="all">全体を循環</option>
            {pair.chords.map((slug, index) => <option key={`${slug}-${index}`} value={index}>{findChordStudy(slug)?.name} / {findChordStudy(pair.chords[(index + 1) % pair.chords.length])?.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs text-dim">進め方
          <select className={secondary} value={manual ? 'manual' : 'auto'} onChange={(event) => { reset(); setManual(event.target.value === 'manual'); }}>
            <option value="auto">自動（4拍）</option><option value="manual">手動</option>
          </select>
        </label>
        <label className="col-span-2 flex min-h-12 items-center gap-2 text-sm text-ink sm:col-span-1"><input type="checkbox" checked={click} disabled={started && !finished} onChange={(event) => { setClick(event.target.checked); clickRef.current = event.target.checked; }} />毎拍クリック</label>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button type="button" className={primary} onClick={toggle}>{running ? '一時停止' : finished ? '同じ設定でもう一度' : manual ? started ? '次のコード' : '手動練習を開始' : started ? '再開' : '自動練習を開始'}</button>
        <button type="button" className={secondary} onClick={started && !finished ? end : reset}>{started && !finished ? '終了' : 'リセット'}</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-mono tabular-nums text-dim">{started ? frame.changes : 0} / 8</span>
        <span className="text-dim">{running && tick < 0 ? '準備カウント' : '4拍で切り替え'}</span>
        <ol className="flex gap-1" aria-label="4拍の位置">{[1, 2, 3, 4].map((beat) => <li key={beat} aria-current={started && (tick < 0 ? tick + 5 : frame.beat) === beat ? 'step' : undefined} className={`flex size-8 items-center justify-center rounded font-mono tabular-nums ${started && (tick < 0 ? tick + 5 : frame.beat) === beat ? 'bg-accent text-bg' : 'bg-panel text-dim'}`}>{beat}</li>)}</ol>
      </div>
      <div className="play-display grid grid-cols-2 gap-2 rounded-lg bg-glass p-2 sm:gap-6">
        {[frame.chordIndex, nextIndex].map((index, order) => <div key={order} className="mx-auto w-full min-w-0 max-w-48 sm:max-w-60">
          <p className="text-center text-xs text-dim">{order === 0 ? '今' : '次'}</p>
          <p className={`text-center font-mono text-3xl tabular-nums ${order === 0 ? 'text-accent' : 'text-dim'}`}>{chords[index].name}</p>
          <VoicingDiagram voicing={{ label: '', frets: chords[index].frets }} rootNote={chords[index].root} absolute noteLabels={chords[index].strings.map((string) => string.note)} selected={order === 0} />
        </div>)}
      </div>
      <p role="status" className="text-sm text-ink">{finished ? '練習を終了しました。切り替えに間に合ったか、音が途切れた区間を振り返ります。' : running ? tick < 0 ? '4拍数えてから最初のコードを弾きます。' : soundEnabled ? '練習中：次のコードを見て準備します。' : '練習中：音はOFFです。拍表示に合わせて弾きます。' : started ? manual ? '手動練習中。形を確認して次のコードへ進めます。' : '停止中。自動練習は再開で拍の続きを進めます。' : '準備：最初のコードを押さえてから開始します。'}</p>
      {finished && <div className="space-y-2 border-t border-hair pt-3">
        <p className="text-sm text-dim">切り替え <span className="font-mono text-ink">{frame.changes} / 8</span> ／ 練習時間 <span className="font-mono text-ink">{Math.round(seconds)}</span> 秒</p>
        <p className="text-sm text-ink">止まった区間を「反復範囲」で選ぶと、2コードだけを練習できます。テンポを下げて再開します。</p>
        <button type="button" className={`${secondary} w-full`} onClick={() => { reset(); setBpm(Math.max(30, bpm - 10)); }}>10 BPM下げて準備</button>
      </div>}
      <details className="text-sm text-dim"><summary className="flex min-h-12 cursor-pointer items-center">押さえ方と練習のヒント</summary><p className="py-2 leading-relaxed text-ink">{pair.advice}</p><p>弦番号を図で確認します。○は開放弦、×は弾かない弦です。</p><p>音のON/OFFは設定に従います。タブを離れると一時停止します。</p></details>
    </div>
    <LessonRecording id={'changes:' + slugs.join(',')} title={chords.map(c => c.name).join(' / ')} bpm={bpm} />
    <a className="inline-flex min-h-12 items-center text-sm text-dim underline hover:text-ink" href={`${import.meta.env.BASE_URL}guides/chord-changes/`}>コードチェンジの練習手順を読む</a>
  </section>;
}
