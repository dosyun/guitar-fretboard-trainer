import { describe, expect, it } from 'vitest';
import { getMidiAt } from './fretboard';
import { noteRound, PitchGate } from './playedNotes';
import { readPracticalDrill } from './practicalDrills';

describe('single-note microphone practice', () => {
  it.each([0, 5, 12])('asks ten playable standard tuning notes through fret %i', (maxFret) => {
    const notes = noteRound(maxFret);
    expect(notes).toHaveLength(10);
    expect(new Set(notes.map(n => [n.string, n.fret].join('/'))).size).toBe(maxFret ? 10 : 6);
    for (const [i, note] of notes.entries()) {
      expect(note.fret).toBeLessThanOrEqual(maxFret);
      expect(note.fret).toBeGreaterThanOrEqual(0);
      expect(note.midi).toBe(getMidiAt(note.string, note.fret));
      if (!maxFret && i > 0) expect(notes[i - 1].midi).not.toBe(note.midi);
    }
  });
  it('requires sustained, repeated samples and clears after silence, movement or delay', () => {
    const gate = new PitchGate();
    expect([110, 110.1, 109.9].map((f, i) => gate.observe(f, i * 65))).toEqual([null, null, null]);
    expect(gate.observe(110, 195)).toBeCloseTo(110, 1);
    expect(gate.observe(null, 260)).toBeNull();
    expect(gate.observe(110, 325)).toBeNull();
    expect(gate.observe(110, 390)).toBeNull();
    expect(gate.observe(110, 455)).toBeNull();
    expect(gate.observe(220, 520)).toBeNull();
    expect(gate.observe(220, 585)).toBeNull();
    expect(gate.observe(220, 650)).toBeNull();
    expect(gate.observe(220, 1300)).toBeNull();
  });
  it('does not score an already ringing note twice', () => {
    const gate = new PitchGate(110);
    for (let i = 0; i < 10; i++) expect(gate.observe(110.4, i * 65)).toBeNull();
    gate.observe(null, 650);
    for (let i = 11; i < 14; i++) expect(gate.observe(110, i * 65)).toBeNull();
    expect(gate.observe(110, 910)).toBe(110);
    const changed = new PitchGate(110);
    for (let i = 0; i < 4; i++) changed.observe(220, i * 65);
    expect(changed.observe(220, 260)).toBe(220);
  });
  it('offers one Japanese drill entry for all three tools', () => {
    for (const preset of ['play', 'record', 'tuner']) {
      expect(readPracticalDrill('/fretboard/', '?drill=mic&preset=' + preset)).toBe('mic');
      expect(readPracticalDrill('/fretboard/en/', '?drill=mic&preset=' + preset)).toBeUndefined();
    }
  });
});
