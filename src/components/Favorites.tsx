import { useState } from 'react';
import { favorites, favoriteSummary, removeFavorite, restoreFavorite, safeActivity, saveFavorite } from '../data/favorites';

export function FavoriteButton({ query, title }: {query: string; title: string}) {
  const [savedQuery, setSavedQuery] = useState('');
  const [error, setError] = useState(false);
  if (!safeActivity(query, title)) return null;
  const saved = savedQuery === query;
  const label = saved ? '現在の設定で保存し直す' : '現在の設定をお気に入りに保存';
  return <span className="inline-flex items-center gap-2">
    <button type="button" aria-label={label} title={label} className="min-h-12 min-w-12 rounded-lg border border-hair bg-panel px-1 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      onClick={() => { const ok = saveFavorite(query, title); setError(!ok); if (ok) setSavedQuery(query); }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto size-6" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z" /></svg>
    </button>
    {error && <span role="status" className="text-xs text-wrong">端末に保存できませんでした。</span>}
  </span>;
}

export function Favorites() {
  const [items, setItems] = useState(favorites);
  if (!items.length) return null;
  return <section className="border-t border-hair py-4" aria-labelledby="favorites-heading">
    <h2 id="favorites-heading" className="mb-3 text-sm font-semibold text-ink">お気に入り</h2>
    <ul className="divide-y divide-hair">
      {items.map(item => <li key={item.id} className="flex items-center gap-3">
        <a href={'/fretboard/' + item.query} onClick={() => restoreFavorite(item)} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center py-3 text-sm text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
          <span>{item.title} →</span>
          {favoriteSummary(item) && <span className="break-words font-mono text-xs text-dim">{favoriteSummary(item)}</span>}
        </a>
        <button type="button" aria-label={item.title + 'をお気に入りから削除'} className="min-h-12 shrink-0 rounded-lg border border-hair px-3 text-sm text-dim hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          onClick={() => { removeFavorite(item.id); setItems(favorites()); }}>削除</button>
      </li>)}
    </ul>
  </section>;
}
