import { useCallback, useEffect, useRef, useState } from 'react';
import { isSoundEnabled } from '../data/audio';
import { recordDrill } from '../data/drillHistory';
import { AttackGate, COUNT_IN, MAX_BPM, MIN_BPM, nextTimingBpm, PASS_BEATS, TIMING_BEATS, TimingRound, type TimingResult } from '../data/timingPractice';
import { useGuitarMic } from '../hooks/useGuitarMic';
import { usePracticeSetting } from '../hooks/usePracticeSetting';

const verdicts = { hit: '合った', early: '早い', late: '遅い', miss: '未検出' };
const button = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink';
const field = 'min-h-12 w-full rounded-lg border border-hair bg-panel px-3 font-mono text-ink';
const tempos = Array.from({ length: MAX_BPM - MIN_BPM + 1 }, (_, index) => MIN_BPM + index);
const compensations = Array.from({ length: 301 }, (_, index) => index);
type Run = { ctx: AudioContext; timer?: number; source?: MediaStreamAudioSourceNode; output?: GainNode; clicks: OscillatorNode[] };

export function TimingPractice() {
  const mic = useGuitarMic();
  const [bpm, setBpm] = usePracticeSetting('timing-bpm', 80, tempos);
  const [compensation, setCompensation] = usePracticeSetting('timing-compensation', 0, compensations);
  const [automatic, setAutomatic] = usePracticeSetting('timing-automatic', false, [false, true]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<TimingResult[]>([]);
  const [beat, setBeat] = useState(-1);
  const [attemptedBpm, setAttemptedBpm] = useState(80);
  const [finished, setFinished] = useState(false);
  const [nextBpm, setNextBpm] = useState<number | null>(null);
  const [problem, setProblem] = useState('');
  const run = useRef<Run | null>(null);
  const stopMic = mic.stop;

  const release = useCallback(() => {
    const current = run.current;
    run.current = null;
    if (!current) return;
    clearInterval(current.timer);
    current.source?.disconnect();
    current.output?.disconnect();
    for (const click of current.clicks) { try { click.stop(); } catch { /* 終了済み */ } }
    void current.ctx.close().catch(() => {});
  }, []);
  const stop = useCallback(() => {
    release();
    stopMic();
    setBusy(false);
  }, [release, stopMic]);

  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    const soundChanged = () => {
      const current = run.current;
      if (current?.output) current.output.gain.setValueAtTime(isSoundEnabled() ? 1 : 0, current.ctx.currentTime);
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', stop);
    window.addEventListener('gft-sound-change', soundChanged);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('gft-sound-change', soundChanged);
      release();
      stopMic();
    };
  }, [release, stop, stopMic]);

  async function begin() {
    if (run.current || document.hidden) return;
    setProblem(''); setResults([]); setFinished(false); setNextBpm(null); setBeat(-1); setBusy(true);
    setAttemptedBpm(bpm);
    let current: Run;
    try {
      current = { ctx: new AudioContext(), clicks: [] };
      run.current = current;
    } catch {
      setBusy(false); setProblem('このブラウザではリズムを解析できません。'); return;
    }
    const resumed = current.ctx.resume().then(() => true, () => false);
    const stream = await mic.start();
    if (run.current !== current) return;
    if (!stream) { stop(); return; }
    try {
      if (!await resumed) throw new Error('AudioContext');
      if (run.current !== current || document.hidden) return;
      const ctx = current.ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      current.source = ctx.createMediaStreamSource(stream);
      current.source.connect(analyser);
      current.output = ctx.createGain();
      current.output.gain.value = isSoundEnabled() ? 1 : 0;
      current.output.connect(ctx.destination);
      const interval = 60 / bpm;
      const startTime = ctx.currentTime + 0.2;
      const round = new TimingRound(bpm, (startTime + COUNT_IN * interval) * 1000);
      const gate = new AttackGate();
      const samples = new Float32Array(analyser.fftSize);
      for (let index = 0; index < COUNT_IN + TIMING_BEATS; index++) {
        const when = startTime + index * interval;
        const click = ctx.createOscillator();
        const gain = ctx.createGain();
        click.frequency.value = index % 4 === 0 ? 1200 : 800;
        gain.gain.setValueAtTime(0.12, when);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);
        click.connect(gain).connect(current.output);
        click.start(when); click.stop(when + 0.04);
        current.clicks.push(click);
      }
      let lastTime = ctx.currentTime;
      current.timer = window.setInterval(() => {
        if (run.current !== current) return;
        if (document.hidden || stream.getAudioTracks().every(track => track.readyState !== 'live') || ctx.state !== 'running') {
          setProblem('練習を中断しました。マイクと音声の状態を確認して再開してください。'); stop(); return;
        }
        const now = ctx.currentTime;
        if (now <= lastTime) return;
        if (now - lastTime > 0.2) {
          setProblem('処理の遅れにより判定を中断しました。もう一度お試しください。'); stop(); return;
        }
        lastTime = now;
        setBeat(Math.floor((now - startTime) / interval));
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
        // 波形窓の中心分とユーザー指定の往復遅延を差し引く。
        const corrected = now * 1000 - compensation - samples.length / ctx.sampleRate * 500;
        const previousCount = round.results.length;
        if (gate.observe(rms, now * 1000)) round.attack(corrected);
        round.expire(corrected);
        if (round.results.length !== previousCount) setResults([...round.results].sort((a, b) => a.beat - b.beat));
        if (!round.finished(corrected)) return;
        const correct = round.results.filter(item => item.verdict === 'hit').length;
        recordDrill({ mode: 'mic', label: 'リズム判定', count: TIMING_BEATS, correct, bpm,
          completed: true, seconds: now - startTime });
        setFinished(true);
        const next = nextTimingBpm(bpm, correct, automatic);
        setBpm(next);
        setNextBpm(automatic && correct >= PASS_BEATS ? next : null);
        stop();
      }, 8);
    } catch {
      if (run.current === current) { setProblem('リズムの解析を開始できません。もう一度お試しください。'); stop(); }
    }
  }

  const correct = results.filter(item => item.verdict === 'hit').length;
  return <section className="space-y-4 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6" aria-label="リズム判定">
    <h2 className="font-semibold text-ink">リズム判定</h2>
    <p className="text-sm text-dim">ヘッドホンを使い、4拍のカウントイン後に1拍ずつ8回弾きます。各拍の前に弦を消音してください。</p>
    {!busy && <fieldset className="grid grid-cols-2 gap-3">
      <label className="space-y-1 text-sm text-dim">テンポ（40〜180 BPM）<input key={bpm} type="number" min={MIN_BPM} max={MAX_BPM} step={1} defaultValue={bpm} className={field}
        onBlur={event => {
          const value = Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(Number(event.target.value)) || MIN_BPM));
          event.target.value = String(value); setBpm(value);
        }} /></label>
      <label className="space-y-1 text-sm text-dim">遅延補正（0〜300 ms）<input key={compensation} type="number" min={0} max={300} step={1} defaultValue={compensation} className={field}
        onBlur={event => {
          const value = Math.max(0, Math.min(300, Math.round(Number(event.target.value)) || 0));
          event.target.value = String(value); setCompensation(value);
        }} /></label>
      <label className="col-span-2 flex min-h-12 items-center gap-3 text-sm text-ink"><input type="checkbox" checked={automatic} onChange={event => setAutomatic(event.target.checked)} />合格したら次回を5 BPM上げる</label>
    </fieldset>}
    <button type="button" className={busy ? button + ' w-full' : 'min-h-12 w-full rounded-lg bg-accent px-3 font-semibold text-bg'} onClick={event => {
      if (busy) { stop(); return; }
      event.currentTarget.closest('section')?.scrollIntoView({ block: 'start' });
      void begin();
    }}>
      {busy ? mic.pending ? '許可待ちを取り消す' : '中断してマイクを停止' : 'マイクでリズム判定を始める'}
    </button>
    <p className="text-sm text-dim">±60 ms以内が正解、8拍中7拍以上で合格。自動テンポアップの上限は180 BPMです。次の開始はボタンを押します。</p>
    <div className="rounded-lg bg-glass p-4 text-center font-mono tabular-nums">
      <p className="text-7xl text-accent">{busy ? beat < 0 ? '—' : beat < COUNT_IN ? COUNT_IN - beat : Math.min(TIMING_BEATS, beat - COUNT_IN + 1) : finished ? attemptedBpm : bpm}</p>
      <p className="mt-2 text-sm text-dim">{busy ? beat < COUNT_IN ? 'カウントイン' : '拍に合わせて弾く' : 'BPM'}</p>
    </div>
    {finished && <p role="status" className="text-ink">{`結果：${attemptedBpm} BPM・${correct}/8拍正解`} · {correct >= PASS_BEATS ? '合格' : '同じテンポで復習'}{nextBpm !== null && <span> · {`次回：${nextBpm} BPM`}</span>}</p>}
    {results.length > 0 && <ol aria-label="拍ごとの判定" className="max-h-48 divide-y divide-hair overflow-y-auto text-sm">
      {results.map(item => <li key={item.beat} className="flex justify-between gap-3 py-2 font-mono tabular-nums"><span>{`第${item.beat}拍`}</span><span className={item.verdict === 'hit' ? 'text-correct' : 'text-wrong'}>{verdicts[item.verdict]}</span><span>{item.offsetMs === null ? '— ms' : (item.offsetMs > 0 ? '+' : '') + item.offsetMs + ' ms'}</span></li>)}
    </ol>}
    {(problem || mic.error) && <p role="alert" className="text-sm text-wrong">{problem || mic.error}</p>}
    <p className="text-sm text-dim">補正値を増やすと検出時刻をその分早めます。まず0 msで試し、毎回一定して遅く出る分だけ補正してください。端末やBluetoothの遅延の揺れは補正できません。</p>
    <p className="text-sm text-dim">音量の立ち上がりによる簡易判定です。周囲の音やスピーカーのクリックも拾うためヘッドホンを推奨します。音声は保存・送信しません。途中の中断は成績に記録しません。</p>
  </section>;
}
