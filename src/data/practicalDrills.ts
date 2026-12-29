export type PracticalDrill = 'changes' | 'pentatonic';

export function isPracticalDrill(value: string | null): value is PracticalDrill {
  return value === 'changes' || value === 'pentatonic';
}

export function readPracticalDrill(path: string, query: string) {
  const mode = new URLSearchParams(query).get('drill');
  return path === '/fretboard/' && isPracticalDrill(mode) ? mode : undefined;
}
