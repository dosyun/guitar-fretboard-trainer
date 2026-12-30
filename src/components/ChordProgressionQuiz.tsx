import { phrase, intervalLabel } from '../i18n';
import { useState, useRef } from 'react';
import { usePracticeSetting } from '../hooks/usePracticeSetting';
import { PRACTICE_ROOTS } from '../data/practiceSettings';
import { Segmented } from 'antd';
import { Fretboard } from './Fretboard';
import { RootSelector } from './RootSelector';
import { getNoteAt, getNoteNames, getNoteIndex, getAllPositionsForNote, INTERVAL_NAMES } from '../data/fretboard';
import { PROGRESSIONS, chordById } from '../data/chords';
import { toneWhy } from '../data/theory';
import { useSession } from '../hooks/useSession';
import { getLastSession } from '../data/practiceStore';
import { recordSkill } from '../data/skillStore';
import { ResultScreen } from './ResultScreen';
import { QuizFooter, QuizScore, QuizStart } from './QuizChrome';
import type { Accidental, NoteName, FretPosition, Feedback } from '../types';
import type { SessionSummary } from '../types/practice';

interface ChordProgressionQuizProps {
  accidental: Accidental;
  maxFret: number;
  onLearn?: () => void;
}

export function ChordProgressionQuiz({ accidental, maxFret, onLearn }: ChordProgressionQuizProps) {
  const [keyRoot, setKeyRoot] = usePracticeSetting<NoteName>('progression-root', 'C', PRACTICE_ROOTS);
  const [progId, setProgId] = usePracticeSetting('progression-id', 'ii-v-i', PROGRESSIONS.map((progression) => progression.id));
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [target, setTarget] = useState<{ deg: string; note: string; st: number; root: string } | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [wrongPick, setWrongPick] = useState<{ note: string; deg: string } | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const session = useSession();
  const shownAt = useRef<number>(0);
  const [result, setResult] = useState<{ summary: SessionSummary; prev: SessionSummary | null } | null>(null);

  const noteNames = getNoteNames(accidental);
  const prog = PROGRESSIONS.find((p) => p.id === progId) ?? PROGRESSIONS[0];
  const keyIdx = getNoteIndex(keyRoot);

  // 進行をキーへ転調して解決
  const chords = prog.chords.map((pc) => {
    const ct = chordById(pc.type);
    const rootIdx = (keyIdx + pc.degree) % 12;
    return { roman: pc.roman, ct, rootIdx, symbol: `${noteNames[rootIdx]}${ct.label}` };
  });

  // 明示引数で出題（state staleを回避）
  const askWith = (kr: NoteName, pid: string, s: number) => {
    const p = PROGRESSIONS.find((x) => x.id === pid) ?? PROGRESSIONS[0];
    const idx = (getNoteIndex(kr) + p.chords[s].degree) % 12;
    const ct = chordById(p.chords[s].type);
    const t = ct.tones[Math.floor(Math.random() * ct.tones.length)];
    setTarget({ deg: t.deg, note: noteNames[(idx + t.st) % 12], st: t.st, root: noteNames[idx] });
    setFeedback(null);
    setWrongPick(null);
    shownAt.current = Date.now();
  };

  const start = () => {
    setResult(null);
    setScore({ correct: 0, total: 0 });
    setStarted(true);
    setStep(0);
    session.startSession('free');
    askWith(keyRoot, progId, 0);
  };
  const stop = () => {
    clearTimeout(timer.current);
    const prev = getLastSession('progression');
    const summary = session.finalize();
    setStarted(false);
    setStep(0);
    setTarget(null);
    setFeedback(null);
    setResult(summary ? { summary, prev } : null);
  };

  const handleKey = (r: NoteName) => {
    setKeyRoot(r);
    if (started) {
      setStep(0);
      askWith(r, progId, 0);
    }
  };
  const handleProg = (pid: string) => {
    setProgId(pid);
    if (started) {
      setStep(0);
      askWith(keyRoot, pid, 0);
    }
  };

  const onTap = (pos: FretPosition) => {
    if (!target || feedback) return;
    const tappedNote = getNoteAt(pos.string, pos.fret, accidental);
    const ok = tappedNote === target.note;
    session.record({
      quizType: 'progression',
      isCorrect: ok,
      responseTimeMs: Date.now() - shownAt.current,
      string: pos.string,
      fret: pos.fret,
      rootNote: target.root as NoteName,
      degree: INTERVAL_NAMES[target.st % 12],
    });
    recordSkill('progression', ok);
    setWrongPick(ok ? null : { note: tappedNote, deg: INTERVAL_NAMES[(getNoteIndex(tappedNote) - getNoteIndex(target.root) + 12) % 12] });
    setScore((s) => ({ correct: s.correct + (ok ? 1 : 0), total: s.total + 1 }));
    setFeedback(ok ? 'correct' : 'wrong');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = (step + 1) % chords.length;
      setStep(next);
      askWith(keyRoot, progId, next);
    }, ok ? 1300 : 2800);
  };

  const correctPositions =
    feedback === 'wrong' && target ? getAllPositionsForNote(target.note, maxFret, accidental) : undefined;
  const showLabelAt = (s: number, f: number): string | undefined => {
    if (feedback && target && getNoteAt(s, f, accidental) === target.note) return target.note;
    return undefined;
  };

  if (result) {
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
      <RootSelector label="キー:" current={keyRoot} accidental={accidental} onChange={handleKey} />

      <div className="flex justify-center overflow-x-auto">
        <Segmented
          value={progId}
          onChange={(v) => handleProg(v as string)}
          options={PROGRESSIONS.map((p) => ({ label: p.label, value: p.id }))}
          style={{ minWidth: 'fit-content' }}
        />
      </div>

      {/* 進行ストリップ（現在のコードを強調） */}
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        {chords.map((c, i) => (
          <div
            key={i}
            className={`px-3 py-1.5 rounded-lg border text-sm font-mono ${
              started && i === step
                ? 'bg-accent-soft text-accent border-accent font-semibold'
                : 'bg-panel text-dim border-hair'
            }`}
          >
            <span className="text-xs opacity-70 mr-1">{c.roman}</span>
            {c.symbol}
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-surface border border-hair border-t-case-edge p-3 sm:p-6 flex flex-col gap-3 sm:gap-4">
      {started ? (
        <>
          <QuizScore correct={score.correct} total={score.total} />

          <div className="text-center">
            <p className="text-ink font-medium">
              {phrase('{0} の {1} を弾け', [
                <span key="chord" className="font-mono text-accent">{chords[step].symbol}</span>,
                <span key="degree" className="font-mono text-xl">{intervalLabel(target?.deg)}</span>,
              ])}
            </p>
            {feedback && (
              <p className={`text-base font-semibold mt-1 ${feedback === 'correct' ? 'text-correct' : 'text-wrong'}`}>
                {feedback === 'correct' ? '正解!' : `不正解... 正解の音: ${target?.note}`}
              </p>
            )}
            {feedback === 'wrong' && wrongPick && (
              <p className="text-xs text-wrong mt-0.5">
                {`選んだ ${wrongPick.note} は ${intervalLabel(wrongPick.deg)}（このコードの構成音ではない）`}
              </p>
            )}
            {feedback && target && (
              <p className="text-xs text-dim mt-1 text-pretty">{toneWhy(target.deg, target.st, target.root, target.note)}</p>
            )}
          </div>
        </>
      ) : (
        <QuizStart onStart={start} onLearn={onLearn} />
      )}

      <div className="bg-glass rounded-lg p-2 overflow-x-auto">
        <Fretboard
          maxFret={maxFret}
          accidental={accidental}
          highlightPosition={null}
          feedback={feedback}
          correctPositions={correctPositions}
          showLabelAt={showLabelAt}
          onPositionClick={started ? onTap : undefined}
        />
      </div>
      </div>

      <QuizFooter
        started={started}
        onStop={stop}
        hint="コード進行に合わせて、各コードのターゲット音を指板で押さえる練習。チェンジに乗ってコードトーンを狙う感覚を養う。"
      />
    </>
  );
}
