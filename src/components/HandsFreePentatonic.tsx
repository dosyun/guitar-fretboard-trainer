import { useEffect, useReducer, useRef } from 'react';
import { cancelScheduled, getAudioTime, scheduleChord } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { recordDrill } from '../data/drillHistory';
import { pentatonicPositions, pentatonicQuestions } from '../data/pentatonicPractice';
import type { PentatonicPreset } from '../data/pentatonicPractice';

type State = { index: number; phase: 'question' | 'answer' | 'complete'; remaining: number; elapsed: number; paused: boolean };
type Action = { type: 'tick'; milliseconds: number } | { type: 'pause' | 'resume' };
// eslint-disable-next-line react-refresh/only-export-components
export const initialHandsFreeState: State = { index: 0, phase: 'question', remaining: 5000, elapsed: 0, paused: false };

// eslint-disable-next-line react-refresh/only-export-components
export function handsFreeReducer(state: State, action: Action): State {
  if (state.phase === 'complete') return state;
  if (action.type === 'pause') return { ...state, paused: true };
  if (action.type === 'resume') return { ...state, paused: false };
  if (state.paused || action.type !== 'tick' || action.milliseconds <= 0) return state;
  const elapsed = state.elapsed + action.milliseconds;
  // A delayed timer must still give the player time to read the next phase.
  const remaining = state.remaining - Math.min(250, action.milliseconds);
  if (remaining > 0) return { ...state, elapsed, remaining };
  if (state.phase === 'question') return { ...state, elapsed, phase: 'answer', remaining: 3000 };
  if (state.index === 9) return { ...state, elapsed, phase: 'complete', remaining: 0 };
  return { ...state, elapsed, index: state.index + 1, phase: 'question', remaining: 5000 };
}

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg';

export function HandsFreePentatonic({ preset, label, onBack, onClose }: { preset: PentatonicPreset; label: string; onBack: () => void; onClose: () => void }) {
  const [state, dispatch] = useReducer(handsFreeReducer, initialHandsFreeState);
  const recorded = useRef(false);
  const questions = pentatonicQuestions(preset);
  const degree = questions[state.index];
  const answers = pentatonicPositions(preset).filter((cell) => cell.degree === degree);
  const answer = answers[0];

  useEffect(() => {
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const milliseconds = now - previous;
      previous = now;
      if (!document.hidden) dispatch({ type: 'tick', milliseconds });
    }, 100);
    const hide = () => { if (document.hidden) dispatch({ type: 'pause' }); };
    document.addEventListener('visibilitychange', hide);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', hide); };
  }, []);

  useEffect(() => {
    const handles: ScheduledAudio[] = [];
    if (state.phase === 'answer' && !state.paused && !document.hidden) {
      const now = getAudioTime();
      if (now !== null) handles.push(scheduleChord([answer.midi], now + 0.03));
    }
    const hide = () => { if (document.hidden) cancelScheduled(handles); };
    document.addEventListener('visibilitychange', hide);
    return () => { cancelScheduled(handles); document.removeEventListener('visibilitychange', hide); };
  }, [state.phase, state.paused, answer.midi]);

  useEffect(() => {
    if (state.phase !== 'complete' || recorded.current) return;
    recorded.current = true;
    recordDrill({ mode: 'pentatonic', label, count: 10, seconds: state.elapsed / 1000 });
  }, [state.phase, state.elapsed, label]);

  return <section className="mx-auto w-full max-w-3xl space-y-3" aria-label="手を使わずに10問">
    <div className="flex items-center justify-between gap-2"><h1 className="text-base font-semibold text-ink">手を使わずに10問</h1><button type="button" className={secondary} onClick={onClose}>ホームに戻る</button></div>
    <div className="rounded-2xl border border-hair border-t-case-edge bg-surface p-3 space-y-3">
      <p className="text-sm text-ink">{label}</p>
      {state.phase === 'complete' ? <>
        <h2 className="text-base text-ink">10問の実機練習が終わりました</h2>
        <p className="font-mono text-3xl text-accent">{`${Math.round(state.elapsed / 1000)} 秒`}</p>
        <p className="text-sm text-dim">10問と練習時間を保存しました。マイクによる採点は行いません。</p>
      </> : <>
        <div className="rounded-lg bg-glass p-3" aria-live="polite">
          <p className="text-xs text-dim">{`問題 ${state.index + 1} / 10`}</p>
          <p className="font-mono text-7xl text-accent">{degree}</p>
          <p className="text-sm text-ink">{state.paused ? '停止中です。再開を押すと続きから進みます。' : state.phase === 'question' ? `ギターで弾いてください。${Math.ceil(state.remaining / 1000)} 秒後に答えを表示します。` : '答えの位置を確かめてください。'}</p>
        </div>
        {state.phase === 'answer' && <div role="status" className="text-sm text-ink"><p className="font-mono text-3xl">{answer.note}</p><p>{answers.map((cell) => `${6 - cell.string}弦${cell.fret}F`).join(' / ')}</p><p className="text-xs text-dim">表示した位置のどれでも確認できます。試聴は先頭の位置です。</p></div>}
        <button type="button" className={primary} onClick={() => dispatch({ type: state.paused ? 'resume' : 'pause' })}>{state.paused ? '再開' : '一時停止'}</button>
      </>}
      <button type="button" className={secondary} onClick={onBack}>{state.phase === 'complete' ? '見本に戻る' : '中断して見本へ'}</button>
    </div>
    <p className="text-sm text-dim">5秒で弾く位置を探し、3秒で答えを確認します。画面を離れると停止し、手動で再開します。音がOFFの場合も答えの位置は表示します。</p>
  </section>;
}
