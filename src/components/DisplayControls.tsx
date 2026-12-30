import { useEffect, useState } from 'react';
import { useLeftHanded } from '../hooks/useLeftHanded';

export function HandSwitch({ onToggle }: { onToggle: () => void }) {
  const left = useLeftHanded();
  return <button type="button" aria-pressed={left} onClick={onToggle}
    className={`min-h-12 rounded-lg border px-3 text-sm ${left ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-ink'}`}>
    左利き
  </button>;
}

export function DisplayControls({ onToggle }: { onToggle: () => void }) {
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('play-full', focused);
    const onChange = () => { if (!document.fullscreenElement) setFocused(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFocused(false); };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('keydown', onKey);
      root.classList.remove('play-full');
      if (focused && document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
    };
  }, [focused]);

  function toggle() {
    if (!focused) {
      // ブラウザの全画面が使えない端末でもナビを隠して演奏領域を広げる。
      void document.documentElement.requestFullscreen?.().catch(() => {});
      window.scrollTo(0, 0);
    }
    setFocused(!focused);
  }
  return <div className="flex shrink-0 gap-1">
    <HandSwitch onToggle={onToggle} />
    <button type="button" onClick={toggle} aria-pressed={focused}
      className="min-h-12 rounded-lg border border-hair bg-panel px-3 text-sm text-ink">
      {focused ? '全画面を終了' : '全画面'}
    </button>
  </div>;
}
