import { MicPracticeLink } from './LessonRecording';
import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, playMidi, scheduleChord } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { BOARD } from '../data/boardPalette';
import { recordDrill } from '../data/drillHistory';
import { useDrillSetting } from '../hooks/useDrillSetting';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { HandsFreePentatonic } from './HandsFreePentatonic';
import { adjacentPentatonicPreset, isPentatonicAnswer, PENTATONIC_PRESETS, pentatonicCell, pentatonicMoveSource, pentatonicPositions, pentatonicQuestions, pentatonicReviewQuestions, pentatonicScaleMidi } from '../data/pentatonicPractice';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function PentatonicPractice({ onClose, onPhrases, leftHanded = false }: { onClose: () => void; onPhrases?: () => void; leftHanded?: boolean }) {
  const [presetIndex, setPresetIndex] = useDrillSetting('pentatonic-position', 0, PENTATONIC_PRESETS.length - 1);
  const [stage, setStage] = useState<'preview' | 'quiz' | 'result'>('preview');
  const [savedMoving, setMoving] = usePracticeSetting('pentatonic-moving', false, [false, true]);
  const moving = savedMoving && Boolean(PENTATONIC_PRESETS[presetIndex].position);
  const [automatic, setAutomatic] = usePracticeSetting('pentatonic-automatic', false, [false, true]);
  const [handsFree, setHandsFree] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const [question, setQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(false);
  const [missedDegrees, setMissedDegrees] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [selected, setSelected] = useState('');
  const [sound, setSound] = useState(isSoundEnabled);
  const [seconds, setSeconds] = useState(0);
  const handles = useRef<ScheduledAudio[]>([]);
  const firstCell = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const answerLocked = useRef(false);
  const finished = useRef(false);
  const clock = useRef({ elapsed: 0, started: null as number | null });
  const preset = PENTATONIC_PRESETS[presetIndex];
  const destination = moving ? adjacentPentatonicPreset(preset) : null;
  const board = destination ?? preset;
  const target = questions[question];
  const source = moving && target ? pentatonicMoveSource(preset, target) : null;
  const positions = pentatonicPositions(board);
  const notes = board.degrees.map((degree) => positions.find((cell) => cell.degree === degree)!.note).join(' ');
  const rootNote = positions.find((cell) => cell.degree === 'R')!.note;
  const frets = Array.from({ length: (board.lastFret ?? board.firstFret + 3) - board.firstFret + 1 }, (_, i) => board.firstFret + i);
  if (leftHanded) frets.reverse();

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
    const updateSound = () => setSound(isSoundEnabled());
    const pauseWhenHidden = () => {
      if (document.hidden) { stopAudio(); pauseClock(); }
      else if (stage === 'quiz') clock.current.started = performance.now();
    };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    window.addEventListener('gft-sound-change', updateSound);
    const scheduled = handles.current;
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      window.removeEventListener('gft-sound-change', updateSound);
      cancelScheduled(scheduled);
    };
  }, [stage]);

  useEffect(() => { if (solved && !automatic) nextButton.current?.focus(); }, [solved, automatic]);
  useEffect(() => { if (stage === 'quiz') firstCell.current?.focus(); }, [stage, question]);

  function hearScale() {
    stopAudio();
    const now = getAudioTime();
    if (now === null) return;
    handles.current.push(...pentatonicScaleMidi(board).map((midi, index) => scheduleChord([midi], now + index * 0.35)));
  }

  function reset(nextStage: 'preview' | 'quiz', review = false) {
    stopAudio();
    pauseClock();
    const nextQuestions = review ? pentatonicReviewQuestions(preset, missedDegrees) : pentatonicQuestions(preset);
    setQuestions(nextQuestions);
    setStage(nextStage);
    setQuestion(0);
    setScore(0);
    setMissed(false);
    setMissedDegrees([]);
    setSolved(false);
    setFeedback('');
    setSelected('');
    setSeconds(0);
    answerLocked.current = false;
    finished.current = false;
    clock.current = { elapsed: 0, started: nextStage === 'quiz' && !document.hidden ? performance.now() : null };
  }

  function answer(string: number, fret: number) {
    if (stage === 'result' || answerLocked.current) return;
    stopAudio();
    const cell = pentatonicCell(board, string, fret);
    playMidi(cell.midi);
    setSelected(`${string}:${fret}`);
    if (stage === 'preview') {
      setFeedback(cell.degree ? `${cell.note} は ${cell.degree} です。` : `${cell.note} はこの形の外の音です。`);
      return;
    }
    if (isPentatonicAnswer(board, target, string, fret)) {
      answerLocked.current = true;
      setSolved(true);
      if (!missed) setScore((value) => value + 1);
      setFeedback(`正解です。${cell.note} は ${target} です。`);
    } else {
      setMissed(true);
      setMissedDegrees((current) => current.includes(target) ? current : [...current, target]);
      setFeedback(cell.degree ? `${cell.note} は ${cell.degree} です。別の場所を探してください。` : `${cell.note} はこの形の外の音です。`);
    }
  }

  function next() {
    stopAudio();
    if (finished.current || !answerLocked.current) return;
    if (question + 1 === questions.length) {
      finished.current = true;
      pauseClock();
      const elapsed = clock.current.elapsed / 1000;
      setSeconds(elapsed);
      recordDrill({ mode: 'pentatonic', label: moving ? `${preset.label} / ${board.label}` : preset.label, count: questions.length, correct: score, seconds: elapsed });
      setStage('result');
    } else {
      setQuestion((value) => value + 1);
      answerLocked.current = false;
    }
    setSolved(false);
    setMissed(false);
    setSelected('');
    setFeedback('');
  }

  useEffect(() => {
    if (!automatic || !solved || stage !== 'quiz') return;
    const timer = window.setTimeout(next, 650);
    return () => window.clearTimeout(timer);
    // next reads the score committed with the successful answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automatic, solved, stage, question, score]);

  if (handsFree) return <HandsFreePentatonic preset={board} label={board.label} onBack={() => setHandsFree(false)} onClose={onClose} />;

  return (
    <section className="mx-auto w-full max-w-3xl space-y-2" aria-label="ペンタトニック実践練習">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-semibold text-ink">ペンタトニック実践練習</h1>
        <button type="button" className={secondary} onClick={() => { stopAudio(); onClose(); }}>ホームに戻る</button>
      </div>
      <div className="pentatonic-deck rounded-2xl border border-hair border-t-case-edge bg-surface p-2 space-y-2">
        <details key={`${stage}-${presetIndex}-${moving}`}>
          <summary className="cursor-pointer text-sm text-ink">{preset.label}{moving ? ' / 隣の形へ移動' : ' / 度数を探す'}</summary>
          <label className="block text-sm text-ink">練習する位置
            <select className={`${secondary} w-full`} value={presetIndex} onChange={(event) => { setPresetIndex(Number(event.target.value)); setMoving(false); reset('preview'); }}>
              {PENTATONIC_PRESETS.map((item, index) => <option key={item.id} value={index}>{item.label}</option>)}
            </select>
          </label>
          <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={moving} disabled={!preset.position} onChange={(event) => { setMoving(event.target.checked); reset('preview'); }} />隣の形で同じ音を探す（Aマイナー）</label>
          <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={automatic} onChange={(event) => setAutomatic(event.target.checked)} />正解後に自動で次へ</label>
        </details>
        {stage === 'result' ? (
          <div className="space-y-3" role="status">
            <h2 className="text-base font-semibold text-ink">練習が終わりました</h2>
            <p className="font-mono text-3xl tabular-nums text-accent">{score} / {questions.length}</p>
            <p className="text-sm text-dim">{`初答の正解数 / 問題数。練習時間 ${Math.round(seconds)} 秒。`}</p>
            <p className="text-sm text-dim">完走した結果を練習履歴に保存しました。</p>
            <p className="text-sm text-ink">{missedDegrees.length ? `復習する度数: ${missedDegrees.join(' / ')}` : 'すべて初答で正解です。'}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} onClick={() => reset('quiz')}>同じ位置でもう10問</button>
              {missedDegrees.length > 0 && <button type="button" className={secondary} onClick={() => reset('quiz', true)}>間違えた度数だけ復習</button>}
              <button type="button" className={secondary} onClick={() => reset('preview')}>見本に戻る</button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-glass px-2 py-1" aria-live="polite">
              <div className="flex items-center gap-2"><span className="text-xs text-dim">{stage === 'preview' ? 'ルート' : '探す度数'}</span><span className="font-mono text-3xl text-accent">{stage === 'preview' ? rootNote : target}</span></div>
              <p className="text-xs text-ink">{stage === 'preview' ? notes : `問題 ${question + 1} / ${questions.length}`}</p>
            </div>
            {moving && <p className="text-xs text-ink">{source && stage === 'quiz' ? `元: ${6 - source.string}弦${source.fret}F ${source.note}。同じ音名を探す。` : `移動先: ${board.label}`}</p>}
            <div className="pentatonic-board rounded-lg bg-glass p-1">
              <table className="w-full table-fixed border-collapse text-center text-sm text-ink" aria-label="1弦が上、6弦が下の指板">
                <thead><tr><th className="w-6 text-xs font-normal text-dim" scope="col">弦</th>{frets.map((fret) => <th key={fret} scope="col" className="font-mono font-normal text-dim">{fret}F</th>)}</tr></thead>
                <tbody>{[5, 4, 3, 2, 1, 0].map((string) => <tr key={string}>
                  <th scope="row" className="text-xs font-normal text-dim">{6 - string}</th>
                  {frets.map((fret) => {
                    const cell = pentatonicCell(board, string, fret);
                    const active = selected === `${string}:${fret}`;
                    const revealed = stage === 'preview' || (active && solved);
                    return <td key={fret} className="border-x border-hair p-0" style={{ backgroundColor: BOARD.board }}>
                      <button type="button" ref={string === 5 && fret === frets[0] ? firstCell : undefined} disabled={solved} onClick={() => answer(string, fret)}
                        aria-label={`${6 - string}弦${fret}フレット` + (revealed && cell.degree ? ` ${cell.note} ${cell.degree}` : '')}
                        className={`relative flex h-11 w-full items-center justify-center border-b border-hair focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default ${active ? (solved ? 'bg-correct text-bg' : 'bg-panel text-ink') : 'text-ink'}`}>
                        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t" style={{ borderColor: BOARD.string }} />
                        <span className={`relative rounded px-1 font-mono text-xs ${revealed && cell.degree ? (cell.degree === 'R' && !solved ? 'bg-accent text-bg' : 'bg-panel text-ink') : 'bg-glass text-dim'}`}>
                          {revealed && cell.degree ? <>{cell.note} {cell.degree}</> : '·'}
                        </span>
                      </button>
                    </td>;
                  })}
                </tr>)}</tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              {stage === 'preview' ? <>
                <button type="button" className={primary} onClick={() => reset('quiz')}>見本を隠して10問</button>
                <button type="button" className={secondary} onClick={hearScale} disabled={!sound}>音階を聴く</button>
              </> : <>
                {solved && <button type="button" ref={nextButton} className={primary} onClick={next}>{question + 1 === questions.length ? '結果を見る' : '次の問題'}</button>}
                {source && <button type="button" className={secondary} disabled={!sound} onClick={() => { stopAudio(); playMidi(source.midi); }}>移動元を聴く</button>}
                <button type="button" className={secondary} onClick={() => reset('preview')}>見本に戻る</button>
              </>}
            </div>
            <p role="status" aria-live="polite" className={`text-xs ${solved ? 'text-correct' : missed ? 'text-wrong' : 'text-dim'}`}>{feedback || (stage === 'preview' ? 'タップで試聴。R はルートです。' : '指定の度数をタップ。Tab と Enter でも回答できます。')}</p>
          </>
        )}
      </div>
      {stage === 'preview' && <div className="space-y-2">
        <button type="button" className={secondary} onClick={() => { stopAudio(); setHandsFree(true); }}>手を使わずに10問</button>
        <p className="text-xs text-dim">ギターを両手で弾く練習です。5秒後に答えを表示して試聴し、自動で次へ進みます。</p>
        <MicPracticeLink mode="scale" />
        {onPhrases && <button type="button" className={secondary} onClick={() => { stopAudio(); onPhrases(); }}>TAB譜でフレーズを練習</button>}
      </div>}
      {!sound && <p className="text-xs text-dim">音が OFF です。音を聴くには設定で ON にしてください。</p>}
      {stage === 'preview' && <p className="text-sm text-dim">{board.comparison}</p>}
      <a href="/fretboard/guides/pentatonic/" className="inline-flex min-h-12 items-center text-sm text-dim underline hover:text-ink">ペンタトニックの練習手順を読む</a>
    </section>
  );
}
