import { useState } from 'react';
import { GOALS, setGoal } from '../data/goal';
import type { GoalId } from '../data/goal';
import { playMidi } from '../data/audio';
import { getMidiAt, getNoteAt } from '../data/fretboard';
import { Fretboard } from './Fretboard';
import { FootSwitch } from './FootSwitch';

interface OnboardingScreenProps {
  onDone: () => void;
}

const example = { string: 1, fret: 3 };
const answer = getNoteAt(example.string, example.fret, 'flat');

/** お試しの結果はコンポーネント内で完結し、練習記録や出題の重みに影響させない。 */
function SampleQuestion() {
  const [picked, setPicked] = useState<string | null>(null);
  const feedback = picked === null ? null : picked === answer ? 'correct' : 'wrong';
  return (
    <section aria-labelledby="sample-title" className="min-w-0 rounded-2xl border border-hair border-t-case-edge bg-surface p-3 short:p-2 sm:p-5">
      <div className="rounded-lg bg-glass px-3 pb-2 pt-3 sm:p-4">
        <div className="flex items-center gap-4" role="status">
          <span className="min-w-[1ch] text-center font-mono text-5xl font-medium text-accent sm:text-7xl" aria-hidden="true">{picked ? answer : '?'}</span>
          <div>
            <p className="text-xs text-dim">{!picked ? 'お試しの1問・記録には残りません' : feedback === 'correct' ? '正解です' : '正解は C です'}</p>
            <h2 id="sample-title" className="mt-1 text-base font-semibold text-ink sm:text-xl">{picked ? '5弦は開放が A、3フレットが C' : '5弦3フレットの音は？'}</h2>
          </div>
        </div>
        <div className="mx-auto mt-1 max-w-md short:max-w-[12rem]">
          <Fretboard compact maxFret={6} accidental="flat" highlightPosition={example} feedback={null}
            accentPositions={[example]} showLabelAt={(s, f) => picked && s === example.string && f === example.fret ? answer : undefined} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        {['A', 'C', 'D'].map((note) => (
          <FootSwitch key={note} label={note} lamp={!picked ? 'off' : note === answer ? 'correct' : note === picked ? 'wrong' : 'off'}
            disabled={!!picked} dimmed={!!picked && note !== answer && note !== picked}
            onClick={() => { setPicked(note); playMidi(getMidiAt(example.string, example.fret)); }} />
        ))}
      </div>
    </section>
  );
}

export function OnboardingScreen({ onDone }: OnboardingScreenProps) {
  const choose = (id: GoalId | 'skip') => {
    setGoal(id);
    onDone();
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl items-center gap-5 short:gap-2 sm:gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-10 lg:py-8">
      <SampleQuestion />
      <section aria-labelledby="goal-title">
        <h2 id="goal-title" className="text-lg font-semibold text-ink sm:text-xl">何ができるようになりたい？</h2>
        <p className="mt-1 text-sm text-dim short:sr-only">目標に合う練習をホームに表示します。</p>
        <div className="mt-3 short:mt-1 divide-y divide-hair border-y border-hair">
          {GOALS.map((g) => (
            <button
              key={g.id}
              onClick={() => choose(g.id)}
              className="group flex min-h-16 short:min-h-12 w-full items-center justify-between gap-3 py-2 text-left hover:bg-surface sm:px-3 sm:py-4"
            >
              <span>
                <span className="block text-base font-semibold text-ink">{g.label}</span>
                <span className="mt-0.5 block text-sm text-dim short:sr-only">{g.desc}</span>
              </span>
              <span aria-hidden="true" className="text-xl text-dim group-hover:text-ink">→</span>
            </button>
          ))}
        </div>
        <button onClick={() => choose('skip')} className="min-h-12 w-full text-sm text-dim underline underline-offset-4 hover:text-ink">
          あとで決める（スキップ）
        </button>
      </section>
    </div>
  );
}
