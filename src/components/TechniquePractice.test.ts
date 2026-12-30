import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TechniquePractice } from './TechniquePractice';
import { localizeSource } from '../i18n/source';
import { techniquesEnglish } from '../i18n/techniques';

// Inspect this feature's presentation text without loading unrelated dictionaries.
vi.mock('../i18n/index', () => ({ dictionary: { en: {} } }));

afterEach(() => vi.unstubAllGlobals());
function show(initialPreset?: string, leftHanded = false, values: Record<string,string> = {}) {
  vi.stubGlobal('localStorage', { getItem: (key: string) => values[key] ?? null, setItem: vi.fn() });
  return renderToStaticMarkup(createElement(TechniquePractice, { initialPreset, leftHanded, onClose() {} }));
}
describe('テクニック実践の初期表示', () => {
  it('URLで指定した奏法が保存済み選択より優先される', () => {
    const html = show('hammer', false, { 'gft-option-technique-preset': '6' });
    expect(html).toContain('<option value="0" selected="">ハンマリング</option>');
    expect(html).toContain('5 → 7h');
    expect(html).toContain('aria-label="6弦のTAB譜"');
  });
  it('URL指定がなければ奏法・テンポ・反復・見本音設定と自己評価を復元する', () => {
    const html = show(undefined, false, {
      'gft-option-technique-preset': '1', 'gft-option-technique-bpm': '85',
      'gft-option-technique-repeat': '0', 'gft-option-technique-example': '0',
      'gft-techniques-v1': '{"pull":true}',
    });
    expect(html).toContain('<option value="1" selected="">プリング</option>');
    expect(html).toContain('85 BPM');
    expect(html).not.toContain('type="checkbox" checked=""');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('達成済み・取り消す');
  });
  it('不明なURL指定は保存済みの奏法へ戻り、左利きでの手の役割を示す', () => {
    const html = show('unknown', true, { 'gft-option-technique-preset': '7' });
    expect(html).toContain('<option value="7" selected="">弦移動とミュート</option>');
    expect(html).toContain('押弦は右手、ピッキングは左手');
    expect(html).toContain('滑らかな音程変化や指の動作は再現しません。');
  });
  it('画面と奏法データの全表示文に日本語を残さない英訳を用意する', () => {
    for (const file of ['src/components/TechniquePractice.tsx', 'src/data/techniques.ts']) {
      const messages = localizeSource(readFileSync(file,'utf8'), resolve(file)).messages;
      for (const key of messages) {
        expect(techniquesEnglish[key], key).toBeDefined();
        expect(techniquesEnglish[key], key).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      }
    }
  });
});
