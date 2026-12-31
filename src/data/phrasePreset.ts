import { PHRASE_EXERCISES, PHRASE_KEYS } from './phrasePractice';
import { readPracticeSetting } from './practiceSettings';

export type PhraseMode = 'play' | 'backing' | 'echo';
const modes: readonly PhraseMode[] = ['play', 'backing', 'echo'];

export function phrasePreset(index: number, root: number, mode: PhraseMode): string {
  if (!Number.isInteger(index) || !PHRASE_EXERCISES[index] || !Number.isInteger(root) || root < 0 || root > 11 || !modes.includes(mode)) return '';
  return `${mode}-${root}-${PHRASE_EXERCISES[index].id}`;
}

export function parsePhrasePreset(preset?: string): { index: number; root: number; mode: PhraseMode } | undefined {
  const match = /^(play|backing|echo)-(0|[1-9]|1[01])-([a-z0-9-]+)$/.exec(preset ?? '');
  if (!match || match[0] !== preset) return;
  const index = PHRASE_EXERCISES.findIndex(item => item.id === match[3]);
  if (index < 0) return;
  return { index, root: Number(match[2]), mode: match[1] as PhraseMode };
}

export function readPhrasePreset() {
  return {
    index: readPracticeSetting('phrase-exercise', 0, PHRASE_EXERCISES.map((_, index) => index)),
    root: readPracticeSetting('phrase-key', 9, Array.from({ length: 12 }, (_, root) => root)),
    mode: readPracticeSetting('phrase-echo', 0, [0, 1]) ? 'echo' as const
      : readPracticeSetting('phrase-backing', 0, [0, 1]) ? 'backing' as const : 'play' as const,
  };
}

export function phrasePresetTitle({ index, root, mode }: ReturnType<typeof readPhrasePreset>): string {
  const label = mode === 'echo' ? 'コール＆レスポンス' : mode === 'backing' ? '伴奏のみ' : 'お手本と一緒に';
  return `${PHRASE_EXERCISES[index].title} · ${PHRASE_KEYS[root]} · ${label}`;
}
