import { TECHNIQUES } from './techniques';
import { ACCOMPANIMENT_EXERCISES } from './accompaniment';
import { PHRASE_EXERCISES, PHRASE_KEYS } from './phrasePractice';
import { phrasePreset } from './phrasePreset';
import type { PracticalDrill } from './practicalDrills';
import { CHORD_CHANGE_PAIRS, chordChangeSection } from './chordChanges';
import { CHORD_STUDIES, findChordStudy } from './chordStudy';
import { BACKING_EXERCISES, RHYTHM_PATTERNS } from './performancePractice';

// Resolve older records from known labels only. Never interpolate saved text into a URL.
export function drillReview(mode: PracticalDrill, label: string) {
  let preset: string | undefined;
  if (mode === 'techniques') preset = TECHNIQUES.find(t => t.title === label)?.id;
  if (mode === 'accompaniment') preset = ACCOMPANIMENT_EXERCISES.find(t => t.title === label)?.id;
  if (mode === 'mic') {
    preset = label === 'チョーキング測定' ? 'bend' : label === 'ビブラート測定' ? 'vibrato'
      : label === 'スケール実演' ? 'scale' : label === 'リズム判定' ? 'timing' : 'play';
  }
  if (mode === 'backing' && label === '12小節ブルース') preset = 'blues';
  if (mode === 'rhythm') preset = RHYTHM_PATTERNS.find(pattern => pattern.name === label)?.id;
  if (mode === 'changes') {
    const title = (slugs: readonly string[]) => slugs.map(slug => findChordStudy(slug)?.name).join(' / ');
    const pair = CHORD_CHANGE_PAIRS.find(pair => title(pair.chords) === label);
    if (pair) preset = pair.chords.length === 2 ? pair.id : 'pair:' + pair.id;
    else {
      for (const pair of CHORD_CHANGE_PAIRS) {
        const section = pair.chords.findIndex((_, index) => title(chordChangeSection(pair.chords, index)) === label);
        if (section !== -1) {
          preset = chordChangeSection(pair.chords, section).join('-');
          break;
        }
      }
    }
  }
  if (mode === 'backing' && !preset) {
    preset = BACKING_EXERCISES.find(exercise => exercise.name === label)?.id;
    if (!preset) {
      const names = label.split(' / ');
      const chords = names.map(name => CHORD_STUDIES.find(chord => chord.name === name));
      if (chords.length >= 2 && chords.length <= 8 && chords.every(chord => chord !== undefined)) {
        preset = 'play:' + chords.map(chord => chord!.slug).join(',');
      }
    }
  }
  if (mode === 'phrases') {
    const [title, key, name] = label.split(' · ');
    const index = PHRASE_EXERCISES.findIndex(item => item.title === title);
    const root = PHRASE_KEYS.findIndex(note => note + (PHRASE_EXERCISES[index]?.tonality === 'minor' ? 'm' : '') === key);
    const playback = name === '伴奏のみ' ? 'backing' : name === 'コール＆レスポンス' ? 'echo' : 'play';
    preset = phrasePreset(index, root, playback);
  }
  return '/fretboard/?drill=' + mode + (preset ? '&preset=' + preset : '');
}
