import { MIC_MODES } from './micModes';
import { findChordStudy } from './chordStudy';
import { LESSONS } from './lessons';
import { isPracticalDrill } from './practicalDrills';
import { parsePlan } from './goalProgress';
import { TECHNIQUES } from './techniques';
import { CHORD_CHANGE_PAIRS, CHORD_CHANGE_TEMPOS, chordChangePreset } from './chordChanges';
import { BACKING_EXERCISES, RHYTHM_PATTERNS, loadCustomChords, parseTemporaryChords } from './performancePractice';
import { CHORD_TYPES, PROGRESSIONS } from './chords';
import { PRACTICE_ROOTS } from './practiceSettings';
import { PENTATONIC_PRESETS } from './pentatonicPractice';
import { PHRASE_EXERCISES } from './phrasePractice';
import { parsePhrasePreset, phrasePresetTitle } from './phrasePreset';

export interface Activity { query: string; title: string }
export interface Favorite extends Activity { id: string; settings: Record<string, string | null> }
const KEY = 'gft-favorites-v1';
const modes = ['basic', 'chord-tone', 'progression', 'triad', 'key-func', 'ear', 'guide'];
const accompaniment = ['finger', 'arp', 'three', 'cut', 'sync', 'power', 'capo'];

/** Only app-owned destinations and explicitly supported parameters survive. */
export function safeActivity(query: unknown, title: unknown): Activity | undefined {
  if (typeof query !== 'string' || !query.startsWith('?') || query.length > 300 || /[#\s]/.test(query)
    || typeof title !== 'string' || !title.trim() || title.length > 160 || [...title].some(char => char.charCodeAt(0) < 32)) return;
  const params = new URLSearchParams(query);
  const entries = [...params.entries()];
  if (!entries.length || entries.length > 2 || new Set(entries.map(([key]) => key)).size !== entries.length) return;
  const [kind, value] = entries[0];
  const preset = params.get('preset');
  if (entries.some(([key]) => key !== kind && key !== 'preset')) return;
  if (kind === 'chord' && !preset && entries.length === 1 && findChordStudy(value)) return { query, title };
  if (kind === 'lesson' && !preset && entries.length === 1 && LESSONS.some(item => item.id === value)) return { query, title };
  if (kind === 'practice' && !preset && entries.length === 1 && (modes.includes(value) || isPracticalDrill(value))) return { query, title };
  if (kind !== 'drill' || !isPracticalDrill(value)) return;
  if (preset === null) return { query, title };
  const plan = value === 'courses' ? parsePlan(preset) : undefined;
  const valid = value === 'courses' ? !!plan && (preset === plan.plan.id || preset === `${plan.plan.id}-${plan.day}`)
    : value === 'techniques' ? TECHNIQUES.some(item => item.id === preset)
    : value === 'mic' ? MIC_MODES.some(mode => mode.id === preset)
    : value === 'changes' ? !!chordChangePreset(preset)
    : value === 'backing' ? ['standard', 'blues', 'custom'].includes(preset) || !!parseTemporaryChords(preset)
    : value === 'rhythm' ? preset === 'stroke'
    : value === 'phrases' ? !!parsePhrasePreset(preset)
    : value === 'accompaniment' && accompaniment.includes(preset);
  if (valid) return { query, title };
}

type Validator = (value: unknown) => boolean;
const choice = (values: readonly unknown[]): Validator => value => values.some(item => Object.is(item, value));
const integer = (min: number, max: number): Validator => value => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const indices = (items: readonly unknown[]) => integer(0, items.length - 1);
const flag = integer(0, 1);
const bool = choice([false, true]);
const root = choice(PRACTICE_ROOTS);
const progression = choice(PROGRESSIONS.map(item => item.id));
const range: Validator = value => {
  if (!value || typeof value !== 'object') return false;
  const item = value as {strings?: unknown; fretRange?: unknown; notes?: unknown};
  return Array.isArray(item.strings) && item.strings.length > 0 && item.strings.length <= 6 && item.strings.every(integer(0, 5))
    && Array.isArray(item.fretRange) && item.fretRange.length === 2 && item.fretRange.every(integer(0, 24)) && item.fretRange[0] <= item.fretRange[1]
    && (item.notes === null || Array.isArray(item.notes) && item.notes.length > 0 && item.notes.length <= 12 && item.notes.every(root));
};
const rules: Record<string, Record<string, Validator>> = {
  basic: { 'question-count': choice([10, 20, 50, null]), 'basic-mode': choice(['position-to-note', 'note-to-position', 'interval']), 'basic-root': root, 'basic-range': range },
  'chord-tone': { 'chord-tone-root': root, 'chord-tone-type': choice(CHORD_TYPES.map(item => item.id)) },
  progression: { 'progression-root': root, 'progression-id': progression },
  guide: { 'guide-tone-root': root, 'guide-tone-progression': progression },
  triad: { 'triad-root': root, 'triad-quality': choice(['major', 'minor', 'dim']) },
  'key-func': { 'key-function-root': root, 'key-function-type': choice(['roman', 'func']) },
  ear: { 'ear-training-mode': choice(['third', 'chord', 'interval', 'phrase']) },
  changes: { 'changes-pair': indices(CHORD_CHANGE_PAIRS), 'changes-section': choice([null, 0, 1, 2, 3]), 'changes-bpm': choice(CHORD_CHANGE_TEMPOS), 'changes-manual': bool, 'changes-click': bool },
  rhythm: { 'rhythm-pattern': indices(RHYTHM_PATTERNS), 'performance-rhythm-bpm': choice(CHORD_CHANGE_TEMPOS), 'performance-click': flag },
  backing: { 'backing-exercise': indices(BACKING_EXERCISES), 'backing-preset': integer(0, 2), 'backing-target': integer(0, 2), 'performance-backing-bpm': choice(CHORD_CHANGE_TEMPOS), 'performance-click': flag, 'backing-shuffle': flag },
  techniques: { 'technique-preset': indices(TECHNIQUES), 'technique-bpm': integer(0, 140), 'technique-repeat': flag, 'technique-example': flag },
  pentatonic: { 'pentatonic-position': indices(PENTATONIC_PRESETS), 'pentatonic-moving': bool, 'pentatonic-automatic': bool },
  phrases: { 'phrase-exercise': indices(PHRASE_EXERCISES), 'phrase-key': integer(0, 11), 'phrase-bpm': integer(0, 160), 'phrase-repeat': flag, 'phrase-backing': flag, 'phrase-echo': flag, 'phrase-hide': flag },
  listening: { 'listening-mode': flag, 'listening-automatic': bool },
  accompaniment: { 'accompaniment-preset': integer(0, 6), 'accompaniment-bpm': integer(40, 140), 'accompaniment-repeat': flag, 'accompaniment-example': flag, 'accompaniment-capo': integer(0, 7) },
  'mic-timing': { 'timing-bpm': integer(40, 180), 'timing-compensation': integer(0, 300), 'timing-automatic': bool },
  'mic-bend': { 'mic-bend-target': choice([100, 200]) },
  'mic-scale': { 'mic-scale-index': choice([0, 1]) },
  mic: { 'mic-fret': choice([0, 5, 12]), 'mic-target': choice([0, 40, 45, 50, 55, 59, 64]) },
};
function settingsRules(query: string) {
  const params = new URLSearchParams(query);
  const mode = params.get('drill') ?? params.get('practice') ?? '';
  if (mode === 'mic') {
    const preset = params.get('preset');
    if (preset === 'timing' || preset === 'bend' || preset === 'scale') return rules['mic-' + preset];
    if (preset === 'record' || preset === 'vibrato') return {};
  }
  return Object.prototype.hasOwnProperty.call(rules, mode) ? rules[mode] : {};
}
function validRaw(raw: unknown, validate: Validator): raw is string | null {
  if (raw === null) return true;
  if (typeof raw !== 'string' || raw.length > 1500) return false;
  try { return validate(JSON.parse(raw)); } catch { return false; }
}
function snapshot(query: string) {
  const settings: Favorite['settings'] = {};
  for (const [name, validate] of Object.entries(settingsRules(query))) {
    const raw = localStorage.getItem('gft-option-' + name);
    settings[name] = validRaw(raw, validate) ? raw : null;
  }
  return settings;
}
export function favorites(): Favorite[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(data)) return [];
    return data.slice(0, 50).flatMap(item => {
      const activity = safeActivity(item?.query, item?.title);
      if (!activity || typeof item.id !== 'string' || !item.id || item.id.length > 10000 || !item.settings || typeof item.settings !== 'object') return [];
      const settings: Favorite['settings'] = {};
      for (const [name, validate] of Object.entries(settingsRules(activity.query))) {
        if (Object.prototype.hasOwnProperty.call(item.settings, name) && validRaw(item.settings[name], validate)) settings[name] = item.settings[name];
      }
      return [{ ...activity, id: item.id, settings }];
    });
  } catch { return []; }
}
export function saveFavorite(query: string, title: string): boolean {
  let activity = safeActivity(query, title);
  if (!activity) return false;
  try {
    if (new URLSearchParams(query).get('drill') === 'backing') {
      // A copied custom progression is opened as a temporary exercise; the user's
      // editable custom progression is never restored or overwritten.
      const params = new URLSearchParams(query);
      if (!params.has('preset')) {
        const sequence = localStorage.getItem('gft-option-backing-sequence');
        const preset = localStorage.getItem('gft-option-backing-preset');
        params.set('preset', sequence && parseTemporaryChords(sequence) ? sequence
          : preset === '2' ? 'play:' + loadCustomChords().join(',') : preset === '1' ? 'blues' : 'standard');
      } else if (params.get('preset') === 'custom') params.set('preset', 'play:' + loadCustomChords().join(','));
      query = '?' + params.toString();
      activity = safeActivity(query, title);
      if (!activity) return false;
    }
    const settings = snapshot(query);
    const id = JSON.stringify([query, settings]);
    // Identical route/settings is one entry; different tempi/ranges remain distinct.
    const item = { ...activity, id, settings };
    localStorage.setItem(KEY, JSON.stringify([item, ...favorites().filter(saved => saved.id !== id)].slice(0, 50)));
    return true;
  } catch { return false; }
}
export function removeFavorite(id: string) {
  try { localStorage.setItem(KEY, JSON.stringify(favorites().filter(item => item.id !== id))); } catch { /* 端末内保存が使えない場合 */ }
}
export function restoreFavorite(item: Favorite) {
  if (!safeActivity(item.query, item.title)) return;
  for (const [name, validate] of Object.entries(settingsRules(item.query))) {
    if (!Object.prototype.hasOwnProperty.call(item.settings, name)) continue;
    const raw = item.settings[name];
    if (!validRaw(raw, validate)) continue;
    try {
      if (raw === null) localStorage.removeItem('gft-option-' + name);
      else localStorage.setItem('gft-option-' + name, raw);
    } catch { /* 他の設定・履歴には触れない */ }
  }
}
export function favoriteSummary(item: Favorite): string {
  const values: string[] = [];
  const params = new URLSearchParams(item.query);
  if (params.get('drill') === 'phrases' || params.get('practice') === 'phrases') {
    const read = (name: string, fallback: number) => {
      try {
        const value: unknown = JSON.parse(item.settings[name] ?? 'null');
        return rules.phrases[name](value) ? value as number : fallback;
      } catch { return fallback; }
    };
    const phrase = parsePhrasePreset(params.get('preset') ?? undefined) ?? {
      index: read('phrase-exercise', 0), root: read('phrase-key', 9),
      mode: read('phrase-echo', 0) ? 'echo' as const : read('phrase-backing', 0) ? 'backing' as const : 'play' as const,
    };
    const title = phrasePresetTitle(phrase);
    if (item.title !== title) values.push(title);
    values.push(read('phrase-repeat', 1) ? 'リピートON' : 'リピートOFF');
    if (phrase.mode === 'echo') values.push(read('phrase-hide', 0) ? 'TABを隠す' : 'TABを表示');
  }
  const chords = params.get('drill') === 'backing' ? parseTemporaryChords(params.get('preset') ?? undefined) : null;
  if (chords) values.push(chords.map(slug => findChordStudy(slug)?.name).join(' / '));
  for (const [name, raw] of Object.entries(item.settings)) {
    if (raw === null) continue;
    try {
      const value = JSON.parse(raw);
      if (name.endsWith('-bpm')) values.push(`${value} BPM`);
      else if (name === 'changes-pair') values.push(CHORD_CHANGE_PAIRS[value]?.chords.join(' / '));
      else if (name === 'rhythm-pattern') values.push(RHYTHM_PATTERNS[value]?.name);
      else if (name === 'backing-exercise') values.push(BACKING_EXERCISES[value]?.name);
      else if (name === 'technique-preset') values.push(TECHNIQUES[value]?.title);
      else if (name === 'pentatonic-position') values.push(PENTATONIC_PRESETS[value]?.label);
      else if (name === 'basic-range') values.push(`${value.strings.map((s: number) => 6 - s).join('/')}弦 ${value.fretRange.join('〜')}F`);
      else if (name === 'question-count') values.push(value === null ? '無制限' : `${value}問`);
      else if (name === 'accompaniment-capo' && params.get('preset') === 'capo') values.push(`カポ ${value}F`);
      else if (name.endsWith('-root')) values.push(value);
      else if (name === 'changes-section') values.push(value === null ? '全体' : `区間 ${value + 1}`);
      else if (name === 'basic-mode') values.push(({ 'position-to-note': '位置→音名', 'note-to-position': '音名→位置', interval: '度数' } as Record<string, string>)[value]);
      else if (name === 'timing-compensation') values.push(`${value} ms`);
      else if (name === 'timing-automatic' && value) values.push('+5 BPM');
      else if (name === 'mic-bend-target') values.push(`${value} cent`);
      else if (name === 'mic-scale-index') values.push(value ? 'Cメジャースケール' : 'Aマイナーペンタトニック');
      else if (name === 'mic-fret') values.push(`${value}F`);
      else if (name === 'mic-target') values.push(value === 0 ? '全弦' : `MIDI ${value}`);
    } catch { /* 検証済みの設定のみ表示 */ }
  }
  return values.filter(Boolean).join(' · ');
}
