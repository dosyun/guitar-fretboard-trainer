import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type EffectSlot = { deps: unknown[]; effect: () => void | (() => void); cleanup?: () => void };
const runtime = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0, effects: [] as (() => void)[] }));
vi.mock('../i18n', () => ({ t: (key: string) => key }));
// 既存のフックテストと同じくReact境界のみ置換し、非同期処理とイベントは実行する。
vi.mock('react', () => {
  const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  return {
    useState(initial: unknown) {
      const index = runtime.cursor++;
      if (!(index in runtime.slots)) runtime.slots[index] = initial;
      return [runtime.slots[index], (value: unknown) => { runtime.slots[index] = value; }];
    },
    useRef(initial: unknown) {
      const index = runtime.cursor++;
      if (!(index in runtime.slots)) runtime.slots[index] = { current: initial };
      return runtime.slots[index];
    },
    useCallback(callback: unknown, deps: unknown[]) {
      const index = runtime.cursor++;
      const previous = runtime.slots[index] as { deps: unknown[]; callback: unknown } | undefined;
      if (!previous || !same(previous.deps, deps)) runtime.slots[index] = { deps, callback };
      return (runtime.slots[index] as { callback: unknown }).callback;
    },
    useEffect(effect: EffectSlot['effect'], deps: unknown[]) {
      const index = runtime.cursor++;
      const previous = runtime.slots[index] as EffectSlot | undefined;
      if (previous && same(previous.deps, deps)) return;
      const slot: EffectSlot = { deps, effect };
      runtime.slots[index] = slot;
      runtime.effects.push(() => { previous?.cleanup?.(); slot.cleanup = effect() || undefined; });
    },
  };
});
import { useGuitarMic as runGuitarMic } from './useGuitarMic';

function render() {
  runtime.cursor = 0;
  const result = runGuitarMic();
  runtime.effects.splice(0).forEach((effect) => effect());
  return result;
}
function effectSlots() {
  return runtime.slots.filter((slot): slot is EffectSlot => !!slot && typeof slot === 'object' && 'effect' in slot);
}
function unmount() { effectSlots().forEach((slot) => slot.cleanup?.()); }
function deferred() {
  let resolve!: (stream: MediaStream) => void;
  let reject!: (cause: unknown) => void;
  const promise = new Promise<MediaStream>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function fakeStream() {
  const tracks = [0, 1].map(() => Object.assign(new EventTarget(), { readyState: 'live', stop: vi.fn() }));
  const stream = { getTracks: () => tracks, getAudioTracks: () => tracks } as unknown as MediaStream;
  return { stream, tracks };
}
let getUserMedia: ReturnType<typeof vi.fn<(constraints: MediaStreamConstraints) => Promise<MediaStream>>>;
let browserDocument: EventTarget & { hidden: boolean };
beforeEach(() => {
  runtime.slots = []; runtime.cursor = 0; runtime.effects = [];
  getUserMedia = vi.fn();
  browserDocument = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', browserDocument);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
});
afterEach(() => { unmount(); vi.unstubAllGlobals(); });

describe('useGuitarMic', () => {
  it('操作時だけ音楽向け設定で取得し、二重開始と再描画で重複取得しない', async () => {
    const acquisition = deferred(); getUserMedia.mockReturnValue(acquisition.promise);
    const first = render();
    expect(getUserMedia).not.toHaveBeenCalled();
    const pending = first.start();
    expect(render().start()).toBe(pending);
    expect(render()).toMatchObject({ active: false, pending: true, error: '' });
    const mic = fakeStream(); acquisition.resolve(mic.stream);
    expect(await pending).toBe(mic.stream);
    expect(await render().start()).toBe(mic.stream);
    expect(getUserMedia).toHaveBeenCalledExactlyOnceWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false,
    });
    expect(render()).toMatchObject({ active: true, pending: false });
    expect(render().stop).toBe(first.stop);
    first.stop();
    expect(render()).toMatchObject({ active: false, pending: false });
    mic.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce());
  });

  it.each(['stop', 'hidden', 'pagehide', 'unmount'])('%s後の遅延許可を解放する', async (action) => {
    const acquisition = deferred(); getUserMedia.mockReturnValue(acquisition.promise);
    const mic = fakeStream(); const hook = render(); const pending = hook.start();
    if (action === 'stop') hook.stop();
    if (action === 'hidden') { browserDocument.hidden = true; document.dispatchEvent(new Event('visibilitychange')); }
    if (action === 'pagehide') window.dispatchEvent(new Event('pagehide'));
    if (action === 'unmount') unmount();
    acquisition.resolve(mic.stream);
    expect(await pending).toBeNull();
    mic.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce());
    if (action !== 'unmount') expect(render()).toMatchObject({ active: false, pending: false });
  });

  it.each(['hidden', 'pagehide', 'ended', 'unmount'])('取得済みでも%sで全トラックを停止する', async (action) => {
    const mic = fakeStream(); getUserMedia.mockResolvedValue(mic.stream);
    await render().start();
    if (action === 'hidden') { browserDocument.hidden = true; document.dispatchEvent(new Event('visibilitychange')); }
    if (action === 'pagehide') window.dispatchEvent(new Event('pagehide'));
    if (action === 'ended') mic.tracks[0].dispatchEvent(new Event('ended'));
    if (action === 'unmount') unmount();
    mic.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce());
  });

  it('中断直後の再開を、古い許可や拒否で上書きしない', async () => {
    const old = deferred(); const current = deferred();
    getUserMedia.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const hook = render(); const previous = hook.start(); hook.stop(); const next = hook.start();
    old.reject({ name: 'NotAllowedError' }); await previous;
    expect(render()).toMatchObject({ pending: true, error: '' });
    const mic = fakeStream(); current.resolve(mic.stream); await next;
    expect(render()).toMatchObject({ active: true, pending: false, error: '' });
  });

  it('再開後に届いた旧ストリームだけを停止する', async () => {
    const old = deferred(); const current = deferred();
    getUserMedia.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const hook = render(); const previous = hook.start(); hook.stop(); const next = hook.start();
    const mic = fakeStream(); current.resolve(mic.stream); await next;
    const stale = fakeStream(); old.resolve(stale.stream); await previous;
    stale.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce());
    mic.tracks.forEach((track) => expect(track.stop).not.toHaveBeenCalled());
    expect(render()).toMatchObject({ active: true, pending: false });
  });

  it('StrictModeのeffect再設定後も取得し、古い許可は破棄する', async () => {
    const old = deferred(); const current = deferred();
    getUserMedia.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
    const previous = render().start();
    unmount(); effectSlots().forEach((slot) => { slot.cleanup = slot.effect() || undefined; });
    const next = render().start();
    const stale = fakeStream(); old.resolve(stale.stream); expect(await previous).toBeNull();
    const mic = fakeStream(); current.resolve(mic.stream); expect(await next).toBe(mic.stream);
    stale.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce());
    expect(render().active).toBe(true);
  });

  it.each([
    ['NotAllowedError', '許可されていません'], ['NotFoundError', '見つかりません'],
    ['NotReadableError', '使用できません'],
  ])('%sを説明し、再試行できる', async (name, text) => {
    getUserMedia.mockRejectedValueOnce({ name });
    expect(await render().start()).toBeNull();
    expect(render().error).toContain(text);
    expect(render().pending).toBe(false);
    const mic = fakeStream(); getUserMedia.mockResolvedValue(mic.stream);
    await render().start(); expect(render()).toMatchObject({ active: true, error: '' });
  });

  it('非対応端末と非表示で取得を開始しない', async () => {
    vi.stubGlobal('navigator', {});
    expect(await render().start()).toBeNull();
    expect(render().error).toContain('対応ブラウザ');
    browserDocument.hidden = true;
    expect(await render().start()).toBeNull();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('生きた音声トラックがない取得結果を解放する', async () => {
    const mic = fakeStream(); mic.tracks.forEach((track) => { track.readyState = 'ended'; });
    getUserMedia.mockResolvedValue(mic.stream);
    expect(await render().start()).toBeNull();
    mic.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce());
    expect(render()).toMatchObject({ active: false, pending: false });
    expect(render().error).not.toBe('');
  });
});
