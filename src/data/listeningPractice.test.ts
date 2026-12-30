import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { localizeSource } from '../i18n/source';
import { listeningPracticeEnglish } from '../i18n/listeningPractice';
import { advanceListeningRun, answerListeningRun, LISTENING_CHORDS, LISTENING_PROGRESSIONS, listeningChoices, listeningQuestions, listeningStimulus, startListeningRun } from './listeningPractice';
import type { ListeningMode } from './listeningPractice';

const seeded = () => {
  let seed = 17;
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
};

describe('和音の種類と基本進行の耳トレ', () => {
  it('Cの5種類の和音が短3度、長3度、短7度、長7度を正しく含む', () => {
    const expected: Record<string, number[]> = {
      major: [48, 52, 55], minor: [48, 51, 55], '7': [48, 52, 55, 58], maj7: [48, 52, 55, 59], m7: [48, 51, 55, 58],
    };
    expect(LISTENING_CHORDS.map((choice) => choice.id).sort()).toEqual(Object.keys(expected).sort());
    for (const [answer, midis] of Object.entries(expected)) expect(listeningStimulus('chord', { answer, root: 48 })).toEqual([midis]);
  });

  it('Cの基本進行を同じ4和音で聴き比べ、ローマ数字と実音が一致する', () => {
    const expected: Record<string, number[][]> = {
      'I-IV-V-I': [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]],
      'I-vi-IV-V': [[48, 52, 55], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
      'vi-IV-I-V': [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
    };
    expect(LISTENING_PROGRESSIONS).toHaveLength(3);
    for (const [answer, chords] of Object.entries(expected)) {
      expect(listeningStimulus('progression', { answer, root: 48 })).toEqual(chords);
      expect(listeningStimulus('progression', { answer, root: 50 })).toEqual(chords.map((chord) => chord.map((midi) => midi + 2)));
    }
    expect(listeningStimulus('chord', { answer: 'missing', root: 48 })).toEqual([]);
  });

  it.each<ListeningMode>(['chord', 'progression'])('%s の10問に全種類を含み、順番と基準音を変える', (mode) => {
    const questions = listeningQuestions(mode, seeded());
    expect(questions).toHaveLength(10);
    for (const choice of listeningChoices(mode)) expect(questions.filter((question) => question.answer === choice.id).length).toBeGreaterThanOrEqual(2);
    expect(new Set(questions.map((question) => question.root)).size).toBeGreaterThan(1);
    expect(questions.every((question) => [48, 50, 53, 55].includes(question.root))).toBe(true);
    expect(questions.map((question) => question.answer)).not.toEqual(Array.from({ length: 10 }, (_, i) => listeningChoices(mode)[i % listeningChoices(mode).length].id));
  });

  it('初答だけを数え、誤答後の押し直しで得点を増やさず、間違いだけ復習できる', () => {
    const questions = listeningQuestions('chord', seeded());
    let run = startListeningRun(questions);
    expect(advanceListeningRun(run)).toBe(run);
    for (let i = 0; i < 10; i++) {
      const question = questions[i];
      const wrong = i === 2 || i === 6;
      const answer = wrong ? (question.answer === 'major' ? 'minor' : 'major') : question.answer;
      run = answerListeningRun(run, answer);
      const firstAnswer = run;
      expect(answerListeningRun(run, question.answer)).toBe(firstAnswer);
      run = advanceListeningRun(run);
    }
    expect(run.correct).toBe(8);
    expect(run.index).toBe(9);
    expect(run.missed).toEqual([questions[2], questions[6]]);
    const review = startListeningRun(run.missed);
    expect(review.questions).toEqual([questions[2], questions[6]]);
    expect(review.correct).toBe(0);
    expect(review.picked).toBeNull();
    expect(review.missed).toEqual([]);
    expect(run.correct).toBe(8);
  });

  it('表示する文言と説明に英訳がある', () => {
    for (const file of ['src/components/ListeningPractice.tsx', 'src/data/listeningPractice.ts']) {
      const { messages } = localizeSource(readFileSync(resolve(file), 'utf8'), file);
      for (const message of messages) {
        expect(listeningPracticeEnglish[message], message).toBeDefined();
        expect(listeningPracticeEnglish[message]).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      }
    }
  });
});
