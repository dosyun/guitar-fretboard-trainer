import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ChordStudy } from '../components/ChordStudy';
import { CHORD_STUDIES } from './chordStudy';
import { readPracticalDrill } from './practicalDrills';

describe('practical drill entry points', () => {
  it.each([['chord-changes', 'changes'], ['pentatonic', 'pentatonic']])('opens the exercise linked by %s', (guide, mode) => {
    const html = readFileSync(`guides/${guide}/index.html`, 'utf8');
    const entry = new URL(`/fretboard/?drill=${mode}`, 'https://guitartoolbox.site');
    expect(html).toContain(`href="${entry.pathname}${entry.search}"`);
    expect(readPracticalDrill(entry.pathname, entry.search + '&utm_source=test')).toBe(mode);
    expect(readPracticalDrill('/fretboard/en/', entry.search)).toBeUndefined();
    expect(readPracticalDrill('/fretboard/ear-training/', entry.search)).toBeUndefined();
    expect(readPracticalDrill('/fretboard/course/', entry.search)).toBeUndefined();
  });

  it('ignores unknown exercises', () => {
    expect(readPracticalDrill('/fretboard/', '?drill=unknown')).toBeUndefined();
  });

  it.each(CHORD_STUDIES.filter((c) => ['c7', 'g7', 'd7', 'a7', 'e7', 'b7', 'cmaj7', 'am7'].includes(c.slug)))('identifies the seventh actually played for $name', (chord) => {
    const html = renderToStaticMarkup(createElement(ChordStudy, {
      chord, onClose: () => {}, onSelect: () => {},
    }));
    expect(html).toContain(`7度の${chord.tones[3]}を確認`);
    if (chord.slug === 'c7') expect(html).toContain('この形ではGを省きます。');
  });
});
