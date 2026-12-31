export const DRILL_NAMES = {
  changes: 'コードチェンジ', pentatonic: 'ペンタトニック', backing: '伴奏とコードトーン',
  rhythm: 'リズム', listening: 'コード耳トレ', beginner: '初心者の30日コース',
  phrases: 'ペンタとTAB譜', techniques: '奏法トレーニング', courses: '目的別コース', mic: 'マイク練習', accompaniment: '伴奏トレーニング',
};
export type PracticalDrill = keyof typeof DRILL_NAMES;

export function isPracticalDrill(value: string | null): value is PracticalDrill {
  return value !== null && Object.prototype.hasOwnProperty.call(DRILL_NAMES, value);
}

export function readPracticalDrill(path: string, query: string) {
  const mode = new URLSearchParams(query).get('drill');
  return path === '/fretboard/' && isPracticalDrill(mode) ? mode : undefined;
}
