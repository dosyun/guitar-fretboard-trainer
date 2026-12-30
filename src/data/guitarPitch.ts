const MIN_HZ = 70;
const MAX_HZ = 1200;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** オクターブを含む音名。中央のCはC4 (MIDI 60)。 */
export function midiLabel(midi: number): string {
  const rounded = Math.round(midi);
  return `${NOTE_NAMES[((rounded % 12) + 12) % 12]}${Math.floor(rounded / 12) - 1}`;
}

export function describePitch(hz: number, targetMidi?: number): { midi: number; name: string; cents: number } {
  const exactMidi = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(exactMidi);
  return {
    midi,
    name: midiLabel(midi),
    cents: Math.round(100 * (exactMidi - (targetMidi ?? midi))) || 0,
  };
}

/**
 * 単音用のYIN差分。4096サンプルを想定し、外部状態を持たない。
 * 最良の谷と同等のうち最短の周期を選び、倍音・周期の整数倍の誤検出を抑える。
 * DCと小音量・非周期信号は除外する。複数音の分離は行わない。
 */
export function detectGuitarPitch(samples: Float32Array, sampleRate: number): number | null {
  if (!Number.isFinite(sampleRate) || sampleRate < MAX_HZ * 2) return null;
  const maxLag = Math.ceil(sampleRate / MIN_HZ);
  const minLag = Math.max(2, Math.floor(sampleRate / MAX_HZ));
  const windowSize = samples.length - maxLag - 1;
  if (windowSize < maxLag) return null;

  let mean = 0;
  for (let i = 0; i < samples.length; i++) {
    if (!Number.isFinite(samples[i])) return null;
    mean += samples[i];
  }
  mean /= samples.length;
  let energy = 0;
  for (let i = 0; i < samples.length; i++) energy += (samples[i] - mean) ** 2;
  if (energy / samples.length < 0.003 ** 2) return null;

  // 同じ窓幅で各ラグを比較。差分を取るためDC成分は自動的に相殺される。
  const normalized = new Float64Array(maxLag + 2);
  normalized[0] = 1;
  let runningSum = 0;
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    let difference = 0;
    for (let i = 0; i < windowSize; i++) {
      const delta = samples[i] - samples[i + lag];
      difference += delta * delta;
    }
    runningSum += difference;
    normalized[lag] = runningSum > 0 ? difference * lag / runningSum : 1;
  }

  // 高音は周期の端数が大きい。整数ラグだけの比較では2周期の方が
  // 谷に近くなり、1オクターブ低く誤るため谷の深さも補間する。
  const valleyDepth = (lag: number): number => {
    const left = normalized[lag - 1];
    const center = normalized[lag];
    const right = normalized[lag + 1];
    const curvature = left - 2 * center + right;
    return curvature > 0 ? center - (left - right) ** 2 / (8 * curvature) : center;
  };
  let best = 1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (normalized[lag] <= normalized[lag - 1] && normalized[lag] < normalized[lag + 1]) {
      best = Math.min(best, Math.max(0, valleyDepth(lag)));
    }
  }
  if (best > 0.15) return null;

  // 絶対誤差だけで比較すると、弱い基音を持つ音を1オクターブ高く拾いやすい。
  const threshold = Math.min(0.15, best * 1.25 + 0.002);
  for (let lag = minLag; lag <= maxLag; lag++) {
    const left = normalized[lag - 1];
    const center = normalized[lag];
    const right = normalized[lag + 1];
    if (center > left || center >= right || valleyDepth(lag) > threshold) continue;
    const denominator = left - 2 * center + right;
    const offset = denominator > 0 ? (left - right) / (2 * denominator) : 0;
    const hz = sampleRate / (lag + offset);
    // 境界の丸め誤差のみ許容し、返す値は対応帯域内に収める。
    if (hz < MIN_HZ * 0.999 || hz > MAX_HZ * 1.001) return null;
    return Math.max(MIN_HZ, Math.min(MAX_HZ, hz));
  }
  return null;
}
