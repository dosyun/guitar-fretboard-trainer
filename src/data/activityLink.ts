import { ACCOMPANIMENT_EXERCISES } from './accompaniment';
import { parsePlan, readProgress } from './goalProgress';
import { DRILL_NAMES, isPracticalDrill } from './practicalDrills';
import { readPracticeSetting } from './practiceSettings';
import { TECHNIQUES } from './techniques';
import { parsePhrasePreset, phrasePreset, phrasePresetTitle, readPhrasePreset } from './phrasePreset';

const mic = [
  { id: 'tuner', title: 'チューナー' },
  { id: 'play', title: 'ギターで弾いて回答' },
  { id: 'record', title: '録音と聴き比べ' },
];

export function activityLink(mode: string, title: string, preset?: string) {
  if (!isPracticalDrill(mode)) return { query: '?practice=' + mode, title };
  let selected: {id: string; title: string} | undefined;
  if (mode === 'courses') {
    const plan = parsePlan(preset);
    if (plan) {
      const day = plan.day ?? readProgress(plan.plan).day;
      selected = { id: plan.plan.id + '-' + day, title: `${plan.plan.title} 第${day}日` };
    }
  } else if (mode === 'techniques' || mode === 'accompaniment') {
    const items = mode === 'techniques' ? TECHNIQUES : ACCOMPANIMENT_EXERCISES;
    const key = mode === 'techniques' ? 'technique-preset' : 'accompaniment-preset';
    const index = readPracticeSetting<number>(key, 0, items.map((_, i) => i));
    selected = items.find(item => item.id === preset) ?? items[index];
  } else if (mode === 'phrases') {
    const phrase = parsePhrasePreset(preset) ?? readPhrasePreset();
    selected = { id: phrasePreset(phrase.index, phrase.root, phrase.mode), title: phrasePresetTitle(phrase) };
  } else if (mode === 'mic') {
    selected = mic.find(item => item.id === preset) ?? mic[0];
  }
  // Other drills persist their live settings. A stale input preset would override them.
  return { query: '?drill=' + mode + (selected ? '&preset=' + selected.id : ''), title: selected?.title ?? DRILL_NAMES[mode] };
}
