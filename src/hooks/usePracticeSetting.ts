import { useEffect, useState } from 'react';
import { readPracticeSetting, writePracticeSetting } from '../data/practiceSettings';

export function usePracticeSetting<T>(name: string, fallback: T, allowed: readonly T[], initial?: T) {
  const [value, setValue] = useState<T>(() => initial === undefined ? readPracticeSetting(name, fallback, allowed) : initial);
  useEffect(() => { writePracticeSetting(name, value); }, [name, value]);
  return [value, setValue] as const;
}
