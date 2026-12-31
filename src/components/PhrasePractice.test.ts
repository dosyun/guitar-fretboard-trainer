import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { PHRASE_EXERCISES, phraseMidi, transposePhrase } from '../data/phrasePractice';
import { phraseBeat } from '../data/phraseBeat';
import { PhrasePractice } from './PhrasePractice';
import { getPracticeCalendar } from '../data/practiceCalendar';

afterEach(() => vi.unstubAllGlobals());
function display(initialPreset: string, values: Record<string, string> = {}) {
  vi.stubGlobal('localStorage', { getItem: (k: string) => values[k] ?? null });
  return renderToStaticMarkup(createElement(PhrasePractice, { initialPreset, onClose() {} }));
}

it('explicit exercise, key and mode take precedence over saved preferences', () => {
  const html = display('echo-0-major-rise', { 'gft-option-phrase-key': '9', 'gft-option-phrase-backing': '1' });
  expect(html).toContain('C · 4弦10F');
  expect(html).toContain('見本を聴く');
  expect(html).toContain('メジャーペンタ');
  expect(html).toContain('6弦のTAB譜');
  expect(html.match(/<option /g)).toHaveLength(42);
});

it('hides notation only during ear practice and does not show a position on rests', () => {
  const hidden = { 'gft-option-phrase-hide': '1' };
  const html = display('echo-9-landing', hidden);
  expect(html).not.toContain('6弦のTAB譜');
  expect(html).not.toContain('現在音の指板位置');
  expect(html).not.toContain('3弦5F');
  const rest = display('play-9-minor-rest-first', hidden);
  expect(rest).toContain('休符');
  expect(rest).toContain('6弦のTAB譜');
  expect(rest).not.toContain('<circle');
});

it('plays the transposed lead only during examples and keeps the same backing during answers', () => {
  for (const exercise of PHRASE_EXERCISES) for (let key = 0; key < 12; key++) {
    const score = transposePhrase(exercise, key);
    const beats = score.notes.map((note, i) => {
      const call = phraseBeat(score, i, 'echo', 'call');
      const response = phraseBeat(score, i, 'echo', 'response');
      const solo = phraseBeat(score, i, 'backing', 'play');
      const play = phraseBeat(score, i, 'play', 'play');
      return call.lead === (note.rest ? undefined : phraseMidi(note)) && call.lead === play.lead &&
        response.lead === undefined && solo.lead === undefined && call.chord === response.chord &&
        solo.chord === score.chords[Math.floor(i / 4)].midi;
    });
    expect(beats.every(Boolean), exercise.id + '/' + key).toBe(true);
  }
});

it('records a complete call and response round as 32 beats, not 32 repeats', () => {
  const record = { mode: 'phrases', label: 'echo', at: Date.now(), count: 32, seconds: 16 };
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'gft-drills-v1' ? JSON.stringify([record]) : null });
  expect(getPracticeCalendar().days[0].activities[0]).toMatchObject({ beats: true, repetitions: 32, runs: 1, milliseconds: 16000 });
});
