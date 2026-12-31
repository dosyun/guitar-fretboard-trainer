import { useState } from 'react';
import { CHORD_STUDIES } from '../data/chordStudy';
import { chordMatches, progressionMatch, searchKey } from '../data/librarySearch';
import { GOAL_PLANS, planLink } from '../data/goalProgress';
import { TECHNIQUES } from '../data/techniques';
import { LESSONS } from '../data/lessons';
import { DRILL_NAMES, type PracticalDrill } from '../data/practicalDrills';
import { PHRASE_EXERCISES } from '../data/phrasePractice';
import { phrasePreset } from '../data/phrasePreset';

const exercises: { mode: PracticalDrill; hint: string }[] = [
  { mode: 'accompaniment', hint: '指弾き・カッティング・パワーコード・カポ' },
  { mode: 'mic', hint: 'チューナー・奏法判定・リズム・録音' },
  { mode: 'courses', hint: '15の目標から選ぶ日別課題' },
  { mode: 'techniques', hint: '8つの奏法をTAB譜で反復' },
  { mode: 'beginner', hint: '1日ずつ基礎を身につける' },
  { mode: 'changes', hint: '4拍ずつ押さえ替える' },
  { mode: 'pentatonic', hint: '5つの形をつなげる' },
  { mode: 'phrases', hint: '30課題・全12キー・コール＆レスポンス' },
  { mode: 'backing', hint: '自作の進行・12小節ブルース' },
  { mode: 'rhythm', hint: 'ストローク・8ビート・16ビート・裏拍' },
  { mode: 'listening', hint: '種類と進行を聴き分ける' },
];

const purposes = ['指板暗記', 'コード', 'アドリブ', '耳トレ', '奏法', 'コース', '伴奏', 'マイク'];
const basicExercises = [
  ['basic', '音名・位置・度数', '指板暗記'],
  ['triad', 'トライアド', 'コード 和音'],
  ['chord-tone', 'コードトーン', 'アドリブ'],
  ['progression', 'コード進行', '伴奏'],
  ['guide', 'ガイド音', 'コード アドリブ'],
  ['key-func', 'キー機能', 'コード進行'],
  ['ear', '音程と明暗の耳トレ', '和音'],
];

const shortcuts = [
  ['accompaniment', 'finger', '指弾き入門', 'フィンガースタイル 伴奏 親指'],
  ['accompaniment', 'arp', 'アルペジオ実践', '指弾き 伴奏 弾き語り 分散和音'],
  ['accompaniment', 'three', 'スリーフィンガー', '指弾き 伴奏 親指 ベース'],
  ['accompaniment', 'cut', '16分カッティング', '伴奏 ミュート リズム ストローク'],
  ['accompaniment', 'sync', 'シンコペーション', '伴奏 ストローク 裏拍 リズム タイ'],
  ['accompaniment', 'power', 'パワーコード', '伴奏 ロック 5度'],
  ['accompaniment', 'capo', 'カポタスト練習', '伴奏 カポ 移調 実音 弾き語り'],
  ['mic', 'tuner', 'チューナー', '音合わせ 調弦 チューニング マイク'],
  ['mic', 'play', 'ギターで弾いて回答', 'マイク 音程判定 単音 音名 指板暗記'],
  ['mic', 'record', '録音と聴き比べ', 'マイク 録音 再生 保存 比較 先週 聴き比べ'],
  ['mic', 'bend', 'チョーキング判定', 'マイク チョーキング ベンド 半音 全音 音程 グラフ 奏法'],
  ['mic', 'vibrato', 'ビブラート分析', 'マイク ビブラート 揺れ幅 周期 グラフ 奏法'],
  ['mic', 'scale', 'スケール実演判定', 'マイク スケール ペンタ 実演 音階 アドリブ'],
  ['mic', 'timing', 'リズム判定', 'マイク リズム タイミング 早い 遅い 自動テンポアップ'],
  ['backing', 'custom', 'コード進行を作る', 'カスタム 自作 自由 伴奏'],
  ['backing', 'blues', '12小節ブルース', 'シャッフル ブルース A7 D7 E7'],
  ['rhythm', 'stroke', 'ストローク練習', '空振り アクセント ミュート カッティング ダウン アップ'],
  ['changes', 'barre', 'Fのバレーコード練習', 'セーハ'],
  ['phrases', 'echo-9-landing', '聴いてまねるフレーズ練習', 'アドリブ 耳トレ コール＆レスポンス Aマイナー 着地音'],
];

export function PracticeLibrary({ start, learn, scales }: {
  start: (mode: PracticalDrill) => void;
  learn: (id?: string) => void;
  scales?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const key = searchKey(query);
  const matches = (group: string, text: string) =>
    (category === 'all' || category === group) && searchKey(text).includes(key);
  const progression = category === 'all' || category === 'play' ? progressionMatch(query) : undefined;
  const quick = key || category === 'play' ? shortcuts.filter(([, , title, tags]) => matches('play', title + tags)) : [];
  const techniques = key ? TECHNIQUES.filter(t => matches('play', t.title + ' 奏法 テクニック ' + t.symbols)) : [];
  const courses = key ? GOAL_PLANS.filter(p => matches('play', p.title + ' コース ' + p.tags)) : [];
  const phrases = key || category === 'play' ? PHRASE_EXERCISES.filter(p => matches('play', p.title + ' ' + p.tip + ' フレーズ アドリブ コール＆レスポンス 全12キー TAB タブ譜')) : [];
  const tags: Partial<Record<PracticalDrill, string>> = {
    phrases: 'アドリブ 耳トレ タブ譜 ブルーノート 着地音 移調', pentatonic: '指板暗記 アドリブ', backing: 'アドリブ', listening: '和音', changes: 'セブンス',
  };
  const drills = exercises.filter(({ mode, hint }) => matches('play', DRILL_NAMES[mode] + hint + (tags[mode] ?? '')));
  const basic = basicExercises.filter(([, title, tags]) => matches('play', title + tags));
  const chords = category === 'all' || category === 'chords' ? CHORD_STUDIES.filter(({ name }) => chordMatches(name, key)) : [];
  const lessons = LESSONS.filter(({ title, chapter }) => matches('lessons', title + chapter));
  const guides = [
    ['guides/chord-changes/', 'コードチェンジの手順'],
    ['guides/pentatonic/', 'ペンタトニックの弾き方'],
    ['guides/memorize-fretboard/', '指板の覚え方'],
    ['scales/c-major/', 'Cメジャースケール'],
    ['scales/dorian/', 'Dドリアン'],
  ].filter(([, title]) => matches('guides', title));
  const scaleMap = matches('guides', 'スケール指板マップ');
  const btn = 'flex min-h-12 items-center justify-between gap-2 text-left text-sm text-ink hover:underline';
  const all = !key && category === 'all';
  return <section className="space-y-3" aria-labelledby="library-title">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="library-title" className="font-semibold text-ink">練習と教材</h2>
      <select aria-label="練習の目的" className="min-h-12 rounded-lg border border-hair bg-panel px-2 text-sm text-ink"
        value={purposes.includes(query) ? query : ''} onChange={(event) => { setQuery(event.target.value); setCategory('all'); }}>
        <option value="">目的から選ぶ</option>
        {purposes.map((purpose) => <option key={purpose}>{purpose}</option>)}
      </select>
      <input type="search" aria-label="練習と教材を検索" placeholder="C→G、スライド、ジャズなど" value={query}
        className="min-h-12 w-full rounded-lg border border-hair bg-glass px-3 text-base text-ink placeholder:text-dim sm:w-80"
        onChange={(e) => { setQuery(e.target.value); setCategory('all'); }} />
    </div>
    <div role="group" aria-label="教材の種類" className="flex flex-wrap gap-1">
      {Object.entries({ all: 'すべて', play: '実践', chords: 'コード', guides: 'ガイド', lessons: '理論' }).map(([id, name]) =>
        <button key={id} aria-pressed={id === category} onClick={() => setCategory(id)}
          className={`min-h-12 rounded-lg border px-2 text-sm sm:px-4 ${category === id ? 'border-accent bg-accent-soft text-accent' : 'border-hair bg-panel text-ink'}`}>{name}</button>)}
    </div>
    {progression && <a className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-accent bg-accent-soft px-3 py-2 text-sm text-accent" href={progression.href}>
      <span className="font-mono">{progression.title}</span>
      <span className="shrink-0">{progression.changes ? '反復練習を開く' : 'この順で伴奏する'} ↗</span>
    </a>}
    {quick.length > 0 && <div className="grid gap-x-6 sm:grid-cols-2">
      {quick.map(([mode, preset, title]) => <a key={preset} className={btn + ' border-t border-hair'} href={'/fretboard/?drill=' + mode + '&preset=' + preset}>{title} ↗</a>)}
    </div>}
    {(techniques.length > 0 || courses.length > 0) && <div className="grid gap-x-6 sm:grid-cols-2">
      {techniques.map(t => <a className={btn + ' border-t border-hair'} key={t.id}
        href={'/fretboard/?drill=techniques&preset=' + t.id}>{t.title}<span className="font-mono text-xs text-dim">TAB ↗</span></a>)}
      {courses.map(p => <a className={btn + ' border-t border-hair'} key={p.id} href={planLink(p.id)}>
        {p.title}<span className="shrink-0 font-mono text-xs text-dim">{`${p.count}日間`} ↗</span>
      </a>)}
    </div>}
    {phrases.length > 0 && <details open={!all} className="border-t border-hair">
      <summary className="min-h-12 cursor-pointer py-3 text-sm text-ink">フレーズ課題 <span className="font-mono text-dim">{phrases.length}</span></summary>
      <p className="pb-2 text-sm text-dim">30課題を全12キーで練習。コール＆レスポンスでは、お手本を聴いてから自分で弾きます。</p>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {phrases.map(p => <a key={p.id} className={btn} href={'/fretboard/?drill=phrases&preset=' + phrasePreset(PHRASE_EXERCISES.indexOf(p), 9, 'echo')}>
          {p.title}<span className="shrink-0 font-mono text-xs text-dim">A · TAB ↗</span>
        </a>)}
      </div>
    </details>}
    {!phrases.length && !techniques.length && !courses.length && !quick.length && !progression && !drills.length && !basic.length && !chords.length && !guides.length && !lessons.length && !scaleMap &&
      <p role="status" className="py-3 text-sm text-dim">該当する教材がありません。検索語を短くしてみてください。</p>}
    {drills.length > 0 && <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
      {drills.map(({ mode, hint }) => <button key={mode} onClick={() => start(mode)}
        className="flex min-h-16 items-center justify-between gap-3 border-t border-hair py-3 text-left text-ink hover:bg-surface">
        <span><span className="block font-semibold">{DRILL_NAMES[mode]}</span><span className="text-sm text-dim">{hint}</span></span>
        <span aria-hidden="true" className="text-dim">→</span>
      </button>)}
    </div>}
    {basic.length > 0 && <details key={'basic' + all} open={!all} className="border-t border-hair">
      <summary className="min-h-12 cursor-pointer py-3 text-sm text-ink">指板と耳のクイズ <span className="font-mono text-dim">{basic.length}</span></summary>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {basic.map(([mode, title]) => <a key={mode} className={btn} href={'/fretboard/?practice=' + mode}>{title} ↗</a>)}
      </div>
    </details>}
    {chords.length > 0 && <details key={'chords' + all} open={!all} className="group border-t border-hair">
      <summary className="min-h-12 cursor-pointer py-3 text-sm text-ink">コードの押さえ方 <span className="font-mono text-dim">{chords.length}</span></summary>
      <a className={btn} href={`/fretboard/?chord=${chords[0].slug}`}>コードを聴き比べる ↗</a>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-10">
        {chords.map(({slug, name}) => <a key={slug} href={`/fretboard/chords/${slug}/`}
          className="inline-flex min-h-12 items-center justify-center rounded-lg border border-hair bg-panel font-mono text-sm font-semibold text-ink hover:border-dim">{name}</a>)}
      </div>
    </details>}
    {(guides.length > 0 || scaleMap) && <div className="grid gap-x-6 border-t border-hair sm:grid-cols-2 lg:grid-cols-3">
      {guides.map(([url, name]) => <a className={btn} key={url} href={'/fretboard/' + url}>{name} ↗</a>)}
      {scaleMap && <button onClick={scales} className={btn}>スケール指板マップ ↗</button>}
    </div>}
    {lessons.length > 0 && <details key={'lessons' + all} open={!all} className="border-t border-hair">
      <summary className="min-h-12 cursor-pointer py-3 text-sm text-ink">音楽理論のレッスン <span className="font-mono text-dim">{lessons.length}</span></summary>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {lessons.map((l) => <button key={l.id} className={btn} onClick={() => learn(l.id)}>{l.title} ↗</button>)}
      </div>
    </details>}
  </section>;
}
