import { useEffect, useState } from 'react';

export function useDrillSetting(name: string, fallback: number, max = 100, preset?: number) {
  const key = 'gft-option-' + name;
  const [value, setValue] = useState(() => {
    if (preset !== undefined && Number.isInteger(preset) && preset >= 0 && preset <= max) return preset;
    try {
      const stored = Number(localStorage.getItem(key) ?? fallback);
      return Number.isInteger(stored) && stored >= 0 && stored <= max ? stored : fallback;
    } catch { return fallback; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, String(value)); } catch { /* 端末内保存が使えない場合 */ }
  }, [key, value]);
  return [value, setValue] as const;
}
