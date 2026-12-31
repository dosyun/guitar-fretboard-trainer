export const TIMING_BEATS = 8;
export const COUNT_IN = 4;
export const TIMING_TOLERANCE = 60;
export const MIN_BPM = 40;
export const MAX_BPM = 180;
export const PASS_BEATS = 7;
export type TimingResult = { beat: number; offsetMs: number | null; verdict: 'early' | 'late' | 'hit' | 'miss' };

export function timingVerdict(offsetMs: number | null): TimingResult['verdict'] {
  if (offsetMs === null) return 'miss';
  return Math.abs(offsetMs) <= TIMING_TOLERANCE ? 'hit' : offsetMs < 0 ? 'early' : 'late';
}

/** 1拍1回だけ確定する。入力と期限の判定は同じ補正後の時刻を使う。 */
export class TimingRound {
  readonly results: TimingResult[] = [];
  readonly intervalMs: number;
  readonly windowMs: number;
  readonly bpm: number;
  readonly firstBeatMs: number;
  constructor(bpm: number, firstBeatMs: number) {
    this.bpm = bpm;
    this.firstBeatMs = firstBeatMs;
    this.intervalMs = 60000 / Math.max(MIN_BPM, Math.min(MAX_BPM, bpm));
    this.windowMs = Math.min(220, this.intervalMs * 0.45);
  }
  attack(timeMs: number) {
    const index = Math.round((timeMs - this.firstBeatMs) / this.intervalMs);
    if (index < 0 || index >= TIMING_BEATS || this.results.some(item => item.beat === index + 1)) return;
    const offsetMs = timeMs - (this.firstBeatMs + index * this.intervalMs);
    if (Math.abs(offsetMs) > this.windowMs) return;
    this.results.push({ beat: index + 1, offsetMs: Math.round(offsetMs) || 0, verdict: timingVerdict(offsetMs) });
  }
  expire(timeMs: number) {
    for (let index = 0; index < TIMING_BEATS; index++) {
      if (timeMs <= this.firstBeatMs + index * this.intervalMs + this.windowMs) break;
      if (!this.results.some(item => item.beat === index + 1)) {
        this.results.push({ beat: index + 1, offsetMs: null, verdict: 'miss' });
      }
    }
  }
  get complete() { return this.results.length === TIMING_BEATS; }
  finished(timeMs: number) {
    return this.complete && timeMs > this.firstBeatMs + (TIMING_BEATS - 1) * this.intervalMs + this.windowMs;
  }
}

/** 音量の立ち上がりを検出。持続音と短時間の二重検出を抑える。 */
export class AttackGate {
  private previous = 0;
  private lastAttack = -Infinity;
  observe(rms: number, timeMs: number): boolean {
    if (!Number.isFinite(rms) || rms < 0 || !Number.isFinite(timeMs)) return false;
    const attack = rms >= 0.015 && rms > this.previous * 1.8 && timeMs - this.lastAttack >= 140;
    this.previous = rms;
    if (attack) this.lastAttack = timeMs;
    return attack;
  }
}

export function nextTimingBpm(bpm: number, correct: number, enabled: boolean): number {
  return Math.max(MIN_BPM, Math.min(MAX_BPM, bpm + (enabled && correct >= PASS_BEATS ? 5 : 0)));
}
