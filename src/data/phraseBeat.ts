import { phraseMidi, type transposePhrase } from './phrasePractice';
import type { PhraseMode } from './phrasePreset';

/** Each response repeats its call's backing, leaving the melody to the player. */
export function phraseBeat(score: ReturnType<typeof transposePhrase>, index: number, mode: PhraseMode, phase: 'play' | 'call' | 'response') {
  const note = score.notes[index];
  const lead = !note.rest && mode !== 'backing' && phase !== 'response' ? phraseMidi(note) : undefined;
  return { chord: score.chords[Math.floor(index / 4)].midi, lead };
}
