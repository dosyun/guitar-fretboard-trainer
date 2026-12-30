import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { deleteTake, listTakes, MAX_TAKE_MS, recordingError, saveTake, TAKE_DB, takeFilename } from './takeStore';
import type { SavedTake } from './takeStore';
import { localizeSource } from '../i18n/source';
import { takeRecorderEnglish } from '../i18n/takeRecorder';

// Model asynchronous request completion and transaction commit/abort separately.
function storageHarness() {
  let rows = new Map<string, SavedTake>();
  let failure: DOMException | null = null;
  const close = vi.fn();
  const transaction = vi.fn(() => {
    const pending = new Map(rows);
    const tx = { error: failure, oncomplete: null as (() => void) | null, onabort: null as (() => void) | null, onerror: null as (() => void) | null,
      objectStore: () => ({
        getAll: () => request([...rows.values()]),
        put: (take: SavedTake) => { pending.set(take.id, take); return request(take.id); },
        delete: (id: string) => { pending.delete(id); return request(undefined); },
      }),
    };
    function request(result: unknown) {
      const req = { result, error: failure };
      queueMicrotask(() => {
        if (failure) tx.onabort?.();
        else { rows = pending; tx.oncomplete?.(); }
      });
      return req;
    }
    return tx;
  });
  const open = vi.fn(() => {
    const request = { result: { close, transaction }, onsuccess: null as (() => void) | null };
    queueMicrotask(() => request.onsuccess?.());
    return request;
  });
  vi.stubGlobal('indexedDB', { open });
  return { open, transaction, close, fail: (error: DOMException) => { failure = error; } };
}

const take = (id = 'one', createdAt = 1): SavedTake => ({ id, name: 'テイク', createdAt, durationMs: 1000, blob: new Blob(['audio'], { type: 'audio/webm;codecs=opus' }) });
afterEach(() => vi.unstubAllGlobals());

describe('録音の専用保存領域', () => {
  let db: ReturnType<typeof storageHarness>;
  beforeEach(() => { db = storageHarness(); });

  it('明示保存した音声だけを専用DBで読み書きし、新しい順に並べる', async () => {
    expect(await listTakes()).toEqual([]);
    const first = take();
    await saveTake(first);
    await saveTake(take('two', 20));
    expect((await listTakes()).map((item) => item.id)).toEqual(['two', 'one']);
    expect((await listTakes())[1].blob).toBe(first.blob);
    expect(db.open).toHaveBeenCalledWith(TAKE_DB, 1);
    expect(db.transaction).toHaveBeenCalledWith('takes', 'readwrite');
    expect(db.close).toHaveBeenCalledTimes(5);
  });

  it('名前の更新と個別削除がほかの音声を保持する', async () => {
    await saveTake(take());
    await saveTake(take('two'));
    await saveTake({ ...take(), name: '  変更後  ' });
    expect((await listTakes()).find((item) => item.id === 'one')?.name).toBe('変更後');
    await deleteTake('one');
    expect((await listTakes()).map((item) => item.id)).toEqual(['two']);
  });

  it('容量不足でトランザクションが中断した場合は成功扱いにしない', async () => {
    db.fail(new DOMException('full', 'QuotaExceededError'));
    await expect(saveTake(take())).rejects.toMatchObject({ name: 'QuotaExceededError' });
    expect(db.close).toHaveBeenCalledOnce();
  });

  it('空音声・非音声・60秒超過・不正な名前をDBを開く前に拒否する', async () => {
    for (const invalid of [
      { ...take(), blob: new Blob() },
      { ...take(), blob: new Blob(['text'], { type: 'text/plain' }) },
      { ...take(), durationMs: MAX_TAKE_MS + 1 },
      { ...take(), durationMs: NaN },
      { ...take(), name: ' ' },
      { ...take(), name: 'a'.repeat(81) },
    ]) await expect(saveTake(invalid)).rejects.toThrow();
    expect(db.open).not.toHaveBeenCalled();
  });

  it('保存非対応を明示して失敗する', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expect(listTakes()).rejects.toThrow('音声をダウンロード');
  });
});

it('形式に応じた安全なファイル名を使う', () => {
  expect(takeFilename({ name: '../a:b? ', blob: new Blob([], { type: 'audio/mp4' }) })).toBe('.._a_b_.m4a');
  expect(takeFilename({ name: '', blob: new Blob([], { type: 'audio/ogg' }) })).toBe('take.ogg');
  expect(takeFilename(take())).toBe('テイク.webm');
});

it('容量不足と権限拒否の復旧方法を区別する', () => {
  expect(recordingError(new DOMException('', 'QuotaExceededError'))).toContain('保存容量');
  expect(recordingError(new DOMException('', 'NotAllowedError'))).toContain('権限');
  expect(recordingError(null)).toContain('ダウンロード');
});

it('追加画面・保存エラーの全文言に英語辞書がある', () => {
  for (const file of ['src/components/TakeRecorder.tsx', 'src/data/takeStore.ts']) {
    for (const key of localizeSource(readFileSync(file, 'utf8'), file).messages) expect(takeRecorderEnglish[key], key).toBeDefined();
  }
});
