import { describe, expect, it } from 'vitest';
import { describePitch, detectGuitarPitch, midiLabel } from './guitarPitch';

function wave(hz: number, sampleRate: number, harmonics = [0.5], decay = 0, noise = 0, dc = 0): Float32Array {
  let seed = 42;
  return Float32Array.from({ length: 4096 }, (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tone = harmonics.reduce((sum, amplitude, harmonic) => (
      sum + amplitude * Math.sin(2 * Math.PI * hz * (harmonic + 1) * i / sampleRate + 0.2)
    ), 0);
    return dc + tone * Math.exp(-decay * i / sampleRate) + noise * (seed / 2 ** 31 - 1);
  });
}

function expectPitch(samples: Float32Array, sampleRate: number, expectedHz: number, toleranceCents = 3) {
  const actual = detectGuitarPitch(samples, sampleRate);
  expect(actual).not.toBeNull();
  expect(Math.abs(1200 * Math.log2(actual! / expectedHz))).toBeLessThan(toleranceCents);
}

describe('ギター単音の音高推定', () => {
  for (const sampleRate of [44100, 48000]) {
    it.each([40, 45, 50, 55, 59, 64])(`${sampleRate}Hzで開放弦MIDI %iを検出する`, (midi) => {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      expectPitch(wave(hz, sampleRate), sampleRate, hz);
    });

    it.each([70, 73.416, 87.307, 233.082, 466.164, 987.767, 1200])(`${sampleRate}Hzで帯域内の%iHzを検出する`, (hz) => {
      expectPitch(wave(hz, sampleRate), sampleRate, hz);
    });

    it.each([82.407, 110, 329.628, 880])(`${sampleRate}Hzで倍音が強い減衰音%iHzの基音を検出する`, (hz) => {
      expectPitch(wave(hz, sampleRate, [0.15, 0.65, 0.25, 0.1], 7, 0.015, 0.2), sampleRate, hz, 5);
    });

    it('雑音だけ・無音・DCだけ・ごく小さい信号を除外する', () => {
      expect(detectGuitarPitch(wave(0, sampleRate, [], 0, 0.4), sampleRate)).toBeNull();
      expect(detectGuitarPitch(new Float32Array(4096), sampleRate)).toBeNull();
      expect(detectGuitarPitch(new Float32Array(4096).fill(0.7), sampleRate)).toBeNull();
      expect(detectGuitarPitch(wave(110, sampleRate, [0.001]), sampleRate)).toBeNull();
    });

    it.each([-35, 28])(`${sampleRate}Hzで低音弦の%iセントのズレを表示する`, (cents) => {
      const hz = 440 * 2 ** ((40 - 69) / 12 + cents / 1200);
      const detected = detectGuitarPitch(wave(hz, sampleRate, [0.4, 0.2], 4, 0.01), sampleRate);
      expect(detected).not.toBeNull();
      expect(describePitch(detected!, 40)).toEqual({ midi: 40, name: 'E2', cents });
    });
  }

  it('無効な入力と短すぎるフレームは除外する', () => {
    expect(detectGuitarPitch(new Float32Array(128), 44100)).toBeNull();
    expect(detectGuitarPitch(wave(110, 44100), 0)).toBeNull();
    expect(detectGuitarPitch(wave(110, 44100), NaN)).toBeNull();
    expect(detectGuitarPitch(new Float32Array(4096).fill(NaN), 44100)).toBeNull();
  });
});

describe('音名とセントの表示', () => {
  it.each([[40, 'E2'], [45, 'A2'], [50, 'D3'], [55, 'G3'], [59, 'B3'], [64, 'E4'], [61, 'C#4'], [0, 'C-1']])(
    'MIDI %iを%sと表示する', (midi, name) => expect(midiLabel(midi as number)).toBe(name),
  );

  it('最寄りの音名に対する高低を符号付き整数で返す', () => {
    expect(describePitch(440)).toEqual({ midi: 69, name: 'A4', cents: 0 });
    expect(describePitch(440 * 2 ** (23.4 / 1200))).toEqual({ midi: 69, name: 'A4', cents: 23 });
    expect(describePitch(440 * 2 ** (-31.7 / 1200))).toEqual({ midi: 69, name: 'A4', cents: -32 });
  });

  it('目標からのセント差と検出した音名を別々に返す', () => {
    expect(describePitch(440 * 2 ** (110 / 1200), 69)).toEqual({ midi: 70, name: 'A#4', cents: 110 });
    expect(describePitch(220, 69)).toEqual({ midi: 57, name: 'A3', cents: -1200 });
  });
});
