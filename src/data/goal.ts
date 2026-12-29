/**
 * 学習目的（オンボーディングで選択）。目的に応じてHomeのおすすめ練習/レッスンを変える。
 * 「アドリブしたい人に音名クイズだけ」を避け、刺さる入口を出す。
 */
import type { QuizMode } from '../types';

export type GoalId = 'note' | 'chord' | 'improv' | 'compose';
export type GoalPracticeMode = 'basic' | 'chord-tone' | 'progression' | 'triad' | 'key-func' | 'ear';

export interface Goal {
  id: GoalId;
  label: string;
  desc: string;
  practiceMode: GoalPracticeMode;
  basicMode?: QuizMode; // practiceMode==='basic' のとき
  lessonId: string; // 最初のおすすめレッスン
  cta: string; // Homeのおすすめボタン文言
  hint: string;
}

export const GOALS: Goal[] = [
  {
    id: 'note',
    label: '指板の音名を覚えたい',
    desc: '弦とフレットを見て音名を答える',
    practiceMode: 'basic',
    basicMode: 'position-to-note',
    lessonId: 'notes',
    cta: '音名の練習をはじめる',
    hint: '開放弦から始め、法則を1つずつ覚えます。',
  },
  {
    id: 'chord',
    label: 'コードの仕組みを理解したい',
    desc: '指板で3つの音を集めてコードを作る',
    practiceMode: 'triad',
    lessonId: 'triad',
    cta: 'トライアドを作る',
    hint: '3つの音を選び、メジャーとマイナーの違いを確かめます。',
  },
  {
    id: 'improv',
    label: 'アドリブできるようになりたい',
    desc: 'コードに合う音を指板で探す',
    practiceMode: 'chord-tone',
    lessonId: 'degree',
    cta: 'コードトーン練習をはじめる',
    hint: 'コードを選び、指定された音を指板で探します。',
  },
  {
    id: 'compose',
    label: '作曲・耳コピに強くなりたい',
    desc: 'キーの中でコードの役割を答える',
    practiceMode: 'key-func',
    lessonId: 'diatonic',
    cta: 'キー機能の練習をはじめる',
    hint: 'キーを選び、コードの度数や役割を答えます。',
  },
];

const KEY = 'gft-goal-v1';

export function isOnboarded(): boolean {
  try {
    return localStorage.getItem(KEY) != null;
  } catch {
    return false;
  }
}

export function getGoalId(): GoalId | null {
  try {
    const v = localStorage.getItem(KEY);
    return v && v !== 'skip' ? (v as GoalId) : null;
  } catch {
    return null;
  }
}

export function getGoal(): Goal | null {
  const id = getGoalId();
  return id ? GOALS.find((g) => g.id === id) ?? null : null;
}

export function setGoal(id: GoalId | 'skip'): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}

/** オンボーディングをやり直す（設定から目的を変更）。 */
export function resetOnboarding(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
