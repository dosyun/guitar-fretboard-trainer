import { useEffect, useRef, useState } from 'react';
import { detectGuitarPitch, midiLabel } from '../data/guitarPitch';
import { LAB_SCALES, measureVibrato, PitchTrace, ScaleFollower, type LabMode, type PitchPoint } from '../data/pitchLab';
import { recordDrill } from '../data/drillHistory';
import { useGuitarMic } from '../hooks/useGuitarMic';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { t } from '../i18n';

const primary = 'min-h-12 w-full rounded-lg bg-accent px-3 font-semibold text-bg';
const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink';
const titles = { bend: 'チョーキング測定', vibrato: 'ビブラート測定', scale: 'スケール実演' };
type Reading = { points: PitchPoint[]; cents: number | null; base: number | null; index: number; vibrato: ReturnType<typeof measureVibrato> };
const empty: Reading = { points: [], cents: null, base: null, index: 0, vibrato: null };

export function PitchLab({ mode }: { mode: LabMode }) {
  return <LabPanel key={mode} mode={mode} />;
}

function TraceGraph({ points, target }: { points: PitchPoint[]; target: number | null }) {
  const end = points.at(-1)?.time ?? 6000;
  const start = Math.max(0, end - 6000);
  const y = (cents: number) => 150 - (cents + 100) / 400 * 140;
  let path = '';
  let connected = false;
  points.forEach(p => {
    if (p.cents === null) { connected = false; return; }
    path += `${connected ? 'L' : 'M'}${((p.time - start) / 6000 * 580 + 10).toFixed(1)},${y(p.cents).toFixed(1)} `;
    connected = true;
  });
  return <div className="rounded-lg bg-glass p-3">
    <div className="flex gap-2">
    <div aria-hidden="true" className="flex flex-col justify-between py-1 font-mono text-xs tabular-nums text-dim">{[300, 200, 100, 0, -100].map(c => <span key={c}>{c}</span>)}</div>
    <svg role="img" aria-label={t('直近6秒の音程推移。縦軸は基準音からのセント差。')} viewBox="0 0 600 160" className="min-w-0 flex-1 text-dim">
      {[-100, 0, 100, 200, 300].map(c => <g key={c}>
        <line x1="10" x2="590" y1={y(c)} y2={y(c)} stroke="currentColor" strokeOpacity=".25" />
      </g>)}
      {target !== null && <line x1="10" x2="590" y1={y(target)} y2={y(target)} className="text-correct" stroke="currentColor" strokeDasharray="5 5" />}
      <path d={path} fill="none" stroke="currentColor" strokeWidth="2" className="text-accent" />
    </svg>
    </div>
    <div aria-hidden="true" className="mt-2 flex justify-between font-mono text-xs text-dim"><span>cent / −6 s</span><span>0 s</span></div>
  </div>;
}

function LabPanel({ mode }: { mode: LabMode }) {
  const mic = useGuitarMic();
  const stop = mic.stop;
  const [bendTarget, setBendTarget] = usePracticeSetting<number>('mic-bend-target', 100, [100, 200]);
  const [scaleIndex, setScaleIndex] = usePracticeSetting<number>('mic-scale-index', 0, [0, 1]);
  const [reading, setReading] = useState<Reading>(empty);
  const [completed, setCompleted] = useState(false);
  const [problem, setProblem] = useState('');
  const [input, setInput] = useState<AnalyserNode | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const started = useRef(0);
  const busy = mic.active || mic.pending;
  const scale = LAB_SCALES[scaleIndex];
  const note = scale.notes[reading.index];

  function release() {
    const ctx = audio.current;
    audio.current = null;
    if (ctx) void ctx.close().catch(() => {});
  }

  useEffect(() => {
    const hide = () => { if (document.hidden) { stop(); release(); } };
    const leave = () => { stop(); release(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      release();
    };
  }, [stop]);
  useEffect(() => { if (!busy) release(); }, [busy]);

  async function begin() {
    if (audio.current) return;
    setReading(empty);
    setCompleted(false);
    setProblem('');
    setInput(null);
    let ctx: AudioContext;
    try { ctx = new AudioContext(); }
    catch { setProblem(t('このブラウザでは音程を解析できません。')); return; }
    audio.current = ctx;
    const resumed = ctx.resume().then(() => true, () => false);
    const stream = await mic.start();
    if (!stream || audio.current !== ctx) {
      if (audio.current === ctx) release();
      return;
    }
    try {
      if (!await resumed) throw new Error('AudioContext');
      if (audio.current !== ctx || document.hidden) return;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = ctx.sampleRate > 60000 ? 8192 : 4096;
      ctx.createMediaStreamSource(stream).connect(analyser);
      started.current = performance.now();
      setInput(analyser);
    } catch {
      if (audio.current === ctx) {
        stop(); release();
        setProblem(t('音程の解析を開始できません。もう一度お試しください。'));
      }
    }
  }

  useEffect(() => {
    if (!mic.active || !input) return;
    const samples = new Float32Array(input.fftSize);
    const trace = new PitchTrace();
    const follower = new ScaleFollower(scale.notes);
    let lastTime = input.context.currentTime;
    let done = false;
    const timer = window.setInterval(() => {
      if (done || document.hidden || input.context.state !== 'running') return;
      const time = input.context.currentTime;
      if (time <= lastTime) return;
      lastTime = time;
      input.getFloatTimeDomainData(samples);
      const hz = detectGuitarPitch(samples, input.context.sampleRate);
      const observed = trace.observe(hz, time * 1000, bendTarget);
      follower.observe(hz, time * 1000);
      const vibrato = mode === 'vibrato' ? measureVibrato(trace.points) : null;
      setReading({ points: trace.points, cents: observed.cents, base: trace.base, index: follower.index, vibrato });
      if (mode === 'bend' ? observed.held : mode === 'vibrato' ? !!vibrato : follower.complete) {
        done = true;
        setCompleted(true);
        recordDrill({ mode: 'mic', label: t(titles[mode]), count: mode === 'scale' ? scale.notes.length : 1,
          completed: true, seconds: (performance.now() - started.current) / 1000 });
        stop(); release();
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [mic.active, input, mode, bendTarget, scale, stop]);

  return <section aria-label={t(titles[mode])} className="space-y-3 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6">
    <h2 className="font-semibold text-ink">{t(titles[mode])}</h2>
    <p className="text-sm leading-relaxed text-ink">{t(mode === 'bend'
      ? '最初に1音を安定させ、基準音を確定します。その音から目標まで上げ、±25セント以内で0.5秒保ちます。'
      : mode === 'vibrato' ? '最初に1音を安定させてから、音程を周期的に揺らします。連続した3周期以上から振れ幅と周期を測ります。'
        : '標準チューニングで、表示された音を順番に1音ずつ伸ばします。各音を±25セント以内で安定させます。')}</p>
    {mode === 'bend' && <div className="flex gap-2" role="group" aria-label={t('チョーキングの目標')}>
      {[100, 200].map(c => <button key={c} className={secondary + ' aria-pressed:border-accent aria-pressed:text-accent'} aria-pressed={c === bendTarget} disabled={busy} onClick={() => { setBendTarget(c); setReading(empty); setCompleted(false); }}>{t(c === 100 ? '半音 · 100 cent' : '全音 · 200 cent')}</button>)}
    </div>}
    <button type="button" className={(busy ? secondary + ' w-full' : primary) + ' scroll-mt-3'} onClick={event => {
      if (busy) { stop(); release(); return; }
      event.currentTarget.scrollIntoView({ block: 'start' });
      void begin();
    }}>
      {t(mic.pending ? '許可待ちを取り消す' : busy ? 'マイクを停止' : completed ? 'もう一度測定する' : 'マイクで測定を始める')}
    </button>
    {mode === 'bend' && <p className="text-sm text-dim">{t('音を止めたり音程が飛んだ場合は、基準音まで戻してから連続して上げ直してください。')}</p>}
    {mode === 'scale' && <>
      <label className="block text-sm text-ink">{t('演奏するスケール')}
        <select className={secondary + ' mt-2 w-full'} value={scaleIndex} disabled={busy} onChange={e => { setScaleIndex(Number(e.target.value)); setReading(empty); setCompleted(false); }}>
          {LAB_SCALES.map((s, i) => <option value={i} key={s.name}>{t(s.name)}</option>)}
        </select>
      </label>
      <div className="rounded-lg bg-glass p-3 text-center font-mono tabular-nums">
        <p className="text-sm text-dim">{t('{0} / {1}音', Math.min(reading.index + 1, scale.notes.length), scale.notes.length)}</p>
        <p className="text-7xl text-accent">{note ? midiLabel(note.midi) : '✓'}</p>
        <p className="text-sm text-ink">{note ? t('位置の例：{0}弦 {1}F', 6 - note.string, note.fret) : t('順番どおりの音を確認しました')}</p>
      </div>
    </>}
    {mode !== 'scale' && <div className="rounded-lg bg-glass p-3 text-center font-mono tabular-nums">
      <p className="text-xs text-dim">{t('基準音からの差')}</p>
      <p className="text-7xl text-accent">{reading.cents === null ? '—' : Math.round(reading.cents)}<span className="text-sm text-dim"> cent</span></p>
      <p className="text-sm text-dim">{reading.base ? t('基準音 {0} Hz', reading.base.toFixed(1)) : t('最初の安定した音を待っています')}</p>
    </div>}
    {mode !== 'scale' && <TraceGraph points={reading.points} target={mode === 'bend' ? bendTarget : null} />}
    {mode === 'vibrato' && <p className="font-mono text-sm text-ink">{reading.vibrato
      ? t('振れ幅 {0} cent / 周期 {1} ms / {2} Hz', Math.round(reading.vibrato.width), Math.round(reading.vibrato.period), reading.vibrato.hz.toFixed(1))
      : t('振れ幅・周期：連続した揺れを測定中')}</p>}
    <p role="status" className={completed ? 'text-sm text-correct' : 'text-sm text-dim'}>{t(completed ? '条件を確認し、練習履歴に記録しました。' : busy ? 'マイク使用中。ほかの弦を消音してください。' : '開始ボタンを押すとマイクの許可を求めます。')}</p>
    {(mic.error || problem) && <p role="alert" className="text-sm text-wrong">{mic.error || problem}</p>}
    <p className="text-xs leading-relaxed text-dim">{t('音声は端末内だけで処理し、保存・送信しません。非表示や画面の移動でマイクを停止します。')}</p>
    <p className="text-xs leading-relaxed text-dim">{t(mode === 'scale'
      ? '判定するのは実音と順序だけです。弦・指の位置や演奏テンポ、音色は評価しません。'
      : '単音の音程だけを測定します。無音・ノイズ・急な音飛びは測定を区切ります。技法や音色の上手さを評価するものではありません。')}</p>
    {mode === 'vibrato' && <p className="text-xs text-dim">{t('測定条件：振れ幅20〜150セント、2〜7 Hz、周期のばらつき25%以内。振れ幅は上下10%を除いた差です。')}</p>}
  </section>;
}
