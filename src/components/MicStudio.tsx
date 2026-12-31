import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { getMidiAt } from '../data/fretboard';
import { describePitch, detectGuitarPitch, midiLabel } from '../data/guitarPitch';
import { ANSWER_CENTS, NOTE_COUNT, noteRound, PitchGate, TUNE_CENTS } from '../data/playedNotes';
import { recordDrill } from '../data/drillHistory';
import { useGuitarMic } from '../hooks/useGuitarMic';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { CourseOrigin } from './courseOrigin';
import { TakeRecorder } from './TakeRecorder';
import { MIC_MODES, micMode } from '../data/micModes';

const PitchLab = lazy(() => import('./PitchLab').then(m => ({ default: m.PitchLab })));
const TimingPractice = lazy(() => import('./TimingPractice').then(m => ({ default: m.TimingPractice })));
const strings = Array.from({ length: 6 }, (_, i) => getMidiAt(i, 0));
const primary = 'min-h-12 w-full rounded-lg bg-accent px-3 font-semibold text-bg';
const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink';
const switchStyle = 'min-h-12 rounded-lg border border-hair bg-panel px-1 text-ink aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent';
const toggle = switchStyle + ' text-sm';

export function MicStudio({ preset, onSelect, onClose }: {
  preset?: string;
  onSelect: (mode: string) => void;
  onClose: () => void;
}) {
  const origin = useContext(CourseOrigin);
  const mode = micMode(preset).id;
  return <section aria-labelledby="studio-title" className="mx-auto w-full max-w-3xl space-y-3">
    <header className="flex items-center justify-between gap-2">
      <h1 id="studio-title" className="text-xl font-semibold text-ink">マイク練習</h1>
      <button type="button" onClick={onClose} className={secondary}>ホームに戻る</button>
    </header>
    <nav aria-label="マイクの使い方" className="space-y-1.5">
      {[MIC_MODES.slice(0, 3), MIC_MODES.slice(3)].map((group, i) =>
        <div key={i} className={i ? 'grid grid-cols-2 gap-1.5 sm:grid-cols-4' : 'grid grid-cols-3 gap-1.5'}>
          {group.map(({ id, label }) => <button key={id} type="button" aria-pressed={mode === id} className={i ? switchStyle + ' text-xs sm:text-sm' : toggle}
            onClick={() => onSelect(id)}>{label}</button>)}
        </div>)}
    </nav>
    <Suspense key={mode} fallback={<p role="status" className="text-sm text-dim">読み込み中…</p>}>
      {mode === 'record' ? <TakeRecorder courseDay={origin} /> : mode === 'timing' ? <TimingPractice /> :
        mode === 'bend' || mode === 'vibrato' || mode === 'scale' ? <PitchLab mode={mode} /> :
        <PitchPanel quiz={mode === 'play'} />}
    </Suspense>
    {(mode === 'record' || mode === 'play' || mode === 'tuner') &&
      <p className="text-xs leading-relaxed text-dim">音声はこの端末で処理し、外部には送りません。画面を離れるとマイクは停止します。</p>}
  </section>;
}

function Meter({ hz, target }: { hz: number | null; target?: number }) {
  const pitch = hz ? describePitch(hz, target) : null;
  const cents = pitch?.cents ?? 0;
  const tuned = Math.abs(cents) <= TUNE_CENTS;
  const offset = Math.max(-50, Math.min(50, cents));
  return <div className="pitch-display space-y-3 rounded-lg bg-glass px-4 py-3">
    <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
      <span className="text-6xl leading-none text-accent sm:text-7xl">{pitch?.name ?? '—'}</span>
      <div className="text-right">
        <div className="text-sm text-dim">{hz ? hz.toFixed(1) + ' Hz' : '— Hz'}</div>
        <div className={pitch && tuned ? 'text-correct' : 'text-ink'}>{pitch ? (cents > 0 ? '+' : '') + cents : '—'} cent</div>
      </div>
    </div>
    <div className="relative flex h-6 items-center justify-between" aria-hidden="true">
      {Array.from({ length: 21 }, (_, i) =>
        <span key={i} className={i === 10 ? 'h-6 w-0.5 bg-correct' : i % 5 ? 'h-2 w-px bg-case-edge' : 'h-4 w-px bg-dim'} />)}
      {pitch && <span className={'absolute h-6 w-1 -translate-x-1/2 ' + (tuned ? 'bg-correct' : 'bg-accent')}
        style={{ left: 50 + offset + '%' }} />}
    </div>
    <div className="flex justify-between text-xs text-dim"><span>低い</span>
      <span className={pitch && tuned ? 'font-semibold text-correct' : 'text-ink'}>
        {!pitch ? '基準 A4 = 440 Hz' : tuned ? '合っています' : Math.abs(cents) > 100 ? '弦を確認してください' : cents < 0 ? '音を上げる' : '音を下げる'}
      </span><span>高い</span>
    </div>
  </div>;
}

type Round = ReturnType<typeof noteRound>;
type Answer = { correct: boolean; heard: string; hz: number };

function PitchPanel({ quiz }: { quiz: boolean }) {
  const mic = useGuitarMic();
  const [target, setTarget] = usePracticeSetting<number>('mic-target', 0, [0, ...strings]);
  const [maxFret, setMaxFret] = usePracticeSetting<number>('mic-fret', 5, [0, 5, 12]);
  const [questions, setQuestions] = useState<Round>([]);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [index, setIndex] = useState(0);
  const [hint, setHint] = useState(false);
  const [hz, setHz] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const audio = useRef<AudioContext | null>(null);
  const [input, setInput] = useState<AnalyserNode>();
  const started = useRef(0);
  const question = questions[index];
  const answer = answers[index];
  const finished = answers.length === NOTE_COUNT;
  const correct = answers.filter(a => a.correct).length;
  const listening = mic.active && !!input;
  const busy = mic.active || mic.pending;
  const stop = mic.stop;

  function release() {
    const ctx = audio.current;
    audio.current = null;
    if (ctx) void ctx.close().catch(() => {});
  }
  useEffect(() => () => release(), []);
  useEffect(() => {
    if (!busy) release();
  }, [busy]);

  async function begin() {
    setHz(null);
    setProblem('');
    setInput(undefined);
    setAnswers([]);
    setIndex(0);
    setHint(false);
    if (quiz) setQuestions(noteRound(maxFret));
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      setProblem('このブラウザでは音程を解析できません。');
      return;
    }
    audio.current = ctx;
    // Unlock audio in the original user gesture, before waiting for permission.
    const resumed = ctx.resume().then(() => true, () => false);
    const stream = await mic.start();
    if (!stream || audio.current !== ctx) {
      if (audio.current === ctx) release();
      return;
    }
    try {
      if (!await resumed) throw new Error('AudioContext');
      if (audio.current !== ctx) return;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = ctx.sampleRate > 60000 ? 8192 : 4096;
      ctx.createMediaStreamSource(stream).connect(analyser);
      started.current = performance.now();
      setInput(analyser);
    } catch {
      if (audio.current === ctx) {
        stop();
        release();
        setProblem('音程の解析を開始できません。もう一度お試しください。');
      }
    }
  }

  useEffect(() => {
    if (!mic.active || !input || answer || (quiz && !question)) return;
    const samples = new Float32Array(input.fftSize);
    const gate = new PitchGate(answers.at(-1)?.hz);
    let committed = false;
    let lastAudioTime = input.context.currentTime;
    const timer = window.setInterval(() => {
      if (committed || document.hidden || input.context.state !== 'running') return;
      const time = input.context.currentTime;
      if (time <= lastAudioTime) return;
      lastAudioTime = time;
      input.getFloatTimeDomainData(samples);
      const detected = detectGuitarPitch(samples, input.context.sampleRate);
      const stable = gate.observe(detected, time * 1000);
      setHz(stable);
      if (!quiz || !stable) return;
      const pitch = describePitch(stable, question.midi);
      const next = [...answers, { correct: Math.abs(pitch.cents) <= ANSWER_CENTS, heard: pitch.name, hz: stable }];
      committed = true;
      setAnswers(next);
      if (next.length === NOTE_COUNT) {
        stop();
        recordDrill({ mode: 'mic', label: 'ギターで弾いて回答', count: next.length,
          correct: next.filter(a => a.correct).length, seconds: (performance.now() - started.current) / 1000 });
      }
    }, 65);
    return () => clearInterval(timer);
  }, [mic.active, input, answer, answers, quiz, question, stop]);

  return <div className="pitch-panel space-y-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5">
    {quiz ? <>
      {!busy && !finished && <div className="space-y-2">
        <h2 className="font-semibold text-ink">ギターで弾いて回答</h2>
        <p className="text-sm leading-relaxed text-ink">指定の弦でお題の音を探し、1音ずつ伸ばします。安定した音を自動で判定します。</p>
        <div role="group" aria-label="出題範囲" className="grid grid-cols-3 gap-2">
          {[0, 5, 12].map(fret => <button key={fret} className={toggle} aria-pressed={fret === maxFret}
            onClick={() => setMaxFret(fret)}>{fret ? '0–' + fret + 'F' : '開放弦'}</button>)}
        </div>
      </div>}
      {question && (busy || finished) && <div className="pitch-display space-y-2 rounded-lg bg-glass p-4">
        <div className="flex justify-between text-sm text-dim"><span>{`第${index + 1}問 / 10`}</span><span>{`${correct}問正解`}</span></div>
        <div className="flex items-center justify-center gap-5 font-mono tabular-nums">
          <span className="text-xl text-ink">{`${6 - question.string}弦`}</span>
          <span className="text-6xl text-accent">{midiLabel(question.midi)}</span>
        </div>
        <p className="text-center text-sm text-ink">{hint || answer ? `正解の位置は${6 - question.string}弦${question.fret}フレット` : 'この音を弾いてください'}</p>
        {answer && <div role="status" className="text-center text-sm">
          <p className={answer.correct ? 'text-correct' : 'text-wrong'}>{answer.correct ? '正解' : 'もう一度確認'}</p>
          <p className="mt-1 font-mono text-ink">{`検出音 ${answer.heard}`} · {hz ? describePitch(hz, question.midi).cents : 0} cent</p>
        </div>}
        {finished && <h2 className="border-t border-hair pt-3 text-center font-semibold text-ink">{`終了 · 10問中${correct}問正解`}</h2>}
      </div>}
    </> : <>
      <Meter hz={listening ? hz : null} target={target || undefined} />
      <div className="flex items-center justify-between gap-2 text-sm">
        <h2 className="text-ink">標準チューニング</h2>
        <button className={toggle + ' px-4'} aria-pressed={target === 0} onClick={() => setTarget(0)}>自動</button>
      </div>
      <div role="group" aria-label="合わせる弦" className="grid grid-cols-6 gap-1">
        {strings.map((midi, i) => <button key={midi} aria-pressed={target === midi} className={toggle + ' font-mono'}
          onClick={() => setTarget(midi)}><span className="block text-xs">{`${6-i}弦`}</span>{midiLabel(midi)}</button>)}
      </div>
    </>}
    {busy && quiz && question && !finished && <button className={answer ? primary : secondary + ' w-full'}
      disabled={!listening} onClick={() => {
        if (!answer) { setHint(!hint); return; }
        setHint(false); setIndex(index + 1); setHz(null);
      }}>{answer ? '音を止めて次の問題へ' : hint ? '位置を隠す' : 'ヒントを見る'}</button>}
    <button className={busy ? secondary + ' w-full' : primary} onClick={busy ? () => { stop(); release(); } : begin}>
      {mic.pending ? '許可待ちを取り消す' : busy ? 'マイクを停止' : quiz ? finished ? 'もう10問に挑戦' : 'マイクで10問を始める' : 'マイクで音を合わせる'}
    </button>
    {(mic.error || problem) && <p role="alert" className="text-sm text-wrong">{mic.error || problem}</p>}
    {busy && <p className="text-center text-sm text-dim">{mic.pending ? 'ブラウザでマイクの使用を許可してください。' :
      answer ? 'マイク使用中。次の問題まで判定を休みます。' : 'マイク使用中。ほかの弦を消音して1音だけ弾きます。'}</p>}
    <p className="text-sm leading-relaxed text-dim">{quiz ?
      '標準チューニングで、目標音の±25セント以内が正解です。弦や指の位置は識別しません。10問終えると結果を成績に記録します。' :
      '自動では最も近い音に合わせます。弦を選ぶと、その開放弦との差を表示します。中央の±5セントが目安です。'}</p>
  </div>;
}
