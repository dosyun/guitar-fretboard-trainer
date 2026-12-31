import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, scheduleClick } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { ACCOMPANIMENT_EXERCISES, accompanimentChord, accompanimentIndex, accompanimentMidi } from '../data/accompaniment';
import { recordDrill } from '../data/drillHistory';
import { PhraseTransport } from '../data/phrasePractice';
import { LessonRecording } from './LessonRecording';
import { useDrillSetting } from '../hooks/useDrillSetting';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';
const achievedKey = 'gft-accompaniment-achieved-v1';
function readAchieved() {
  try { const value = Number(localStorage.getItem(achievedKey) ?? 0); return Number.isInteger(value) && value >= 0 && value <= 127 ? value : 0; } catch { return 0; }
}

export function AccompanimentPractice({ initialPreset, onSelect, onClose }: { initialPreset?: string; onSelect: (preset: string) => void; onClose: () => void }) {
  const [index, setIndex] = useDrillSetting('accompaniment-preset', 0, 6, accompanimentIndex(initialPreset));
  const [storedBpm, setBpm] = useDrillSetting('accompaniment-bpm', 60, 140);
  const bpm = Math.max(40, storedBpm);
  const [repeat, setRepeat] = useDrillSetting('accompaniment-repeat', 1, 1);
  const [example, setExample] = useDrillSetting('accompaniment-example', 1, 1);
  const [capo, setCapo] = useDrillSetting('accompaniment-capo', 2, 7);
  const [achieved, setAchieved] = useState(readAchieved);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);
  const [sound, setSound] = useState(isSoundEnabled);
  const [message, setMessage] = useState('');
  const exercise = ACCOMPANIMENT_EXERCISES[index];
  const offset = exercise.id === 'capo' ? capo : 0;
  const selected = useRef(exercise);
  const tempo = useRef(bpm);
  const options = useRef({ repeat, example, offset });
  const live = useRef<HTMLDivElement>(null);
  const handles = useRef<ScheduledAudio[]>([]);
  const engine = useRef<PhraseTransport | null>(null);
  const active = exercise.steps[step];
  const pageStart = Math.floor(step / 8) * 8;

  function silence() { cancelScheduled(handles.current); handles.current.length = 0; }
  useEffect(() => {
    const audio = handles.current;
    const stop = () => { cancelScheduled(audio); audio.length = 0; };
    const transport = new PhraseTransport({
      step(next) {
        if (next === 0) stop();
        setStep(next);
        const time = getAudioTime();
        if (time === null) return;
        const item = selected.current;
        if (next % item.subdivision === 0) audio.push(scheduleClick(time, next % (4 * item.subdivision) === 0));
        const event = item.steps[next];
        if (options.current.example && event.notes.length) audio.push(scheduleChord(event.notes.map(note => accompanimentMidi(note, options.current.offset)), time, event.length * 60 / tempo.current / item.subdivision, .55));
      },
      record(count, seconds, completed) {
        recordDrill({ mode:'accompaniment', label:selected.current.title, count, seconds, bpm:tempo.current, completed });
        setMessage(completed ? '16区画の再生を完了し、履歴に保存しました。' : '途中までの再生を中断として履歴に保存しました。');
      },
      stopped() { stop(); setPlaying(false); },
    }, tempo.current * selected.current.subdivision);
    transport.repeat = !!options.current.repeat;
    engine.current = transport;
    const hidden = () => { if (document.hidden) { transport.reset(); stop(); setPlaying(false); setStep(0); } };
    const leave = () => { transport.reset(); stop(); setPlaying(false); setStep(0); };
    const soundChange = () => { stop(); setSound(isSoundEnabled()); };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leave);
    window.addEventListener('gft-sound-change', soundChange);
    return () => { transport.reset(); stop(); engine.current = null; document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', leave); window.removeEventListener('gft-sound-change', soundChange); };
  }, []);

  function reset() { engine.current?.reset(); silence(); setPlaying(false); setStep(0); }
  function select(next: number) {
    reset(); selected.current = ACCOMPANIMENT_EXERCISES[next];
    options.current.offset = selected.current.id === 'capo' ? capo : 0;
    engine.current?.setTempo(bpm * selected.current.subdivision);
    setIndex(next); setMessage(''); onSelect(selected.current.id);
  }
  function toggle() {
    if (!engine.current) return;
    if (engine.current.running) { reset(); } else {
      live.current?.scrollIntoView({ block: 'center' });
      engine.current.start(); setPlaying(true); setMessage('');
    }
  }
  function assess() {
    const next = achieved ^ (1 << index);
    setAchieved(next);
    try { localStorage.setItem(achievedKey, String(next)); setMessage('自己評価を保存しました。'); }
    catch { setMessage('自己評価を保存できませんでした。'); }
  }

  return <section className="mx-auto w-full max-w-3xl space-y-3" aria-label="伴奏実践">
    <header className="flex items-center justify-between gap-3"><h1 className="text-xl font-semibold text-ink">伴奏実践</h1><button type="button" className={secondary} onClick={() => { reset(); onClose(); }}>ホームに戻る</button></header>
    <div className="grid min-w-0 gap-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6">
      <label className="flex min-w-0 items-center gap-2 text-sm text-ink">課題<select className="min-h-12 min-w-0 flex-1 rounded-lg border border-hair bg-panel px-2" value={index} onChange={e => select(Number(e.target.value))}>{ACCOMPANIMENT_EXERCISES.map((item,i) => <option key={item.id} value={i}>{item.title}</option>)}</select></label>
      {exercise.id === 'capo' && <><label className="flex items-center gap-2 text-sm text-ink">カポのフレット<select className={secondary} value={capo} onChange={e => { reset(); const value = Number(e.target.value); options.current.offset = value; setCapo(value); }}>{Array.from({length:8},(_,i) => <option key={i} value={i}>{i}F</option>)}</select></label><p className="text-sm text-ink">{`押さえる形 C / 実音 ${accompanimentChord(capo)} / カポ ${capo}F`}</p><p className="font-mono text-sm text-dim">{`6→1: x ${3 + capo} ${2 + capo} ${capo} ${1 + capo} ${capo}`}</p></>}
      <div ref={live} className="accompaniment-live grid min-w-0 gap-2 scroll-mb-16">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-glass px-3 py-2 font-mono tabular-nums"><span className="text-xl text-accent">{active.mark}</span><span className="text-sm text-ink">{exercise.shape}</span><span className="text-xs text-dim">{`${step + 1}/16区画 · ${exercise.subdivision === 4 ? '16分' : '8分'}`}</span></div>
      <div className="accompaniment-tab overflow-x-auto rounded-lg bg-glass p-2" role="region" aria-label="伴奏のTABとリズム" tabIndex={0}>
        <table className="w-full table-fixed border-collapse text-center font-mono text-xs tabular-nums"><thead><tr><th className="w-8 font-normal text-dim">TAB</th>{exercise.steps.slice(pageStart,pageStart+8).map((_,i) => <th className="font-normal text-dim" key={i}>{`${Math.floor(((pageStart+i) / exercise.subdivision) % 4)+1}${exercise.subdivision===4 ? ['','e','&','a'][(pageStart+i)%4] : (i%2 ? '&':'')}`}</th>)}</tr></thead><tbody>
          {[5,4,3,2,1,0].map(string => <tr key={string}><th className="font-normal text-dim">{6-string}</th>{exercise.steps.slice(pageStart,pageStart+8).map((item,i) => <td key={i} aria-current={pageStart+i === step ? 'step':undefined} className={`h-6 sm:h-8 border-t border-hair ${pageStart+i===step ? 'bg-accent-soft text-accent':'text-ink'}`}>{item.notes.find(note => note.string===string)?.fret ?? (item.mark==='x' && string>=3 ? 'x':item.mark==='—' && string>0 ? '—':'·')}</td>)}</tr>)}
          <tr><th className="font-normal text-dim">奏法</th>{exercise.steps.slice(pageStart,pageStart+8).map((item,i) => <td className="h-6 sm:h-8 border-t border-hair text-ink" key={i}>{item.mark}</td>)}</tr>
        </tbody></table>
      </div>
      <div className="grid grid-cols-2 gap-2"><button type="button" className={primary} onClick={toggle}>{playing ? '停止・履歴に保存':'見本と練習を開始'}</button><button type="button" className={secondary} onClick={reset}>終了・先頭へ</button></div>
      <label className="flex min-h-12 items-center gap-3 text-sm text-ink"><span className="shrink-0 font-mono">{`${bpm} BPM`}</span><input type="range" min="40" max="140" value={bpm} aria-label="テンポ" className="min-h-12 min-w-0 flex-1 accent-[var(--accent)]" onChange={e => { reset(); const value=Number(e.target.value); tempo.current=value; engine.current?.setTempo(value * exercise.subdivision); setBpm(value); }} /></label>
      <div className="flex flex-wrap gap-x-4 text-sm text-ink"><label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={!!repeat} onChange={e => { const value=Number(e.target.checked); options.current.repeat=value; setRepeat(value); if (engine.current) engine.current.repeat=!!value; }}/>反復</label><label className="flex min-h-12 items-center gap-2"><input type="checkbox" checked={!!example} onChange={e => { silence(); const value=Number(e.target.checked); options.current.example=value; setExample(value); }}/>見本音</label></div>
      </div>
      <p className="text-xs text-dim">TABは上が1弦、下が6弦。数字はフレット、·は弾かない弦、xは消音打音、—は弾き直さず保持。↓はダウン、↑はアップです。</p>
      {!sound && <p role="status" className="text-xs text-dim">音はOFFです。設定でONにするとクリックと見本音が鳴ります。</p>}
      {message && <p role="status" className="text-xs text-ink">{message}</p>}
    </div>
    <p className="text-sm text-ink">{exercise.procedure}</p>
    <LessonRecording id={'accompaniment:' + exercise.id + ':' + offset}
      title={exercise.id === 'capo' ? exercise.title + ' · ' + offset + 'F' : exercise.title} bpm={bpm} />
    <details className="border-t border-hair text-sm text-ink"><summary className="min-h-12 cursor-pointer py-3">押弦と動作のコツ</summary><div className="space-y-3 pb-3"><p>{exercise.tip}</p><p>押弦の指番号は1が人差指、2が中指、3が薬指、4が小指。0は開放弦です。p・i・m・aは弾く側の指を指します。</p><p className="font-mono">{[...new Map(exercise.steps.flatMap(item=>item.notes).map(note=>[`${note.string}-${note.fret}`,note])).values()].map(note => `${6-note.string}弦${note.fret}F: 指${note.finger}`).join(' / ')}</p></div></details>
    <div className="space-y-2 border-t border-hair pt-3 text-sm text-ink"><h2 className="font-semibold">段階練習</h2><ol className="list-decimal space-y-2 pl-6"><li>40 BPMで弦と動作を1区画ずつ確認します。</li><li>見本音をONにし、指定テンポで止まらず1周弾きます。</li><li>見本音をOFFにし、クリックだけで達成基準を確認します。</li></ol></div>
    <div className="space-y-2 border-t border-hair pt-3 text-sm text-ink"><h2 className="font-semibold">達成基準・自己評価</h2><p>{exercise.criterion}</p><button type="button" className={secondary} aria-pressed={!!(achieved & (1<<index))} onClick={assess}>{achieved & (1<<index) ? '達成済み・取り消す':'基準を満たした・達成にする'}</button></div>
    <p className="text-xs text-dim">クリックは四分音符です。見本は音程とタイミングの目安で、消音打音は無音です。合成音は自然に減衰するため、実際のギターでは保持区間を押さえ続けます。</p>
    <p className="text-xs text-dim">画面を離れると停止します。履歴は再生した区画数と実測時間です。演奏の正確さは自己評価します。</p>
  </section>;
}
