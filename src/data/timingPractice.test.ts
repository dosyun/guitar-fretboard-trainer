import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { AttackGate, nextTimingBpm, timingVerdict, TimingRound } from './timingPractice';
import { timingPracticeEnglish } from '../i18n/timingPractice';
import { localizeSource } from '../i18n/source';

describe('リズム判定', () => {
  it('±60msの境界を含めて早い・遅い・合った・未検出を分ける', () => {
    expect([-61, -60, 0, 60, 61, null].map(timingVerdict)).toEqual(['early', 'hit', 'hit', 'hit', 'late', 'miss']);
  });
  it('カウントインを採点せず、同じ拍の2回目のアタックを無視する', () => {
    const round = new TimingRound(120, 3000);
    round.attack(2500);
    round.attack(2930);
    round.attack(3010);
    expect(round.results).toEqual([{ beat: 1, offsetMs: -70, verdict: 'early' }]);
  });
  it('拍間の音を隣の拍として拾わず、期限を過ぎた拍を未検出にする', () => {
    const round = new TimingRound(120, 1000);
    round.attack(1250);
    round.expire(1220);
    expect(round.results).toEqual([]);
    round.expire(1221);
    expect(round.results).toEqual([{ beat: 1, offsetMs: null, verdict: 'miss' }]);
    round.attack(1500);
    round.expire(5000);
    expect(round.results).toHaveLength(8);
    expect(round.results.filter(item => item.verdict === 'hit')).toEqual([{ beat: 2, offsetMs: 0, verdict: 'hit' }]);
    expect(round.complete).toBe(true);
  });
  it('高テンポでも1アタックは隣り合う2拍に入らない', () => {
    const round = new TimingRound(180, 1000);
    round.attack(1160);
    expect(round.results).toEqual([]);
    round.attack(1333);
    expect(round.results).toEqual([{ beat: 2, offsetMs: 0, verdict: 'hit' }]);
  });
  it('最後の拍を早めに弾いても最終クリックの前に終了しない', () => {
    const round = new TimingRound(120, 1000);
    for (let index = 0; index < 8; index++) round.attack(950 + index * 500);
    expect(round.complete).toBe(true);
    expect(round.finished(4450)).toBe(false);
    expect(round.finished(4500)).toBe(false);
    expect(round.finished(4721)).toBe(true);
  });
  it('静かな音・持続音・140ms以内の重複を除き、消音後の次のアタックを通す', () => {
    const gate = new AttackGate();
    expect(gate.observe(0.01, 0)).toBe(false);
    expect(gate.observe(0.05, 10)).toBe(true);
    expect(gate.observe(0.05, 50)).toBe(false);
    expect(gate.observe(0.001, 70)).toBe(false);
    expect(gate.observe(0.06, 100)).toBe(false);
    expect(gate.observe(0.001, 200)).toBe(false);
    expect(gate.observe(0.06, 250)).toBe(true);
    expect(gate.observe(NaN, 500)).toBe(false);
  });
  it('自動ONかつ7拍以上のみ5BPM上がり、180BPMで止まる', () => {
    expect(nextTimingBpm(80, 7, true)).toBe(85);
    expect(nextTimingBpm(80, 6, true)).toBe(80);
    expect(nextTimingBpm(80, 8, false)).toBe(80);
    expect(nextTimingBpm(178, 8, true)).toBe(180);
    expect(nextTimingBpm(180, 8, true)).toBe(180);
  });
  it('すべての画面文言に英語辞書がある', () => {
    const file = 'src/components/TimingPractice.tsx';
    for (const key of localizeSource(readFileSync(file, 'utf8'), file).messages) {
      expect(timingPracticeEnglish[key], key).toBeDefined();
    }
  });
});
