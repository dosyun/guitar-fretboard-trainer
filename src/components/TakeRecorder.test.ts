import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ReactElement, ReactNode } from 'react';
import type { SavedTake, TakeLesson } from '../data/takeStore';

type Effect = { deps: unknown[]; cleanup?: () => void };
const harness = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0, effects: [] as (() => void)[],
  start: vi.fn(), stop: vi.fn(), list: vi.fn(), save: vi.fn(), remove: vi.fn(),
}));
vi.mock('react', async () => ({
  ...await vi.importActual('react'),
  useState(initial: unknown) {
    const index = harness.cursor++;
    if (!(index in harness.slots)) harness.slots[index] = initial;
    return [harness.slots[index], (value: unknown) => {
      harness.slots[index] = typeof value === 'function' ? value(harness.slots[index]) : value;
    }];
  },
  useRef(initial: unknown) {
    const index = harness.cursor++;
    if (!(index in harness.slots)) harness.slots[index] = { current: initial };
    return harness.slots[index];
  },
  useEffect(effect: () => void | (() => void), deps: unknown[]) {
    const index = harness.cursor++;
    const prior = harness.slots[index] as Effect | undefined;
    if (prior && prior.deps.length === deps.length && prior.deps.every((v, i) => Object.is(v, deps[i]))) return;
    const slot: Effect = { deps };
    harness.slots[index] = slot;
    harness.effects.push(() => { prior?.cleanup?.(); slot.cleanup = effect() || undefined; });
  },
}));
vi.mock('../hooks/useGuitarMic', () => ({ useGuitarMic: () => ({ active: true, pending: false, error: '', start: harness.start, stop: harness.stop }) }));
vi.mock('../data/takeStore', async () => ({
  ...await vi.importActual('../data/takeStore'), listTakes: harness.list, saveTake: harness.save, deleteTake: harness.remove,
}));
vi.mock('../i18n', () => ({ t: (key: string, ...values: unknown[]) => key.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)])) }));
import { TakeRecorder } from './TakeRecorder';

class FakeRecorder {
  static current: FakeRecorder;
  static isTypeSupported() { return true; }
  state = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable?: (event: { data: Blob }) => void;
  onstop?: () => void;
  constructor() { FakeRecorder.current = this; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['audio'], { type: this.mimeType }) });
    this.onstop?.();
  }
}
function render(lesson?: TakeLesson, courseDay?: string) {
  harness.cursor = 0;
  const tree = TakeRecorder({ lesson, courseDay });
  harness.effects.splice(0).forEach((run) => run());
  return tree;
}
type Node = ReactElement<{ children?: ReactNode; onClick?: () => void; onChange?: (event: { target: { value: string } }) => void; value?: string; disabled?: boolean }>;
function nodes(tree: ReactNode): Node[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object' || !('props' in tree)) return [];
  const node = tree as Node;
  return [node, ...nodes(node.props.children)];
}
function text(tree: ReactNode): string {
  if (Array.isArray(tree)) return tree.map(text).join('');
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
  return tree && typeof tree === 'object' && 'props' in tree ? text((tree as Node).props.children) : '';
}
function click(tree: ReactNode, label: string) {
  const button = nodes(tree).find((node) => node.type === 'button' && text(node.props.children) === label);
  expect(button, label).toBeDefined();
  expect(button?.props.disabled).toBeFalsy();
  button?.props.onClick?.();
}
const tick = async () => { await Promise.resolve(); await Promise.resolve(); };
beforeEach(() => {
  harness.slots = []; harness.cursor = 0; harness.effects = [];
  harness.start.mockReset().mockResolvedValue({}); harness.stop.mockReset();
  harness.list.mockReset().mockResolvedValue([]); harness.save.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('MediaRecorder', FakeRecorder);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  vi.stubGlobal('window', Object.assign(new EventTarget(), { confirm: vi.fn(() => true) }));
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => {
  harness.slots.forEach((slot) => { if (slot && typeof slot === 'object' && 'cleanup' in slot) (slot as Effect).cleanup?.(); });
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

it('コースの録音は開始時の日を記録し、同じ日の録音だけを比較する', async () => {
  const row = (id: string, day: number, courseDay?: string): SavedTake => ({
    id, name: id, createdAt: day * 86400000, durationMs: 1000, blob: new Blob(['audio']), courseDay,
  });
  harness.list.mockResolvedValue([row('other-day', 22, 'rock-2'), row('this-week', 21, 'rock-1'),
    row('last-week', 14, 'rock-1'), row('legacy', 10)]);
  render(undefined, 'rock-1'); await tick();
  let tree = render(undefined, 'rock-1');
  const list = nodes(tree).find(node => node.type === 'ul');
  expect(text(list)).toContain('this-week');
  expect(text(list)).toContain('last-week');
  expect(text(list)).not.toContain('other-day');
  expect(text(list)).not.toContain('legacy');
  click(tree, '最新と前週をA/Bにセット');
  click(tree, '録音を開始'); await tick();
  tree = render(undefined, 'rock-2');
  click(tree, '録音を停止');
  click(render(), 'この端末に保存'); await tick();
  expect(harness.save.mock.calls[0][0].courseDay).toBe('rock-1');
});

it('明示開始時の教材とテンポを固定し、画面の教材が変わっても未保存音声を保持する', async () => {
  const lesson = { id: 'one', title: '課題1', bpm: 80 };
  let tree = render(lesson);
  expect(harness.start).not.toHaveBeenCalled();
  const before = Date.now();
  click(tree, '録音を開始');
  lesson.bpm = 100;
  await tick();
  tree = render({ id: 'two', title: '課題2', bpm: 120 });
  click(tree, '録音を停止');
  tree = render();
  expect(text(tree)).toContain('課題1 · 80 BPM');
  expect(harness.save).not.toHaveBeenCalled();
  click(tree, 'この端末に保存');
  await tick();
  const saved = harness.save.mock.calls[0][0] as SavedTake;
  expect(saved.lesson).toEqual({ id: 'one', title: '課題1', bpm: 80 });
  expect(saved.createdAt).toBeGreaterThanOrEqual(before);
  expect(saved.blob.size).toBeGreaterThan(0);
});

it('教材を絞り、前週の録音を一度の操作でA/Bへ設定する', async () => {
  const lesson = { id: 'one', title: '課題1', bpm: 80 };
  const row = (id: string, day: number, metadata?: TakeLesson): SavedTake => ({ id, name: id, createdAt: day * 86400000, durationMs: 1000, blob: new Blob(['audio']), lesson: metadata });
  harness.list.mockResolvedValue([row('latest', 20, lesson), row('previous', 13, lesson), row('other', 12, { ...lesson, id: 'two', title: '課題2' }), row('legacy', 1)]);
  render(lesson); await tick();
  let tree = render(lesson);
  const list = nodes(tree).find((node) => node.type === 'ul');
  expect(text(list)).not.toContain('課題2');
  expect(text(list)).not.toContain('legacy');
  click(tree, '最新と前週をA/Bにセット');
  tree = render(lesson);
  const selects = nodes(tree).filter((node) => node.type === 'select');
  expect(selects.map((node) => node.props.value)).toEqual(['current', 'latest', 'previous']);
  expect(text(tree)).toContain('最新録音の7日前±2日');
  tree = render({ ...lesson, id: 'two', title: '課題2' });
  expect(text(tree)).toContain('この期間に同じ教材の録音はありません。');
  expect(nodes(tree).some((node) => node.type === 'button' && text(node) === 'Aを再生')).toBe(false);
});
