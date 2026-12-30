export type ListeningMode = 'chord' | 'progression';
export interface ListeningChoice { id: string; label: string; chords: readonly (readonly number[])[]; explanation: string }
export interface ListeningQuestion { answer: string; root: number }
export interface ListeningRun {
  questions: ListeningQuestion[];
  index: number;
  picked: string | null;
  correct: number;
  missed: ListeningQuestion[];
}

export function startListeningRun(questions: readonly ListeningQuestion[]): ListeningRun {
  return { questions: [...questions], index: 0, picked: null, correct: 0, missed: [] };
}

/** 1問につき最初の回答だけを成績に反映する。 */
export function answerListeningRun(run: ListeningRun, picked: string): ListeningRun {
  if (run.picked !== null || !run.questions[run.index]) return run;
  const question = run.questions[run.index];
  const correct = question.answer === picked;
  return { ...run, picked, correct: run.correct + Number(correct), missed: correct ? run.missed : [...run.missed, question] };
}

export function advanceListeningRun(run: ListeningRun): ListeningRun {
  if (run.picked === null || run.index + 1 >= run.questions.length) return run;
  return { ...run, index: run.index + 1, picked: null };
}

export const LISTENING_CHORDS: readonly ListeningChoice[] = [
  { id: 'major', label: 'メジャー', chords: [[0, 4, 7]], explanation: '長3度と完全5度の3音です。マイナーより3度が半音高くなります。' },
  { id: 'minor', label: 'マイナー', chords: [[0, 3, 7]], explanation: '短3度と完全5度の3音です。メジャーより3度が半音低くなります。' },
  { id: '7', label: '7', chords: [[0, 4, 7, 10]], explanation: 'メジャーの3音に短7度を加えます。長3度と短7度の間の響きに注目します。' },
  { id: 'maj7', label: 'maj7', chords: [[0, 4, 7, 11]], explanation: 'メジャーの3音に長7度を加えます。7より7度が半音高くなります。' },
  { id: 'm7', label: 'm7', chords: [[0, 3, 7, 10]], explanation: 'マイナーの3音に短7度を加えます。3度は短3度です。' },
];

export const LISTENING_PROGRESSIONS: readonly ListeningChoice[] = [
  { id: 'I-IV-V-I', label: 'I–IV–V–I', chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], explanation: '主和音からIV、Vを経て主和音へ戻ります。最後のVからIへの帰着を確かめます。' },
  { id: 'I-vi-IV-V', label: 'I–vi–IV–V', chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], explanation: '2つ目がマイナーのviです。Iからviへ進むと響きの明暗が変わり、最後はVになります。' },
  { id: 'vi-IV-I-V', label: 'vi–IV–I–V', chords: [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]], explanation: 'マイナーのviから始まり、IV、I、Vへ進みます。最初の和音と3つ目の主和音を聴き分けます。' },
];

export function listeningChoices(mode: ListeningMode): readonly ListeningChoice[] {
  return mode === 'chord' ? LISTENING_CHORDS : LISTENING_PROGRESSIONS;
}

/** 同じ長さと間隔の和音だけを使用する基礎問題。既存の旋律は使用しない。 */
export function listeningStimulus(mode: ListeningMode, question: ListeningQuestion): number[][] {
  const choice = listeningChoices(mode).find((item) => item.id === question.answer);
  if (!choice) return [];
  return choice.chords.map((chord) => chord.map((offset) => question.root + offset));
}

/** 全種類を含む10問を作り、問題順と基準音を変える。 */
export function listeningQuestions(mode: ListeningMode, random: () => number = Math.random): ListeningQuestion[] {
  const choices = listeningChoices(mode);
  const roots = [48, 50, 53, 55];
  const questions = Array.from({ length: 10 }, (_, i) => ({ answer: choices[i % choices.length].id, root: roots[Math.min(3, Math.floor(random() * 4))] }));
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  return questions;
}
