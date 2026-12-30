import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChordChangePractice } from './ChordChangePractice';
import { PentatonicPractice } from './PentatonicPractice';
import { ListeningPractice } from './ListeningPractice';
import { ChordToneQuiz } from './ChordToneQuiz';
import { ChordProgressionQuiz } from './ChordProgressionQuiz';
import { GuideToneTrainer } from './GuideToneTrainer';
import { TriadBuilder } from './TriadBuilder';
import { KeyFunctionQuiz } from './KeyFunctionQuiz';
import { EarTrainingQuiz } from './EarTrainingQuiz';
import { playChord, playMidi, scheduleChord, scheduleClick } from '../data/audio';
import { writePracticeSetting } from '../data/practiceSettings';

vi.mock('antd', () => ({ Segmented: ({ value }: { value: string }) => createElement('span', { 'data-selection': value }) }));
vi.mock('./RootSelector', () => ({ RootSelector: ({ current }: { current: string }) => createElement('span', { 'data-root': current }) }));
vi.mock('../data/audio', async (original) => ({ ...await original<typeof import('../data/audio')>(),
  playChord: vi.fn(), playMidi: vi.fn(), scheduleChord: vi.fn(), scheduleClick: vi.fn(),
}));

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value) });
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllGlobals());
const close = () => {};
const quizProps = { accidental: 'sharp' as const, maxFret: 12 };

describe('practice preference restoration', () => {
  it('restores change settings in a ready state and lets a search preset override the saved pair/section', () => {
    for (const [name, value] of Object.entries({ 'changes-pair': 8, 'changes-section': 1,
      'changes-bpm': 110, 'changes-manual': true, 'changes-click': false })) writePracticeSetting(name, value);
    const html = renderToStaticMarkup(createElement(ChordChangePractice, { onClose: close }));
    expect(html).toContain('<option value="8" selected="">');
    expect(html).toContain('<option value="1" selected="">');
    expect(html).toContain('<option value="110" selected="">');
    expect(html).toContain('<option value="manual" selected="">');
    expect(html).not.toContain('checked=""');
    expect(html).toContain('手動練習を開始');
    const searched = renderToStaticMarkup(createElement(ChordChangePractice, { onClose: close, initialPreset: 'g-c' }));
    expect(searched).toContain('<option value="6" selected="">');
    expect(searched).toContain('<option value="2" selected="">');
    expect(searched).toContain('準備：最初のコードを押さえてから開始します。');
    expect(scheduleChord).not.toHaveBeenCalled();
    expect(scheduleClick).not.toHaveBeenCalled();
  });
  it('restores the pentatonic move and automatic settings while showing the example and TAB entry', () => {
    writePracticeSetting('pentatonic-position', 3);
    writePracticeSetting('pentatonic-moving', true);
    writePracticeSetting('pentatonic-automatic', true);
    const html = renderToStaticMarkup(createElement(PentatonicPractice, { onClose: close, onPhrases: close }));
    expect(html).toContain('<option value="3" selected="">');
    expect(html.match(/checked=""/g)).toHaveLength(2);
    expect(html).toContain('見本を隠して10問');
    expect(html).toContain('TAB譜でフレーズを練習');
    expect(html).toContain('Aマイナー 3');
    expect(playMidi).not.toHaveBeenCalled();
  });
  it('restores listening mode and automatic advance without playing or starting a question', () => {
    writePracticeSetting('listening-mode', 1);
    writePracticeSetting('listening-automatic', true);
    const html = renderToStaticMarkup(createElement(ListeningPractice, { onClose: close }));
    expect(html).toContain('<option value="progression" selected="">');
    expect(html).toContain('checked=""');
    expect(html).toContain('音だけで10問');
    expect(scheduleChord).not.toHaveBeenCalled();
  });
  it('restores each existing quiz root and mode without starting audio or a quiz', () => {
    const cases = [
      { component: ChordToneQuiz, root: 'chord-tone-root', option: 'chord-tone-type', value: '7' },
      { component: ChordProgressionQuiz, root: 'progression-root', option: 'progression-id', value: 'blues' },
      { component: GuideToneTrainer, root: 'guide-tone-root', option: 'guide-tone-progression', value: 'blues' },
      { component: TriadBuilder, root: 'triad-root', option: 'triad-quality', value: 'minor' },
      { component: KeyFunctionQuiz, root: 'key-function-root', option: 'key-function-type', value: 'func' },
    ];
    for (const { component, root, option, value } of cases) {
      writePracticeSetting(root, 'F#');
      writePracticeSetting(option, value);
      const html = renderToStaticMarkup(createElement(component, quizProps));
      expect(html).toContain('data-root="F#"');
      expect(html).toContain(`data-selection="${value}"`);
    }
    writePracticeSetting('ear-training-mode', 'interval');
    expect(renderToStaticMarkup(createElement(EarTrainingQuiz, quizProps))).toContain('data-selection="interval"');
    expect(playChord).not.toHaveBeenCalled();
    expect(playMidi).not.toHaveBeenCalled();
  });
  it('falls back safely for corrupt stored values and incompatible pair sections', () => {
    writePracticeSetting('changes-pair', 0);
    writePracticeSetting('changes-section', 3);
    writePracticeSetting('changes-bpm', '120');
    const html = renderToStaticMarkup(createElement(ChordChangePractice, { onClose: close, initialPreset: 'bad' }));
    expect(html).toContain('<option value="all" selected="">');
    expect(html).toContain('<option value="60" selected="">');
    writePracticeSetting('chord-tone-root', 'bad');
    writePracticeSetting('chord-tone-type', 'bad');
    const quiz = renderToStaticMarkup(createElement(ChordToneQuiz, quizProps));
    expect(quiz).toContain('data-root="D"');
    expect(quiz).toContain('data-selection="m7"');
    writePracticeSetting('pentatonic-position', 1);
    writePracticeSetting('pentatonic-moving', true);
    expect(renderToStaticMarkup(createElement(PentatonicPractice, { onClose: close }))).not.toContain('隣の形へ移動');
  });
});
