import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PerformancePractice } from './PerformancePractice';

afterEach(() => vi.unstubAllGlobals());

function storage(values: Record<string, string>) {
  const setItem = vi.fn();
  vi.stubGlobal('localStorage', { getItem: (key: string) => values[key] ?? null, setItem });
  return setItem;
}

describe('演奏練習の初期設定', () => {
  it('検索からの伴奏を再開でき、明示した別の練習があれば優先する', () => {
    storage({ 'gft-option-backing-sequence': 'play:c,g,am,f', 'gft-custom-backing-v1': '["am","e"]' });
    const show = (initialPreset?: string) => renderToStaticMarkup(createElement(PerformancePractice, { mode: 'backing', initialPreset, onClose: () => {} }));
    expect(show()).toContain('<option value="temporary" selected="">今回のコード進行</option>');
    expect(show('custom')).toContain('<option value="custom" selected="">自作のコード進行</option>');
  });
  it('明示されたストローク練習は保存済みパターンより優先する', () => {
    storage({ 'gft-option-rhythm-pattern': '1', 'gft-option-performance-rhythm-bpm': '90', 'gft-option-performance-backing-bpm': '170', 'gft-option-performance-click': '0' });
    const html = renderToStaticMarkup(createElement(PerformancePractice, { mode: 'rhythm', initialPreset: 'stroke', onClose: () => {} }));
    expect(html).toContain('<option value="3" selected="">ストロークの基礎</option>');
    expect(html).toContain('<option value="90" selected="">90</option>');
    expect(html).not.toContain('type="checkbox" checked=""');
    const backing = renderToStaticMarkup(createElement(PerformancePractice, { mode: 'backing', onClose: () => {} }));
    expect(backing).toContain('<option value="170" selected="">170</option>');
  });
  it('ブルースの検索URLから反復とシャッフルを選択して開く', () => {
    storage({ 'gft-option-backing-preset': '2' });
    const html = renderToStaticMarkup(createElement(PerformancePractice, { mode: 'backing', initialPreset: 'blues', onClose: () => {} }));
    expect(html).toContain('<option value="blues" selected="">12小節ブルース</option>');
    expect(html).toContain('シャッフル');
    expect(html).toContain(' / ∞');
  });
  it('一時進行を開いても保存済み自作進行は編集・保存しない', () => {
    const writes = storage({ 'gft-custom-backing-v1': '["am","e"]' });
    const html = renderToStaticMarkup(createElement(PerformancePractice, { mode: 'backing', initialPreset: 'play:c,g,am,f', onClose: () => {} }));
    expect(html).toContain('<option value="temporary" selected="">今回のコード進行</option>');
    expect(html).not.toContain('コード進行を編集');
    expect(writes).not.toHaveBeenCalled();
  });
  it('自作進行では保存済み順序と2〜8個の編集操作を表示する', () => {
    storage({ 'gft-custom-backing-v1': '["e7","a7"]', 'gft-option-backing-target': '2' });
    const html = renderToStaticMarkup(createElement(PerformancePractice, { mode: 'backing', initialPreset: 'custom', onClose: () => {} }));
    expect(html).toContain('aria-label="コード 1"');
    expect(html).toContain('<option value="e7" selected="">E7</option>');
    expect(html).toContain('<option value="a7" selected="">A7</option>');
    expect(html).toContain('aria-label="コード 1 を除く" disabled=""');
    expect(html).toContain('コードを追加');
    expect(html).toContain('<option value="fifth" selected="">5度</option>');
  });
});
