import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import type { GoalPlan } from '../data/goalProgress';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, scheduleClick } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { recordDrill } from '../data/drillHistory';
import { PhraseTransport } from '../data/phrasePractice';
import { TECHNIQUES, readTechniqueAchievements, saveTechniqueAchievement, techniqueIndex, techniqueMidi } from '../data/techniques';
import { LessonRecording, MicPracticeLink } from './LessonRecording';
import { useDrillSetting } from '../hooks/useDrillSetting';

const CourseCriterion = lazy(() => import('./CourseCriterion').then(m => ({ default: m.CourseCriterion })));
const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function TechniquePractice({ initialPreset, onClose, onSelect, originPlan, leftHanded = false }: { originPlan?: { plan: GoalPlan; day?: number }; initialPreset?: string; onSelect?: (id: string) => void; onClose: () => void; leftHanded?: boolean }) {
  const [index, setIndex] = useDrillSetting('technique-preset', 0, TECHNIQUES.length - 1, techniqueIndex(initialPreset));
  const [storedBpm, setStoredBpm] = useDrillSetting('technique-bpm', 60, 140);
  const bpm = Math.max(40, storedBpm);
  const [repeatOption, setRepeat] = useDrillSetting('technique-repeat', 1, 1);
  const [exampleOption, setExample] = useDrillSetting('technique-example', 1, 1);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [sound, setSound] = useState(isSoundEnabled);
  const [saved, setSaved] = useState('');
  const [achievements, setAchievements] = useState(readTechniqueAchievements);
  const [storageError, setStorageError] = useState(false);
  const exercise = TECHNIQUES[index];
  const note = exercise.notes[step];
  const selected = useRef(exercise);
  const tempo = useRef(bpm);
  const repeat = useRef(!!repeatOption);
  const example = useRef(!!exampleOption);
  const transport = useRef<PhraseTransport | null>(null);
  const handles = useRef<ScheduledAudio[]>([]);
  const beat = step % 4;
  const bar = Math.floor(step / 4);

  function stopAudio() { cancelScheduled(handles.current); handles.current.length = 0; }
  useEffect(() => {
    const audio = handles.current;
    const stop = () => { cancelScheduled(audio); audio.length = 0; };
    const engine = new PhraseTransport({
      step(next) {
        setStep(next); stop();
        const time = getAudioTime();
        if (time === null) return;
        audio.push(scheduleClick(time, next % 4 === 0));
        if (example.current) audio.push(scheduleChord([techniqueMidi(selected.current.notes[next])], time, Math.min(.7, 55 / tempo.current), .5));
      },
      record(count, seconds, completed) {
        recordDrill({ mode: 'techniques', label: selected.current.title, count, seconds, bpm: tempo.current, completed });
        setSaved(completed ? '16拍を完走しました。練習履歴に保存しました。' : '途中までの練習を中断として履歴に保存しました。');
      },
      stopped() { stop(); setPlaying(false); },
    }, tempo.current);
    engine.repeat = repeat.current;
    transport.current = engine;
    const pause = () => { engine.pause(); stop(); setPlaying(false); };
    const hidden = () => { if (document.hidden) pause(); };
    const soundChanged = () => { stop(); setSound(isSoundEnabled()); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', pause);
    window.addEventListener('gft-sound-change', soundChanged);
    return () => {
      engine.reset(); stop(); transport.current = null;
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('gft-sound-change', soundChanged);
    };
  }, []);

  function reset() { transport.current?.reset(); stopAudio(); setPlaying(false); setStep(0); }
  function select(next: number) {
    reset(); selected.current = TECHNIQUES[next]; setIndex(next); onSelect?.(selected.current.id); setSaved('');
  }
  function toggle() {
    const engine = transport.current;
    if (!engine) return;
    if (engine.running) { engine.pause(); stopAudio(); setPlaying(false); }
    else { engine.start(); setPlaying(true); setSaved(''); }
  }
  function rate() {
    const achieved = !achievements[exercise.id];
    if (saveTechniqueAchievement(exercise.id, achieved)) { setAchievements(readTechniqueAchievements()); setStorageError(false); }
    else setStorageError(true);
  }

  return <section className="mx-auto w-full max-w-3xl space-y-3" aria-label="テクニック実践">
    <header className="flex items-center justify-between gap-3"><h1 className="text-xl font-semibold text-ink">テクニック実践</h1><button type="button" className={secondary} onClick={() => { reset(); onClose(); }}>ホームに戻る</button></header>
    <div className="technique-deck grid min-w-0 gap-2 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6">
      <label className="flex min-w-0 items-center gap-2 text-sm text-ink"><span>奏法</span><select value={index} onChange={(event) => select(Number(event.target.value))} className="min-h-12 min-w-0 flex-1 rounded-lg border border-hair bg-panel px-2">{TECHNIQUES.map((item, i) => <option value={i} key={item.id}>{item.title}</option>)}</select></label>
      <div className="flex items-center justify-between gap-2 rounded-lg bg-glass px-3 py-2 font-mono tabular-nums"><span className="text-xl text-accent">{`${6 - note.string}弦 ${note.fret}F ${note.mark}`}</span><span className="text-xs text-dim">{`指${note.finger} · ${step + 1}/16拍`}</span></div>
      <div aria-label="6弦のTAB譜" className="grid grid-cols-[2rem_repeat(4,minmax(0,1fr))] rounded-lg bg-glass p-2 font-mono text-sm tabular-nums">
        <span className="text-xs text-dim">TAB</span>{[0,1,2,3].map((i) => <span key={i} className="text-center text-xs text-dim">{bar * 4 + i + 1}</span>)}
        {[5,4,3,2,1,0].map((string) => <div className="contents" key={string}><span className="text-dim">{['E','A','D','G','B','e'][string]}</span>{exercise.notes.slice(bar * 4, bar * 4 + 4).map((item, i) => <span key={i} aria-current={beat === i ? 'step' : undefined} className={`border-t border-hair text-center ${beat === i ? 'bg-accent-soft text-accent' : 'text-ink'}`}>{item.string === string ? `${item.fret}${item.mark}` : '—'}</span>)}</div>)}
      </div>
      <div className="grid grid-cols-2 gap-2"><button type="button" className={primary} onClick={toggle}>{playing ? '一時停止' : '開始・再開'}</button><button type="button" className={secondary} onClick={reset}>終了・先頭へ</button></div>
      <label className="flex min-h-12 items-center gap-3 text-sm text-ink"><span className="shrink-0 font-mono">{`${bpm} BPM`}</span><input type="range" min="40" max="140" value={bpm} aria-label="テンポ" className="min-h-12 min-w-0 flex-1 accent-[var(--accent)]" onChange={(event) => { const value = Number(event.target.value); tempo.current = value; transport.current?.setTempo(value); setStoredBpm(value); }} /></label>
      <div className="flex flex-wrap gap-x-4 text-sm text-ink"><label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={!!repeatOption} onChange={(event) => { repeat.current = event.target.checked; setRepeat(Number(event.target.checked)); if (transport.current) transport.current.repeat = event.target.checked; }} />16拍を反復</label><label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={!!exampleOption} onChange={(event) => { stopAudio(); example.current = event.target.checked; setExample(Number(event.target.checked)); }} />見本音</label></div>
      {!sound && <p role="status" className="text-xs text-dim">音はOFFです。設定でONにするとクリックと見本音が鳴ります。</p>}
      {saved && <p role="status" className="text-xs text-correct">{saved}</p>}
    </div>
    <p className="text-sm text-ink">{exercise.action}</p>
    {(exercise.id === 'bend' || exercise.id === 'vibrato') && <MicPracticeLink mode={exercise.id} />}
    <LessonRecording id={'techniques:' + exercise.id} title={exercise.title} bpm={bpm} />
    <details className="border-t border-hair py-2 text-sm text-ink"><summary className="min-h-12 cursor-pointer py-3">動作のコツ・奏法記号</summary><div className="space-y-3 pb-3"><p>{exercise.tip}</p><p>{exercise.symbols}</p><p>{exercise.correction}</p><p className="text-dim">指番号1・2・3・4は人差指・中指・薬指・小指です。押弦側の手を指します。</p><p className="text-dim">TABは上が1弦、下が6弦。左利きでもTABの上下と時間の向きは同じです。</p>{leftHanded && <p className="text-dim">左利き設定です。押弦は右手、ピッキングは左手で行います。</p>}</div></details>
    {originPlan?.day && <Suspense fallback={null}><CourseCriterion plan={originPlan.plan} day={originPlan.day} technique={exercise.id} /></Suspense>}
    <div className="space-y-2 border-t border-hair pt-3"><h2 className="text-sm font-semibold text-ink">奏法単独の達成基準・自己評価</h2><p className="text-sm text-ink">{exercise.criterion}</p><button type="button" className={secondary} aria-pressed={!!achievements[exercise.id]} onClick={rate}>{achievements[exercise.id] ? '達成済み・取り消す' : '基準を満たした・達成にする'}</button><p className="text-xs text-dim">自己評価は奏法ごとに端末へ保存します。録音・演奏の自動採点は行いません。</p>{storageError && <p role="status" className="text-sm text-wrong">自己評価を保存できませんでした。端末の保存設定を確認してください。</p>}</div>
    <p className="text-xs text-dim">クリックは1拍ごと、見本は単音の音程とタイミングの目安です。チョーキングは目標音、ビブラートは元の音を鳴らします。滑らかな音程変化や指の動作は再現しません。</p>
    <p className="text-xs text-dim">画面を離れると一時停止します。再開は手動です。完走・中断の履歴は再生した拍数と時間で、演奏の上達判定とは別です。</p>
  </section>;
}
