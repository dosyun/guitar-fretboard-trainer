import { useState, useRef, useEffect } from 'react';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { Segmented } from 'antd';
import { INTERVAL_NAMES } from '../data/fretboard';
import { playMidi } from '../data/audio';
import { trackOnce } from '../data/analytics';
import { useSession } from '../hooks/useSession';
import { getLastSession } from '../data/practiceStore';
import { FootSwitch } from './FootSwitch';
import { footSwitchGridClass } from './footSwitchGrid';
import { QuizFooter, QuizScore, QuizStart } from './QuizChrome';
import { recordSkill } from '../data/skillStore';
import { ResultScreen } from './ResultScreen';
import { EarPhraseQuiz } from './EarPhraseQuiz';
import type { Accidental, Feedback, IntervalName } from '../types';
import type { SessionSummary } from '../types/practice';

interface EarTrainingQuizProps {
  accidental: Accidental;
  onLearn?: () => void;
  strings?: number[];
  fretRange?: [number, number];
  maxFret?: number;
}

type EarMode = 'third' | 'chord' | 'interval';

interface Choice {
  key: string;
  label: string;
}

const THIRDS: { key: string; st: number; label: string }[] = [
  { key: 'major', st: 4, label: '長3度（明るい）' },
  { key: 'minor', st: 3, label: '短3度（暗い）' },
];
const CHORDS: { key: string; sts: number[]; label: string }[] = [
  { key: 'major', sts: [0, 4, 7], label: 'メジャー（明るい）' },
  { key: 'minor', sts: [0, 3, 7], label: 'マイナー（暗い）' },
];
const INTERVALS: { key: string; st: number; label: string }[] = [
  { key: 'm3', st: 3, label: '短3度' },
  { key: 'M3', st: 4, label: '長3度' },
  { key: 'P4', st: 5, label: '完全4度' },
  { key: 'P5', st: 7, label: '完全5度' },
  { key: '8ve', st: 12, label: 'オクターブ' },
];

interface Question {
  midis: number[];
  answer: string;
  reveal: string;
  degree: IntervalName;
}

const rand = (n: number) => Math.floor(Math.random() * n);

/** 旋律的（1音ずつ）に鳴らしたあと、和声的（同時）にも鳴らす。 */
function playQuestion(midis: number[]) {
  const step = 0.42;
  midis.forEach((m, i) => playMidi(m, i * step, 0.6));
  const after = midis.length * step + 0.15;
  midis.forEach((m) => playMidi(m, after, 1.4, 0.7));
}

/**
 * 耳トレ（Sound First）: 音だけ聴いて「明るい3rd?暗い3rd?」などを答える。
 * 視覚に頼らず“響き”で理論を身体化する。音が入ったので実現できた。
 */
export function EarTrainingQuiz({ accidental, onLearn, strings, fretRange, maxFret }: EarTrainingQuizProps) {
  const [mode, setMode] = usePracticeSetting<EarMode | 'phrase'>('ear-training-mode', 'third', ['third', 'chord', 'interval', 'phrase']);
  const [started, setStarted] = useState(false);
  const [q, setQ] = useState<Question | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [result, setResult] = useState<{ summary: SessionSummary; prev: SessionSummary | null } | null>(null);
  const session = useSession();
  const shownAt = useRef<number>(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const choices: Choice[] =
    mode === 'third'
      ? THIRDS.map((t) => ({ key: t.key, label: t.label }))
      : mode === 'chord'
        ? CHORDS.map((c) => ({ key: c.key, label: c.label }))
        : INTERVALS.map((i) => ({ key: i.key, label: i.label }));

  const build = (m: EarMode): Question => {
    const rootMidi = 50 + rand(12); // D3〜C#4 あたり
    if (m === 'third') {
      const t = THIRDS[rand(THIRDS.length)];
      return { midis: [rootMidi, rootMidi + t.st], answer: t.key, reveal: t.label, degree: t.st === 4 ? 'M3' : 'm3' };
    }
    if (m === 'chord') {
      const c = CHORDS[rand(CHORDS.length)];
      return {
        midis: c.sts.map((s) => rootMidi + s),
        answer: c.key,
        reveal: c.label,
        degree: c.sts.includes(4) ? 'M3' : 'm3',
      };
    }
    const iv = INTERVALS[rand(INTERVALS.length)];
    return { midis: [rootMidi, rootMidi + iv.st], answer: iv.key, reveal: iv.label, degree: INTERVAL_NAMES[iv.st % 12] };
  };

  const ask = (m: EarMode) => {
    const obj = build(m);
    setQ(obj);
    setPicked(null);
    setFeedback(null);
    shownAt.current = Date.now();
    playQuestion(obj.midis);
  };

  const start = () => {
    if (mode === 'phrase') return;
    setResult(null);
    setScore({ correct: 0, total: 0 });
    setStarted(true);
    session.startSession('free');
    ask(mode);
  };
  const stop = () => {
    clearTimeout(timer.current);
    const prev = getLastSession('ear');
    const summary = session.finalize();
    setStarted(false);
    setQ(null);
    setPicked(null);
    setFeedback(null);
    setResult(summary ? { summary, prev } : null);
  };

  const handleMode = (m: EarMode | 'phrase') => {
    if (m === 'phrase') {
      clearTimeout(timer.current);
      if (started) session.finalize();
      setStarted(false);
      setQ(null);
      setResult(null);
    } else if (started) ask(m);
    setMode(m);
  };

  const answer = (choiceKey: string) => {
    if (feedback || !q) return;
    trackOnce('ear_training_start', { tool_name: 'fretboard' });
    const ok = choiceKey === q.answer;
    session.record({
      quizType: 'ear',
      isCorrect: ok,
      responseTimeMs: Date.now() - shownAt.current,
      string: 0,
      fret: 0,
      degree: q.degree,
    });
    recordSkill('ear', ok);
    setPicked(choiceKey);
    setFeedback(ok ? 'correct' : 'wrong');
    setScore((s) => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (mode !== 'phrase') ask(mode); }, ok ? 1100 : 2400);
  };

  if (result && mode !== 'phrase') {
    return (
      <ResultScreen
        summary={result.summary}
        prev={result.prev}
        accidental={accidental}
        showDrill={false}
        onRestart={() => start()}
        onClose={() => setResult(null)}
      />
    );
  }

  return (
    <>
      <div className="flex justify-center overflow-x-auto">
        <Segmented
          value={mode}
          onChange={(v) => handleMode(v as EarMode | 'phrase')}
          options={[
            { label: '3度（明暗）', value: 'third' },
            { label: 'コード（明暗）', value: 'chord' },
            { label: '音程', value: 'interval' },
            { label: 'フレーズ', value: 'phrase' },
          ]}
        />
      </div>

      {mode === 'phrase' ? (
        <EarPhraseQuiz accidental={accidental} onLearn={onLearn} strings={strings} fretRange={fretRange} maxFret={maxFret} />
      ) : (
        <>
      <div className="rounded-2xl bg-surface border border-hair border-t-case-edge p-3 sm:p-6 flex flex-col gap-3 sm:gap-4">
        {!started ? (
          <QuizStart onStart={start} onLearn={onLearn} />
        ) : q && (
          <>
          <QuizScore correct={score.correct} total={score.total} />

          <div className="text-center space-y-3">
            <button
              onClick={() => playQuestion(q.midis)}
              className="mx-auto px-6 min-h-12 bg-panel text-ink border border-hair rounded-lg hover:border-dim"
            >
              ▶ もう一度聴く
            </button>

            <p className="text-sm text-dim">聴こえた響きは？</p>

            <div className={footSwitchGridClass(choices.map((c) => c.label))}>
              {choices.map((c) => {
                const isAnswer = !!feedback && c.key === q.answer;
                const isWrongPick = !!feedback && c.key === picked && !isAnswer;
                return (
                  <FootSwitch
                    key={c.key}
                    label={c.label}
                    lamp={isAnswer ? 'correct' : isWrongPick ? 'wrong' : 'off'}
                    dimmed={!!feedback && !isAnswer && !isWrongPick}
                    disabled={!!feedback}
                    onClick={() => answer(c.key)}
                  />
                );
              })}
            </div>

            {feedback && (
              <p className={`font-semibold ${feedback === 'correct' ? 'text-correct' : 'text-wrong'}`}>
                {feedback === 'correct' ? '正解!' : '不正解...'} <span className="font-mono text-ink">{q.reveal}</span>
              </p>
            )}
          </div>
          </>
        )}
      </div>

      <QuizFooter
        started={started}
        onStop={stop}
        hint="音だけを聴いて答える耳トレ。長3度=明るい、短3度=暗い…を“響き”で覚えると、視覚に頼らず演奏・耳コピに繋がる。（音オフ時は設定でON）"
      />
        </>
      )}
    </>
  );
}
