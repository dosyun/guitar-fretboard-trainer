import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Fretboard, PinnedStringLabels } from './Fretboard';
import { FretboardMap } from './FretboardMap';
import { FretboardHeatmap } from './FretboardHeatmap';
import { BOARD } from '../data/boardPalette';

vi.mock('../data/practiceStore', () => ({
  getNoteRecognitionMetrics: () => Array.from({ length: 6 }, (_, string) => ({
    pos: { string, fret: 0 }, n: 1, errorRate: 0, avgMs: 1000,
  })),
}));

function attribute(tag: string, name: string): string {
  const value = tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
  if (value === undefined) throw new Error(`${name}: ${tag}`);
  return value;
}

function assertLayout(html: string) {
  const texts = [...html.matchAll(/<text\b[^>]*>/g)].map(([tag]) => tag);
  // 弦名とフレット番号は同色・同サイズの場合もあるので、位置で判別する。
  const labels = texts.filter((tag) => attribute(tag, 'fill') === BOARD.stringLabel && Number(attribute(tag, 'x')) < 30);
  const numbers = texts.filter((tag) => attribute(tag, 'fill') === BOARD.fretNumber && Number(attribute(tag, 'y')) < 24);
  expect(labels).toHaveLength(6);
  expect(numbers).toHaveLength(12);
  // ベースラインからフォントサイズ分を見込んでも上に4単位以上残る。
  for (const number of numbers) {
    expect(Number(attribute(number, 'y')) - Number(attribute(number, 'font-size'))).toBeGreaterThanOrEqual(4);
  }
  const circles = [...html.matchAll(/<circle\b[^>]*>/g)].map(([tag]) => tag);
  const visible = circles.filter((tag) => attribute(tag, 'fill') !== 'transparent');
  const openX = Math.min(...visible.map((tag) => Number(attribute(tag, 'cx'))));
  const open = visible.filter((tag) => Number(attribute(tag, 'cx')) === openX);
  expect(open).toHaveLength(6);
  // 弦名の文字幅をフォントサイズ2文字分と見込んで丸との間隔を確保する。
  for (const marker of open) {
    const label = labels.find((tag) => attribute(tag, 'y') === attribute(marker, 'cy'))!;
    expect(label).toBeDefined();
    const right = Number(attribute(label, 'x')) + Number(attribute(label, 'font-size'));
    expect(openX - Number(attribute(marker, 'r')) - right).toBeGreaterThanOrEqual(12);
  }
  const viewBox = attribute(html.slice(0, html.indexOf('>') + 1), 'viewBox').split(' ').map(Number);
  // 透明なタップ領域も含めて表示範囲の内側に収まる。
  for (const circle of circles) {
    const x = Number(attribute(circle, 'cx'));
    const y = Number(attribute(circle, 'cy'));
    const radius = Number(attribute(circle, 'r'));
    expect(x - radius).toBeGreaterThanOrEqual(0);
    expect(y - radius).toBeGreaterThanOrEqual(0);
    expect(x + radius).toBeLessThanOrEqual(viewBox[2]);
    expect(y + radius).toBeLessThanOrEqual(viewBox[3]);
  }
}

describe('指板の左余白と上余白', () => {
  for (const accidental of ['sharp', 'flat', 'both'] as const) {
    for (const displayMode of ['notes', 'intervals'] as const) {
      it(`マップ ${accidental} ${displayMode} で弦名と開放弦が重ならない`, () => {
        assertLayout(renderToStaticMarkup(createElement(FretboardMap, {
          maxFret: 12, accidental, displayMode, rootNote: 'C',
        })));
      });
    }
    it(`ヒートマップ ${accidental} で開放弦の記録が弦名と重ならない`, () => {
      assertLayout(renderToStaticMarkup(createElement(FretboardHeatmap, { maxFret: 12, accidental })));
    });
    it(`練習 ${accidental} で番号とタップ領域が欠けない`, () => {
      assertLayout(renderToStaticMarkup(createElement(Fretboard, {
        maxFret: 12, accidental, highlightPosition: null, feedback: null,
        showLabelAt: () => 'R', onPositionClick: () => {},
      })));
    });
  }

  it('固定弦名を使う場合だけスマホ用の通常ラベルを隠す', () => {
    const html = renderToStaticMarkup(createElement(Fretboard, {
      maxFret: 12, accidental: 'sharp', highlightPosition: null, feedback: null, pinnedStringLabels: true,
    }));
    expect(html.match(/class="hidden sm:block"/g)).toHaveLength(6);
    const pinned = renderToStaticMarkup(createElement(PinnedStringLabels));
    expect(pinned).toContain('pointer-events-none');
    expect(pinned).toContain('w-auto');
    expect(pinned).toContain('preserveAspectRatio="xMinYMid meet"');
  });

  it('小さい見本だけ横スクロール用の最小幅を外す', () => {
    const props = { maxFret: 6, accidental: 'sharp' as const, highlightPosition: null, feedback: null };
    expect(renderToStaticMarkup(createElement(Fretboard, props))).toContain('min-width:300px');
    const compact = renderToStaticMarkup(createElement(Fretboard, { ...props, compact: true }));
    expect(compact).not.toContain('min-width');
    expect(compact).toContain('class="w-full"');
  });
});
