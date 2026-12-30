import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChordStudy } from '../components/ChordStudy';
import { describe, expect, it } from 'vitest';
import { CHORD_STUDIES, compareChordStrings, findChordStudy } from './chordStudy';

// 手で数えた標準調弦の実音。null は鳴らさない弦（6弦から1弦）。
const EXPECTED = [
  { slug: 'c', name: 'C', midis: [null, 48, 52, 55, 60, 64], notes: [null, 'C', 'E', 'G', 'C', 'E'], tones: ['C', 'E', 'G'], root: 0 },
  { slug: 'g', name: 'G', midis: [43, 47, 50, 55, 59, 67], notes: ['G', 'B', 'D', 'G', 'B', 'G'], tones: ['G', 'B', 'D'], root: 7 },
  { slug: 'd', name: 'D', midis: [null, null, 50, 57, 62, 66], notes: [null, null, 'D', 'A', 'D', 'F♯'], tones: ['D', 'F♯', 'A'], root: 2 },
  { slug: 'f', name: 'F', midis: [41, 48, 53, 57, 60, 65], notes: ['F', 'C', 'F', 'A', 'C', 'F'], tones: ['F', 'A', 'C'], root: 5 },
  { slug: 'a', name: 'A', midis: [null, 45, 52, 57, 61, 64], notes: [null, 'A', 'E', 'A', 'C♯', 'E'], tones: ['A', 'C♯', 'E'], root: 9 },
  { slug: 'e', name: 'E', midis: [40, 47, 52, 56, 59, 64], notes: ['E', 'B', 'E', 'G♯', 'B', 'E'], tones: ['E', 'G♯', 'B'], root: 4 },
  { slug: 'b', name: 'B', midis: [null, 47, 54, 59, 63, 66], notes: [null, 'B', 'F♯', 'B', 'D♯', 'F♯'], tones: ['B', 'D♯', 'F♯'], root: 11 },
  { slug: 'am', name: 'Am', midis: [null, 45, 52, 57, 60, 64], notes: [null, 'A', 'E', 'A', 'C', 'E'], tones: ['A', 'C', 'E'], root: 9 },
  { slug: 'dm', name: 'Dm', midis: [null, null, 50, 57, 62, 65], notes: [null, null, 'D', 'A', 'D', 'F'], tones: ['D', 'F', 'A'], root: 2 },
  { slug: 'em', name: 'Em', midis: [40, 47, 52, 55, 59, 64], notes: ['E', 'B', 'E', 'G', 'B', 'E'], tones: ['E', 'G', 'B'], root: 4 },
  { slug: 'bm', name: 'Bm', midis: [null, 47, 54, 59, 62, 66], notes: [null, 'B', 'F♯', 'B', 'D', 'F♯'], tones: ['B', 'D', 'F♯'], root: 11 },
  { slug: 'f-sharp-minor', name: 'F♯m', midis: [42, 49, 54, 57, 61, 66], notes: ['F♯', 'C♯', 'F♯', 'A', 'C♯', 'F♯'], tones: ['F♯', 'A', 'C♯'], root: 6 },
  { slug: 'c7', name: 'C7', midis: [null, 48, 52, 58, 60, 64], notes: [null, 'C', 'E', 'B♭', 'C', 'E'], tones: ['C', 'E', 'G', 'B♭'], root: 0 },
  { slug: 'g7', name: 'G7', midis: [43, 47, 50, 55, 59, 65], notes: ['G', 'B', 'D', 'G', 'B', 'F'], tones: ['G', 'B', 'D', 'F'], root: 7 },
  { slug: 'd7', name: 'D7', midis: [null, null, 50, 57, 60, 66], notes: [null, null, 'D', 'A', 'C', 'F♯'], tones: ['D', 'F♯', 'A', 'C'], root: 2 },
  { slug: 'a7', name: 'A7', midis: [null, 45, 52, 55, 61, 64], notes: [null, 'A', 'E', 'G', 'C♯', 'E'], tones: ['A', 'C♯', 'E', 'G'], root: 9 },
  { slug: 'e7', name: 'E7', midis: [40, 47, 50, 56, 59, 64], notes: ['E', 'B', 'D', 'G♯', 'B', 'E'], tones: ['E', 'G♯', 'B', 'D'], root: 4 },
  { slug: 'b7', name: 'B7', midis: [null, 47, 51, 57, 59, 66], notes: [null, 'B', 'D♯', 'A', 'B', 'F♯'], tones: ['B', 'D♯', 'F♯', 'A'], root: 11 },
  { slug: 'cmaj7', name: 'Cmaj7', midis: [null, 48, 52, 55, 59, 64], notes: [null, 'C', 'E', 'G', 'B', 'E'], tones: ['C', 'E', 'G', 'B'], root: 0 },
  { slug: 'am7', name: 'Am7', midis: [null, 45, 52, 55, 60, 64], notes: [null, 'A', 'E', 'G', 'C', 'E'], tones: ['A', 'C', 'E', 'G'], root: 9 },
  { slug: 'dsus4', name: 'Dsus4', midis: [null, null, 50, 57, 62, 67], notes: [null, null, 'D', 'A', 'D', 'G'], tones: ['D', 'G', 'A'], root: 2 },
  { slug: 'asus4', name: 'Asus4', midis: [null, 45, 52, 57, 62, 64], notes: [null, 'A', 'E', 'A', 'D', 'E'], tones: ['A', 'D', 'E'], root: 9 },
  { slug: 'cadd9', name: 'Cadd9', midis: [null, 48, 52, 55, 62, 64], notes: [null, 'C', 'E', 'G', 'D', 'E'], tones: ['C', 'E', 'G', 'D'], root: 0 },
  { slug: 'gadd9', name: 'Gadd9', midis: [43, 47, 50, 57, 59, 67], notes: ['G', 'B', 'D', 'A', 'B', 'G'], tones: ['G', 'B', 'D', 'A'], root: 7 },
  { slug: 'c9', name: 'C9', midis: [null, 48, 52, 58, 62, null], notes: [null, 'C', 'E', 'B♭', 'D', null], tones: ['C', 'E', 'G', 'B♭', 'D'], root: 0 },
  { slug: 'e9', name: 'E9', midis: [null, 52, 56, 62, 66, null], notes: [null, 'E', 'G♯', 'D', 'F♯', null], tones: ['E', 'G♯', 'B', 'D', 'F♯'], root: 4 },
  { slug: 'bdim', name: 'Bdim', midis: [null, 47, 53, 59, 62, null], notes: [null, 'B', 'F', 'B', 'D', null], tones: ['B', 'D', 'F'], root: 11 },
  { slug: 'ddim', name: 'Ddim', midis: [null, null, 50, 56, 62, 65], notes: [null, null, 'D', 'A♭', 'D', 'F'], tones: ['D', 'F', 'A♭'], root: 2 },
  { slug: 'c-over-e', name: 'C/E', midis: [40, 48, 52, 55, 60, 64], notes: ['E', 'C', 'E', 'G', 'C', 'E'], tones: ['C', 'E', 'G'], root: 0 },
  { slug: 'g-over-b', name: 'G/B', midis: [null, 47, 50, 55, 62, 67], notes: [null, 'B', 'D', 'G', 'D', 'G'], tones: ['G', 'B', 'D'], root: 7 },
];

describe('chord study', () => {
  it('keeps the major third of D consistent between the diagram, buttons and guide', () => {
    const html = renderToStaticMarkup(createElement(ChordStudy, {
      chord: findChordStudy('d')!, onClose: () => {}, onSelect: () => {},
    }));
    expect(html.match(/<svg[\s\S]*?<\/svg>/)?.[0]).toContain('>F♯</text>');
    expect(html).toContain('D / F♯ / A');
    expect(html).not.toContain('Gb');
  });
  it('shows the thirty reference chords in the agreed order', () => {
    expect(CHORD_STUDIES.map(({ slug, name }) => ({ slug, name })))
      .toEqual(EXPECTED.map(({ slug, name }) => ({ slug, name })));
    expect(findChordStudy(null)).toBeUndefined();
    expect(findChordStudy('unknown')).toBeUndefined();
    expect(findChordStudy('Am')).toBeUndefined();
  });

  it('uses the display sharp for F♯m and the internal note key for its root', () => {
    const chord = findChordStudy('f-sharp-minor')!;
    expect(chord.name).toBe('F♯m');
    expect(chord.root).toBe('F#');
    expect(chord.strings.map((string) => string.note)).not.toContain('F#');
  });

  it.each(EXPECTED)('$name matches the hand-counted pitches, notes, intervals, and muted strings', (expected) => {
    const chord = findChordStudy(expected.slug)!;
    expect(chord.strings.map((string) => string.number)).toEqual([6, 5, 4, 3, 2, 1]);
    expect(chord.strings.map((string) => string.midi)).toEqual(expected.midis);
    expect(chord.strings.map((string) => string.note)).toEqual(expected.notes);
    expect(chord.tones).toEqual(expected.tones);
    expect(chord.midis).toEqual(expected.midis.filter((midi) => midi !== null));
    const intervals: Record<string, number> = { R: 0, 9: 2, '♭3': 3, '3': 4, 4: 5, '♭5': 6, '5': 7, '♭7': 10, M7: 11 };
    chord.strings.forEach((string, index) => {
      const midi = expected.midis[index];
      if (midi === null) {
        expect(string.fret).toBe('x');
        expect(string.degree).toBeNull();
      } else {
        expect(intervals[string.degree!]).toBe((midi - expected.root + 12) % 12);
        expect(string.fret).toBe(midi - [40, 45, 50, 55, 59, 64][index]);
      }
    });
  });

  it('compares frets, muted strings and octaves without treating matching notes as matching pitches', () => {
    const c = findChordStudy('c')!;
    const c7 = findChordStudy('c7')!;
    const cmaj7 = findChordStudy('cmaj7')!;
    expect(compareChordStrings(c, c7).filter((s) => s.changed).map((s) => s.number)).toEqual([3]);
    expect(compareChordStrings(c, cmaj7).filter((s) => s.changed).map((s) => s.number)).toEqual([2]);
    expect(compareChordStrings(c7, cmaj7).filter((s) => s.changed).map((s) => s.number)).toEqual([3, 2]);
    expect(compareChordStrings(c, findChordStudy('c-over-e')!).filter((s) => s.changed).map((s) => s.number)).toEqual([6]);
    expect(compareChordStrings(c, c).every((s) => !s.changed)).toBe(true);
    const highC = { ...c, strings: c.strings.map((s) => s.number === 5 ? { ...s, fret: 15, midi: 60 } : s) };
    expect(compareChordStrings(c, highC).find((s) => s.number === 5)?.changed).toBe(true);
  });

  it('keeps both ninth and seventh selectable on ninth chords and checks inversion basses', () => {
    for (const slug of ['c9', 'e9']) {
      const chord = findChordStudy(slug)!;
      expect(chord.tones).toHaveLength(5);
      expect(chord.strings.some((s) => s.degree === '9')).toBe(true);
      expect(chord.strings.some((s) => s.degree === '♭7')).toBe(true);
      expect(chord.strings.some((s) => s.degree === '5')).toBe(false);
    }
    expect(Math.min(...findChordStudy('c-over-e')!.midis)).toBe(40);
    expect(Math.min(...findChordStudy('g-over-b')!.midis)).toBe(47);
  });

  it('renders all thirty choices in both comparison selectors and highlights the C to C7 change', () => {
    const html = renderToStaticMarkup(createElement(ChordStudy, {
      chord: findChordStudy('c')!, onClose: () => {}, onSelect: () => {},
    }));
    expect(html.match(/<option /g)).toHaveLength(60);
    expect(html).toContain('比較元のコード');
    expect(html).toContain('比較先のコード');
    expect(html).toContain('3半音上がる');
    expect(html).toContain('C9');
    expect(html).toContain('G/B');
  });
});
