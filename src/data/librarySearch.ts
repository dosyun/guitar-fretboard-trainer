import { CHORD_STUDIES } from './chordStudy';
import { chordChangePreset } from './chordChanges';

export function searchKey(text: string) {
  return text.normalize('NFKC').toLowerCase().replaceAll('♯', '#').replaceAll('♭', 'b').replace(/\s+/g, '');
}

export function chordMatches(name: string, key: string) {
  const aliases = [name, name + ' コード '];
  if (name.includes('/')) aliases.push('分数コード');
  if (name.endsWith('7')) aliases.push('セブンス');
  if (/^[A-G]$/.test(name)) aliases.push(name + 'メジャー');
  if (/m$/.test(name)) aliases.push(name.slice(0, -1) + 'マイナー');
  if (['F', 'B', 'Bm', 'F♯m'].includes(name)) aliases.push('バレーコード', 'セーハ');
  return aliases.some(alias => searchKey(alias).includes(key));
}

export function progressionMatch(text: string) {
  if (!text || text.length > 120) return;
  const parts = text.normalize('NFKC').trim().split(/\s*(?:から|→|⇒|->|[-–—,、]|\/(?=\s))\s*|\s+/);
  if (parts.length < 2 || parts.length > 8) return;
  const sequence = parts.map(part => CHORD_STUDIES.find(c => searchKey(c.name) === searchKey(part)));
  if (!sequence.every(c => c !== undefined)) return;
  const ids = sequence.map(c => c.slug);
  const pair = ids.join('-');
  const changes = ids.length === 2 && chordChangePreset(pair);
  return {
    title: sequence.map(c => c.name).join(' / '),
    href: changes ? '/fretboard/?drill=changes&preset=' + pair
      : '/fretboard/?drill=backing&preset=play:' + ids.join(','),
    changes: !!changes,
  };
}
