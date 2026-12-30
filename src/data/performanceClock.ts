interface PerformanceClockOptions {
  totalBeats: number;
  onBeat: (tick: number, scheduledTimeMs: number) => void;
  onFinish: () => void;
  onSchedule?: (tick: number, scheduledTimeMs: number) => void;
  now?: () => number;
  subdivisions?: number;
}

/** One absolute timeline for audio lookahead and the visible beat; pauses retain phase. */
export function createPerformanceClock(options: PerformanceClockOptions) {
  const now = options.now ?? (() => performance.now());
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let interval = 1000;
  let origin = 0;
  let elapsed = 0;
  let visible = 0;
  let scheduled = 0;
  const pause = () => {
    if (running) elapsed = Math.min(now() - origin, options.totalBeats * interval);
    running = false;
    clearTimeout(timer);
    timer = undefined;
    // Consumers cancel pending sound on pause. Schedule only future beats on resume.
    scheduled = visible;
  };
  const pump = () => {
    if (!running) return;
    const current = now();
    while (scheduled < options.totalBeats && origin + scheduled * interval <= current + 100) {
      const deadline = origin + scheduled * interval;
      if (deadline >= current - 50) options.onSchedule?.(scheduled, Math.max(current, deadline));
      scheduled += 1;
    }
    while (visible < options.totalBeats && origin + visible * interval <= current) {
      options.onBeat(visible, origin + visible * interval);
      visible += 1;
      if (!running) return;
    }
    if (current >= origin + options.totalBeats * interval) {
      elapsed = options.totalBeats * interval;
      running = false;
      options.onFinish();
      return;
    }
    timer = setTimeout(pump, Math.min(25, Math.max(1, origin + visible * interval - current)));
  };
  return {
    start(bpm: number) {
      if (running || !Number.isFinite(bpm) || bpm < 30 || bpm > 180 || visible >= options.totalBeats) return;
      const nextInterval = 60000 / bpm / (options.subdivisions ?? 1);
      elapsed = elapsed / interval * nextInterval;
      interval = nextInterval;
      origin = now() - elapsed;
      running = true;
      pump();
    },
    pause,
    reset() { pause(); elapsed = 0; visible = 0; scheduled = 0; },
    elapsedSeconds() { return (running ? Math.min(now() - origin, options.totalBeats * interval) : elapsed) / 1000; },
  };
}
