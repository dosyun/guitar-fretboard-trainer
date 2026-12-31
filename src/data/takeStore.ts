export interface TakeLesson {
  id: string;
  title: string;
  bpm: number;
}

export interface SavedTake {
  id: string;
  name: string;
  createdAt: number;
  durationMs: number;
  blob: Blob;
  lesson?: TakeLesson;
  courseDay?: string;
}

export const TAKE_DB = 'gft-recorded-takes-v1';
const STORE = 'takes';
export const MAX_TAKE_MS = 60_000;

// Undefined includes legacy takes; null selects only takes without a lesson.
export function filterTakes(takes: SavedTake[], lessonId?: string | null): SavedTake[] {
  return takes.filter((take) => lessonId === undefined || (lessonId === null ? !take.lesson : take.lesson?.id === lessonId));
}

export function previousWeekTakes(takes: SavedTake[], lessonId: string) {
  return previousWeekPair(filterTakes(takes, lessonId));
}

export function previousWeekPair(takes: SavedTake[]) {
  const matching = [...takes].sort((a, b) => b.createdAt - a.createdAt);
  const latest = matching[0] ?? null;
  if (!latest) return null;
  const day = 24 * 60 * 60 * 1000;
  const target = latest.createdAt - 7 * day;
  const from = target - 2 * day;
  const to = target + 2 * day;
  const previous = matching.filter((take) => take.id !== latest.id && take.createdAt >= from && take.createdAt <= to)
    .sort((a, b) => Math.abs(a.createdAt - target) - Math.abs(b.createdAt - target) || b.createdAt - a.createdAt)[0] ?? null;
  return { latest, previous, from, to };
}

export function recordingError(error: unknown): string {
  const name = error instanceof Error || (typeof error === 'object' && error !== null && 'name' in error)
    ? String(error.name) : '';
  if (name === 'QuotaExceededError') return '保存容量が足りません。不要な録音を削除するか、音声をダウンロードしてください。';
  if (name === 'NotAllowedError' || name === 'SecurityError') return '録音または保存が許可されていません。ブラウザの権限と設定を確認してください。';
  return '録音または保存に失敗しました。音声をダウンロードしてから、もう一度お試しください。';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('このブラウザでは録音を保存できません。音声をダウンロードしてください。'));
      return;
    }
    const request = indexedDB.open(TAKE_DB, 1);
    let rejected = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      rejected = true;
      reject(new Error('別のタブが録音の保存を使用しています。別のタブを閉じて再度お試しください。'));
    };
    request.onsuccess = () => {
      if (rejected) request.result.close();
      else resolve(request.result);
    };
  });
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    try {
      const transaction = database.transaction(STORE, mode);
      const request = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => { database.close(); resolve(request.result); };
      transaction.onabort = transaction.onerror = () => { database.close(); reject(transaction.error ?? request.error); };
    } catch (error) {
      database.close();
      reject(error);
    }
  });
}

export async function listTakes(): Promise<SavedTake[]> {
  const takes = await transact<SavedTake[]>('readonly', (store) => store.getAll());
  return takes.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveTake(take: SavedTake): Promise<void> {
  if (!take.id || !take.name.trim() || take.name.length > 80 || !(take.blob instanceof Blob)
    || take.blob.size === 0 || !take.blob.type.startsWith('audio/')
    || !Number.isFinite(take.durationMs) || take.durationMs <= 0 || take.durationMs > MAX_TAKE_MS
    || !Number.isFinite(take.createdAt)
    || (take.lesson !== undefined && (!take.lesson.id.trim() || !take.lesson.title.trim()
      || !Number.isFinite(take.lesson.bpm) || take.lesson.bpm <= 0))) throw new Error('録音データまたは名前が不正です。');
  await transact('readwrite', (store) => store.put({ ...take, name: take.name.trim() }));
}

export async function deleteTake(id: string): Promise<void> {
  await transact('readwrite', (store) => store.delete(id));
}

export function takeFilename(take: Pick<SavedTake, 'name' | 'blob'>): string {
  const cleaned = Array.from(take.name, (char) => char.charCodeAt(0) < 32 ? '_' : char).join('');
  const name = cleaned.replace(/[<>:"/\\|?*]/g, '_').replace(/[. ]+$/, '').slice(0, 80) || 'take';
  const extension = take.blob.type.includes('mp4') ? 'm4a' : take.blob.type.includes('ogg') ? 'ogg' : 'webm';
  return `${name}.${extension}`;
}
