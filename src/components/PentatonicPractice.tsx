import { useEffect, useRef, useState } from 'react';
import { cancelScheduled, getAudioTime, isSoundEnabled, playMidi, scheduleChord } from '../data/audio';
import type { ScheduledAudio } from '../data/audio';
import { BOARD } from '../data/boardPalette';
import { isPentatonicAnswer, PENTATONIC_PRESETS, pentatonicCell, pentatonicPositions, pentatonicQuestions, pentatonicScaleMidi } from '../data/pentatonicPractice';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const primary = 'min-h-12 rounded-lg bg-accent px-3 py-3 text-sm font-semibold text-bg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink';

export function PentatonicPractice({ onClose }: { onClose: () => void }) {
  const [presetIndex, setPresetIndex] = useState(0);
  const [stage, setStage] = useState<'preview' | 'quiz' | 'result'>('preview');
  const [question, setQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(false);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [selected, setSelected] = useState('');
  const [sound, setSound] = useState(isSoundEnabled);
  const handles = useRef<ScheduledAudio[]>([]);
  const nextButton = useRef<HTMLButtonElement>(null);
  const firstCell = useRef<HTMLButtonElement>(null);
  const preset = PENTATONIC_PRESETS[presetIndex];
  const questions = pentatonicQuestions(preset);
  const target = questions[question];
  const positions = pentatonicPositions(preset);
  const notes = preset.degrees.map((degree) => positions.find((cell) => cell.degree === degree)!.note).join(' ');
  const rootNote = positions.find((cell) => cell.degree === 'R')!.note;
  const frets = Array.from({ length: 4 }, (_, i) => preset.firstFret + i);

  function stopAudio() {
    cancelScheduled(handles.current);
    handles.current.length = 0;
  }

  useEffect(() => {
    const updateSound = () => setSound(isSoundEnabled());
    const pauseWhenHidden = () => { if (document.hidden) stopAudio(); };
    document.addEventListener('visibilitychange', pauseWhenHidden);
    window.addEventListener('gft-sound-change', updateSound);
    const scheduled = handles.current;
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      window.removeEventListener('gft-sound-change', updateSound);
      cancelScheduled(scheduled);
    };
  }, []);

  useEffect(() => { if (solved) nextButton.current?.focus(); }, [solved]);
  useEffect(() => { if (stage === 'quiz') firstCell.current?.focus(); }, [stage, question]);

  function hearScale() {
    stopAudio();
    const now = getAudioTime();
    if (now === null) return;
    handles.current.push(...pentatonicScaleMidi(preset).map((midi, index) => scheduleChord([midi], now + index * 0.35)));
  }

  function reset(nextStage: 'preview' | 'quiz') {
    stopAudio();
    setStage(nextStage);
    setQuestion(0);
    setScore(0);
    setMissed(false);
    setSolved(false);
    setFeedback('');
    setSelected('');
  }

  function answer(string: number, fret: number) {
    if (stage === 'result' || solved) return;
    stopAudio();
    const cell = pentatonicCell(preset, string, fret);
    playMidi(cell.midi);
    setSelected(`${string}:${fret}`);
    if (stage === 'preview') {
      setFeedback(cell.degree ? `${cell.note} は ${cell.degree} です。` : `${cell.note} はこのペンタトニックの外の音です。`);
      return;
    }
    if (isPentatonicAnswer(preset, target, string, fret)) {
      setSolved(true);
      if (!missed) setScore((value) => value + 1);
      setFeedback(`正解です。${cell.note} は ${target} です。`);
    } else {
      setMissed(true);
      setFeedback(cell.degree ? `${cell.note} は ${cell.degree} です。別の場所を探してください。` : `${cell.note} はこのペンタトニックの外の音です。別の場所を探してください。`);
    }
  }

  function next() {
    stopAudio();
    if (question + 1 === questions.length) setStage('result');
    else setQuestion((value) => value + 1);
    setSolved(false);
    setMissed(false);
    setSelected('');
    setFeedback('');
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-2" aria-label="ペンタトニック実践練習">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-ink">ペンタトニック実践練習</h1>
        <button type="button" className={secondary} onClick={() => { stopAudio(); onClose(); }}>ホームに戻る</button>
      </div>
      <div className="rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-6 space-y-2">
        <label className="flex flex-wrap items-center gap-3 text-sm text-ink">
          練習する位置
          <select className={`${secondary} max-w-full`} value={presetIndex} onChange={(event) => { setPresetIndex(Number(event.target.value)); reset('preview'); }}>
            {PENTATONIC_PRESETS.map((item, index) => <option key={item.id} value={index}>{item.label}</option>)}
          </select>
        </label>
        {stage === 'result' ? (
          <div className="space-y-4" role="status">
            <h2 className="text-base font-semibold text-ink">10問の練習が終わりました</h2>
            <p className="font-mono text-3xl tabular-nums text-accent">{score} / 10</p>
            <p className="text-sm text-dim">最初のタップで正解した数です。間違えた問題も、正しい音を見つけるまで練習しました。</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className={primary} onClick={() => reset('quiz')}>同じ位置でもう10問</button>
              <button type="button" className={secondary} onClick={() => reset('preview')}>見本に戻る</button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-glass p-2" aria-live="polite">
              <div>
                <p className="text-xs text-dim">{stage === 'preview' ? 'ルート' : '探す度数'}</p>
                <p className="font-mono text-3xl text-accent">{stage === 'preview' ? rootNote : target}</p>
              </div>
              {stage === 'preview' ? <div className="text-sm text-ink"><p className="font-mono">{notes}</p><p className="text-xs text-dim">R はルート（基準の音）です</p></div> : <p className="text-sm text-ink">{`問題 ${question + 1} / 10`}</p>}
            </div>
            {stage === 'quiz' && <p className="text-sm text-ink">{`${target} の音を1つ選んでください。同じ度数なら、どの弦でも正解です。`}</p>}
            <div className="rounded-lg bg-glass p-2">
              <table className="w-full table-fixed border-collapse text-center text-sm text-ink" aria-label="1弦が上、6弦が下の指板">
                <thead><tr><th className="w-8 text-xs font-normal text-dim" scope="col">弦</th>{frets.map((fret) => <th key={fret} scope="col" className="font-mono font-normal text-dim py-2">{fret}F</th>)}</tr></thead>
                <tbody>{[5, 4, 3, 2, 1, 0].map((string) => <tr key={string}>
                  <th scope="row" className="text-xs font-normal text-dim">{6 - string}</th>
                  {frets.map((fret) => {
                    const cell = pentatonicCell(preset, string, fret);
                    const active = selected === `${string}:${fret}`;
                    const revealed = stage === 'preview' || (active && solved);
                    return <td key={fret} className="border-x border-hair p-0" style={{ backgroundColor: BOARD.board }}>
                      <button type="button" ref={string === 5 && fret === preset.firstFret ? firstCell : undefined} disabled={solved} onClick={() => answer(string, fret)}
                        aria-label={`${6 - string}弦${fret}フレット` + (revealed && cell.degree ? ` ${cell.note} ${cell.degree}` : '')}
                        className={`relative flex min-h-12 w-full items-center justify-center border-b border-hair focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default ${active ? (solved ? 'bg-correct text-bg' : 'bg-panel text-ink') : 'text-ink'}`}>
                        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t" style={{ borderColor: BOARD.string }} />
                        <span className={`relative rounded px-1 font-mono text-sm ${revealed && cell.degree ? (cell.degree === 'R' && !solved ? 'bg-accent text-bg' : 'bg-panel text-ink') : 'bg-glass text-dim'}`}>
                          {revealed && cell.degree ? <>{cell.note}<br />{cell.degree}</> : '·'}
                        </span>
                      </button>
                    </td>;
                  })}
                </tr>)}</tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-3">
              {stage === 'preview' ? <>
                <button type="button" className={primary} onClick={() => reset('quiz')}>見本を隠して10問</button>
                <button type="button" className={secondary} onClick={hearScale} disabled={!sound}>音階を聴く</button>
              </> : solved ? <button type="button" ref={nextButton} className={primary} onClick={next}>{question === 9 ? '結果を見る' : '次の問題'}</button> : null}
              {stage === 'quiz' && <button type="button" className={secondary} onClick={() => reset('preview')}>練習をやり直して見本へ</button>}
            </div>
            <p role="status" aria-live="polite" className={`min-h-8 text-sm ${solved ? 'text-correct' : missed ? 'text-wrong' : 'text-ink'}`}>{feedback || (stage === 'preview' ? '指板の音をタップすると、その音を聴けます。' : 'Tab で場所を選び、Enter または Space で回答できます。')}</p>
            {stage === 'preview' && <p className="text-sm text-ink">{preset.comparison}</p>}
          </>
        )}
        {!sound && <p className="text-sm text-dim">音が OFF です。音を聴くには設定で ON にしてください。</p>}
      </div>
      {stage === 'preview' && <p className="text-sm text-dim">5つの音を見て聴いたあと、ルートや指定の度数を指板で探します。練習記録には保存しません。</p>}
      <p className="text-sm text-dim">ギターでは見本の各弦を低い音から順に弾き、最後にルートへ戻って確かめます。</p>
      <a href="/fretboard/guides/pentatonic/" className="inline-flex min-h-12 items-center text-sm text-dim underline hover:text-ink">ペンタトニックの練習手順を読む</a>
    </section>
  );
}
