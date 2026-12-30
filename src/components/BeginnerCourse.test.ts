import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BeginnerCourse } from './BeginnerCourse';
import { BEGINNER_STORAGE_KEY, emptyBeginnerProgress } from '../data/beginnerCourse';
import { recordPracticeDay } from '../data/practiceStore';

const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[] }));
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useState(initial: unknown) {
    const index = hooks.cursor++;
    if (!(index in hooks.slots)) hooks.slots[index] = typeof initial === 'function' ? initial() : initial;
    return [hooks.slots[index], (value: unknown) => {
      hooks.slots[index] = typeof value === 'function' ? value(hooks.slots[index]) : value;
    }];
  },
}));
vi.mock('../data/practiceStore', () => ({ recordPracticeDay: vi.fn() }));
type Props = { children?: ReactNode; onClick?: () => void; href?: string; 'aria-current'?: string };
let values: Map<string, string>;
const close = vi.fn();
function view() {
  hooks.cursor = 0;
  return BeginnerCourse({ onClose: close });
}
function elements(node: ReactNode): { type: unknown; props: Props }[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}
function text(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(text).join('');
  return isValidElement<Props>(node) ? text(node.props.children) : '';
}
function click(label: string) {
  const button = elements(view()).find((node) => node.type === 'button' && text(node.props.children) === label);
  expect(button, label).toBeDefined();
  button!.props.onClick!();
}
beforeEach(() => {
  hooks.cursor = 0;
  hooks.slots = [];
  values = new Map();
  vi.clearAllMocks();
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value) });
  vi.stubGlobal('window', { location: { pathname: '/fretboard/' } });
});
afterEach(() => vi.unstubAllGlobals());

describe('beginner course interactions', () => {
  it('shows the first task and all days, completes and undoes, then resumes the next unfinished day', () => {
    let html = renderToStaticMarkup(view());
    expect(html).toContain('今日の達成基準');
    expect(html).toContain('第30日');
    expect(html).toContain('href="/fretboard/?lesson=notes"');
    click('基準を確認して完了にする');
    html = renderToStaticMarkup(view());
    expect(html).toContain('この日の練習を完了にしました。');
    expect(recordPracticeDay).toHaveBeenCalledTimes(1);
    click('この日の完了を取り消す');
    expect(JSON.parse(values.get(BEGINNER_STORAGE_KEY)!).completedDays).toEqual([]);
    click('基準を確認して完了にする');
    expect(recordPracticeDay).toHaveBeenCalledTimes(1);
    hooks.slots = [];
    html = renderToStaticMarkup(view());
    expect(html).toContain('<h2 class="text-lg font-semibold text-ink">押さえた単音を鳴らす</h2>');
  });
  it('selects any day, persists it, and supports the close control', () => {
    click('第25日ペンタトニックを2本の弦で弾く');
    expect(JSON.parse(values.get(BEGINNER_STORAGE_KEY)!).selectedDay).toBe(25);
    hooks.slots = [];
    const html = renderToStaticMarkup(view());
    expect(html).toContain('href="/fretboard/?drill=pentatonic"');
    expect(html).toContain('aria-current="step"');
    click('ホームに戻る');
    expect(close).toHaveBeenCalledOnce();
  });
  it('retains in-memory progress and announces write failures', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('full'); } });
    click('基準を確認して完了にする');
    const html = renderToStaticMarkup(view());
    expect(html).toContain('role="alert"');
    expect(html).toContain('この日の完了を取り消す');
    click('次の未完了日へ');
    expect(renderToStaticMarkup(view())).toContain('<h2 class="text-lg font-semibold text-ink">押さえた単音を鳴らす</h2>');
  });
  it('shows completion and review with all days completed and uses English resource routes', () => {
    const days = Array.from({ length: 30 }, (_, index) => index + 1);
    values.set(BEGINNER_STORAGE_KEY, JSON.stringify({ ...emptyBeginnerProgress(), completedDays: days, recordedDays: days }));
    vi.stubGlobal('window', { location: { pathname: '/fretboard/en/' } });
    const html = renderToStaticMarkup(view());
    expect(html).toContain('30日分の練習を完了しました。');
    expect(html).toContain('href="/fretboard/en/?practice=basic"');
    expect(html).not.toContain('次の未完了日へ');
  });
});
