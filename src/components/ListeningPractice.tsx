import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, scheduleChord, setSoundEnabled } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { useDrillSetting } from '../hooks/useDrillSetting';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { recordDrill } from '../data/drillHistory';
import { advanceListeningRun, answerListeningRun, listeningChoices, listeningQuestions, listeningStimulus, startListeningRun } from '../data/listeningPractice';
import type { ListeningMode, ListeningQuestion, ListeningRun } from '../data/listeningPractice';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function ListeningPractice({ onClose }: { onClose: () => void }) {
  const [modeIndex, setModeIndex] = useDrillSetting('listening-mode', 0, 1);
  const mode: ListeningMode = modeIndex === 1 ? 'progression' : 'chord';
  const [stage, setStage] = useState<'preview' | 'quiz' | 'result'>('preview');
  const [run, setRun] = useState<ListeningRun | null>(null);
  const [automatic, setAutomatic] = usePracticeSetting('listening-automatic', false, [false, true]);
  const [sound, setSound] = useState(isSoundEnabled);
  const [heard, setHeard] = useState(false);
  const [notice, setNotice] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [playingUntil, setPlayingUntil] = useState(0);
  const handles = useRef<ScheduledAudio[]>([]);
  const nextButton = useRef<HTMLButtonElement>(null);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const nextLocked = useRef(false);
  const active = useRef(false);
  const clock = useRef({ elapsed: 0, started: null as number | null });
  const choices = listeningChoices(mode);
  const question = run?.questions[run.index];
  const correctChoice = choices.find((choice) => choice.id === question?.answer);
  const label = mode === 'chord' ? '和音の種類' : '和音進行';

  function stopAudio() {
    cancelScheduled(handles.current);
    handles.current.length = 0;
  }

  function pauseClock() {
    if (clock.current.started !== null) {
      clock.current.elapsed += performance.now() - clock.current.started;
      clock.current.started = null;
    }
  }

  useEffect(() => {
    const updateSound = () => {
      const enabled = isSoundEnabled();
      setSound(enabled);
      if (!enabled) { stopAudio(); setHeard(false); }
    };
    const visibility = () => {
      if (document.hidden) { stopAudio(); pauseClock(); setHeard(false); }
      else if (active.current) clock.current.started = performance.now();
    };
    window.addEventListener('gft-sound-change', updateSound);
    document.addEventListener('visibilitychange', visibility);
    const scheduled = handles.current;
    return () => {
      cancelScheduled(scheduled);
      window.removeEventListener('gft-sound-change', updateSound);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  function play(item: ListeningQuestion): boolean {
    stopAudio();
    if (!isSoundEnabled() || document.hidden) return false;
    const now = getAudioTime();
    if (now === null) {
      setNotice('音を再生できませんでした。再生ボタンでもう一度試してください。');
      return false;
    }
    if (mode === 'progression') handles.current.push(scheduleChord([item.root, item.root + 4, item.root + 7], now + 0.05));
    const lead = mode === 'progression' ? 2.2 : 0;
    handles.current.push(...listeningStimulus(mode, item).map((chord, index) => scheduleChord(chord, now + 0.05 + lead + index * 1.7)));
    setPlayingUntil(performance.now() + (mode === 'progression' ? 8900 : 1600));
    setNotice('');
    return true;
  }

  function start(review = false) {
    const questions = review && run ? run.missed : listeningQuestions(mode);
    if (!questions.length) return;
    setRun(startListeningRun(questions));
    setStage('quiz');
    active.current = true;
    setSeconds(0);
    finished.current = false;
    nextLocked.current = false;
    clock.current = { elapsed: 0, started: document.hidden ? null : performance.now() };
    setHeard(play(questions[0]));
  }

  function preview() {
    stopAudio();
    pauseClock();
    setStage('preview');
    active.current = false;
    setRun(null);
    setHeard(false);
    setNotice('');
  }

  function answer(id: string) {
    if (stage !== 'quiz' || !heard || !sound || !run || run.picked !== null) return;
    stopAudio();
    setPlayingUntil(0);
    setRun((current) => current ? answerListeningRun(current, id) : current);
  }

  function next() {
    if (!run || run.picked === null || finished.current || nextLocked.current) return;
    nextLocked.current = true;
    stopAudio();
    if (run.index + 1 === run.questions.length) {
      finished.current = true;
      active.current = false;
      pauseClock();
      const elapsed = clock.current.elapsed / 1000;
      setSeconds(elapsed);
      recordDrill({ mode: 'listening', label, count: run.questions.length, correct: run.correct, seconds: elapsed });
      setStage('result');
    } else {
      const nextRun = advanceListeningRun(run);
      setRun(nextRun);
      setHeard(play(nextRun.questions[nextRun.index]));
    }
  }

  useEffect(() => {
    nextLocked.current = false;
    if (stage === 'quiz' && run?.picked === null) firstChoice.current?.focus();
    else if (stage === 'quiz' && !automatic) nextButton.current?.focus();
  }, [run?.index, run?.picked, stage, automatic]);

  useEffect(() => {
    if (!automatic || stage !== 'quiz' || !run || run.picked === null) return;
    const timer = window.setTimeout(next, Math.max(1600, playingUntil - performance.now() + 250));
    return () => window.clearTimeout(timer);
    // The timer follows the committed first answer and cancels on mode/stage changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automatic, stage, run, playingUntil]);

  return <section className="mx-auto w-full max-w-3xl space-y-2" aria-label="和音と進行の耳トレ">
    <div className="flex items-center justify-between gap-2">
      <h1 className="text-base font-semibold text-ink">和音と進行の耳トレ</h1>
      <button type="button" className={secondary} onClick={() => { stopAudio(); onClose(); }}>ホームに戻る</button>
    </div>
    <div className="rounded-2xl border border-hair border-t-case-edge bg-surface p-2 space-y-2">
      <details key={stage}>
        <summary className="cursor-pointer text-sm text-ink">{label}</summary>
        <label className="block text-sm text-ink">練習の種類
          <select className={`${secondary} w-full`} value={mode} onChange={(event) => { preview(); setModeIndex(event.target.value === 'progression' ? 1 : 0); }}>
            <option value="chord">和音の種類</option><option value="progression">和音進行</option>
          </select>
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={automatic} onChange={(event) => setAutomatic(event.target.checked)} />回答後に自動で次へ</label>
        {stage === 'quiz' && <button type="button" className={secondary} onClick={preview}>見本に戻る</button>}
      </details>
      {!sound && <div className="space-y-2"><p className="text-sm text-dim">音が OFF です。音を ON にしてから練習します。</p><button type="button" className={secondary} onClick={() => setSoundEnabled(true)}>音をONにする</button></div>}
      {stage === 'preview' ? <>
        <p className="text-sm text-ink">{mode === 'chord' ? '5種類の和音を聴き比べてから、音だけで答えます。' : '基準の和音を1つ聴いたあと、4つの和音を同じ間隔で再生します。和音の移り変わりを答えます。'}</p>
        <div className="grid grid-cols-2 gap-2">
          {choices.map((choice) => <button type="button" key={choice.id} className={secondary} disabled={!sound} onClick={() => play({ answer: choice.id, root: 48 })}>{choice.label} ▶</button>)}
        </div>
        {mode === 'progression' && <p className="text-xs text-dim">見本はキーCです。I=C、IV=F、V=G、vi=Am。大文字はメジャー、小文字はマイナーです。</p>}
        <button type="button" className={`${primary} w-full`} disabled={!sound} onClick={() => start()}>音だけで10問</button>
      </> : stage === 'result' && run ? <div className="space-y-3" role="status">
        <h2 className="text-base font-semibold text-ink">練習が終わりました</h2>
        <p className="font-mono text-3xl tabular-nums text-accent">{run.correct} / {run.questions.length}</p>
        <p className="text-sm text-dim">{`初答の正解数 / 問題数。練習時間 ${Math.round(seconds)} 秒。`}</p>
        <p className="text-sm text-dim">完走した結果を練習履歴に保存しました。</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={!sound} onClick={() => start()}>もう10問</button>
          {run.missed.length > 0 && <button type="button" className={secondary} disabled={!sound} onClick={() => start(true)}>間違えた問題だけ復習</button>}
          <button type="button" className={secondary} onClick={preview}>見本に戻る</button>
        </div>
      </div> : run && question ? <>
        <div className="flex items-center justify-between gap-2 rounded-lg bg-glass px-2">
          <span className="font-mono text-3xl tabular-nums text-accent">{run.index + 1} / {run.questions.length}</span>
          <button type="button" className={secondary} disabled={!sound} onClick={() => setHeard(play(question))}>もう一度聴く</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {choices.map((choice, index) => <button type="button" key={choice.id} ref={index === 0 ? firstChoice : undefined} disabled={!sound || !heard || run.picked !== null}
            className={`${secondary} ${run.picked !== null && choice.id === question.answer ? 'border-correct text-correct' : run.picked === choice.id ? 'border-wrong text-wrong' : ''}`}
            onClick={() => answer(choice.id)}>{choice.label}</button>)}
        </div>
        {run.picked !== null && correctChoice ? <>
          <p role="status" className={`text-sm ${run.picked === question.answer ? 'text-correct' : 'text-wrong'}`}>{run.picked === question.answer ? '正解です。' : `正解は ${correctChoice.label} です。`}</p>
          <button type="button" ref={nextButton} className={`${primary} w-full`} onClick={next}>{run.index + 1 === run.questions.length ? '結果を見る' : '次の問題'}</button>
          <p className="text-xs text-ink">{correctChoice.explanation}</p>
        </> : <p className="text-xs text-dim">{heard ? '聴こえた和音や進行を選んでください。' : '再生ボタンを押してから回答してください。'}</p>}
      </> : null}
      {notice && <p role="status" className="text-sm text-wrong">{notice}</p>}
    </div>
    <p className="text-xs text-dim">見本はキーC。問題はキーC、D、F、Gで出題します。完走した初答の成績と練習時間を端末内に保存します。</p>
  </section>;
}
