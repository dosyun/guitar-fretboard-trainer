import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccompanimentPractice } from './AccompanimentPractice';
import { ACCOMPANIMENT_EXERCISES, accompanimentMidi } from '../data/accompaniment';
import { PhraseTransport } from '../data/phrasePractice';
import { accompanimentEnglish } from '../i18n/accompaniment';
import { localizeSource } from '../i18n/source';
vi.mock('../i18n/index', () => ({dictionary:{en:{}}}));
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
function show(initialPreset?: string, values: Record<string,string> = {}) {
  vi.stubGlobal('localStorage',{getItem:(key:string) => values[key] ?? null,setItem:vi.fn()});
  return renderToStaticMarkup(createElement(AccompanimentPractice,{initialPreset,onSelect(){},onClose(){}}));
}
describe('伴奏教材', () => {
  it('明示的な深いリンクが保存済み課題より優先される', () => {
    const html = show('sync',{'gft-option-accompaniment-preset':'6'});
    expect(html).toContain('<option value="4" selected="">シンコペーション</option>');
    expect(html).toContain('3拍目では弾き直しません');
  });
  it('保存されたカポとテンポを実音・実フレットへ反映する', () => {
    const html = show(undefined,{'gft-option-accompaniment-preset':'6','gft-option-accompaniment-capo':'4','gft-option-accompaniment-bpm':'75','gft-accompaniment-achieved-v1':'64'});
    expect(html).toContain('押さえる形 C / 実音 E / カポ 4F');
    expect(html).toContain('6→1: x 7 6 4 5 4');
    expect(html).toContain('75 BPM'); expect(html).toContain('aria-pressed="true"');
    expect(accompanimentMidi({string:1,fret:3,finger:3},4)).toBe(52);
  });
  it('シンコペーションの裏拍は次の表拍をまたぎ再発音しない', () => {
    const steps=ACCOMPANIMENT_EXERCISES[4].steps;
    expect(steps[3].notes.length).toBeGreaterThan(0); expect(steps[3].length).toBe(3);
    expect(steps[4].notes).toEqual([]); expect(steps[5].notes).toEqual([]); expect(steps[6].notes.length).toBeGreaterThan(0);
  });
  it('16分教材は60 BPMで4秒、8分教材は8秒で完走する', () => {
    vi.useFakeTimers();
    for(const subdivision of [2,4]) {
      const record=vi.fn(); const transport=new PhraseTransport({step(){},record,stopped(){}},60*subdivision); transport.repeat=false; transport.start();
      vi.advanceTimersByTime(16000/subdivision-1); expect(record).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1); expect(record).toHaveBeenCalledWith(16,16/subdivision,true); expect(transport.running).toBe(false);
    }
  });
  it('教材と画面の日本語表示を英訳で網羅する', () => {
    for(const path of ['src/components/AccompanimentPractice.tsx','src/data/accompaniment.ts']) {
      for(const key of localizeSource(readFileSync(path,'utf8'),resolve(path)).messages) {
        expect(accompanimentEnglish[key],key).toBeDefined(); expect(accompanimentEnglish[key],key).not.toMatch(/[\u3040-\u30ff\u4e00-\u9fff]/);
      }
    }
  });
});
