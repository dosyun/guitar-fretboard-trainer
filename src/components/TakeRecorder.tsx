import { useEffect, useRef, useState } from 'react';
import { parsePlan, planLink } from '../data/goalProgress';
import { useGuitarMic } from '../hooks/useGuitarMic';
import { deleteTake, filterTakes, listTakes, MAX_TAKE_MS, previousWeekPair, previousWeekTakes, recordingError, saveTake, takeFilename } from '../data/takeStore';
import type { SavedTake, TakeLesson } from '../data/takeStore';
import { t } from '../i18n';

const secondary = 'min-h-12 rounded-lg border border-hair bg-panel px-3 py-2 text-sm text-ink disabled:opacity-50';

function courseInfo(key?: string) {
  if (typeof key !== 'string') return;
  const parsed = parsePlan(key);
  if (!parsed?.day) return;
  return { name: t('{0} 第{1}日', parsed.plan.title, parsed.day), href: planLink(parsed.plan.id, parsed.day) };
}

export function TakeRecorder({ lesson, courseDay }: { lesson?: TakeLesson; courseDay?: string }) {
  const course = courseInfo(courseDay);
  const { active, pending, error, start, stop } = useGuitarMic();
  const [takes, setTakes] = useState<SavedTake[]>([]);
  const [draft, setDraft] = useState<SavedTake | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [filter, setFilter] = useState('current');
  const [source, setSource] = useState<{ blob: Blob; url: string } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const alive = useRef(false);
  const generation = useRef(0);
  const clock = useRef<ReturnType<typeof setInterval> | null>(null);
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopMic = useRef(stop);
  const autoPlay = useRef(false);
  const selected = selectedId === null ? draft : takes.find((take) => take.id === selectedId) ?? null;
  const supported = typeof MediaRecorder !== 'undefined';
  const lessonId = filter === 'current' ? lesson?.id : filter.startsWith('lesson:') ? filter.slice(7) : undefined;
  const byDay = course && (filter === 'course' || (filter === 'current' && !lesson));
  const visibleTakes = byDay ? takes.filter(take => take.courseDay === courseDay)
    : filterTakes(takes, filter === 'none' ? null : lessonId);
  const comparison = byDay ? previousWeekPair(visibleTakes) : lessonId ? previousWeekTakes(takes, lessonId) : null;
  const selectedCourse = courseInfo(selected?.courseDay);
  const lessons = new Map(takes.flatMap((take) => take.lesson ? [[take.lesson.id, take.lesson.title] as const] : []));
  if (lesson) lessons.set(lesson.id, lesson.title);
  const takeLabel = (take: SavedTake) => {
    const date = new Date(take.createdAt).toLocaleString();
    const caption = take.name === t('録音 {0}', date) ? take.name : take.name + ' · ' + date;
    const day = courseInfo(take.courseDay);
    return [caption, day?.name, take.lesson ? take.lesson.title + ' · ' + take.lesson.bpm + ' BPM' : !day ? t('教材・テンポ未指定') : ''].filter(Boolean).join(' · ');
  };

  useEffect(() => { stopMic.current = stop; }, [stop]);

  function clearTimers() {
    if (clock.current !== null) clearInterval(clock.current);
    if (limit.current !== null) clearTimeout(limit.current);
    clock.current = null;
    limit.current = null;
  }

  function stopRecording() {
    clearTimers();
    if (recorder.current?.state !== 'inactive') {
      try { recorder.current?.stop(); } catch { /* The stream may already have ended. */ }
    }
    stopMic.current();
  }

  useEffect(() => {
    alive.current = true;
    void listTakes().then((items) => { if (alive.current) setTakes(items); })
      .catch(() => { if (alive.current) setNotice('保存済み録音を読み込めません。ブラウザの保存設定を確認してください。'); });
    const pause = () => {
      generation.current++;
      autoPlay.current = false;
      clearTimers();
      const current = recorder.current;
      if (current && current.state !== 'inactive') {
        try { current.stop(); } catch { /* Already stopped by the microphone hook. */ }
      }
      stopMic.current();
      player.current?.pause();
    };
    const visibility = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    return () => {
      alive.current = false;
      pause();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
    };
  }, []);

  useEffect(() => {
    if (!active && recorder.current && recorder.current.state !== 'inactive') {
      clearTimers();
      try { recorder.current.stop(); } catch { /* A track can stop before this effect. */ }
    }
  }, [active]);

  useEffect(() => {
    if (!selected) return;
    const url = URL.createObjectURL(selected.blob);
    const audio = player.current;
    setSource({ blob: selected.blob, url });
    return () => {
      audio?.pause();
      URL.revokeObjectURL(url);
    };
  }, [selected]);

  async function beginRecording() {
    if (!supported || pending || recording || busy) return;
    if (draft && !window.confirm(t('未保存の録音を置き換えますか？必要なら先に保存またはダウンロードしてください。'))) return;
    setNotice('');
    autoPlay.current = false;
    player.current?.pause();
    const recordingLesson = lesson ? { ...lesson } : undefined;
    const request = ++generation.current;
    const stream = await start();
    if (!stream) return;
    if (!alive.current || request !== generation.current || document.hidden) {
      stopMic.current();
      return;
    }
    try {
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']
        .find((type) => MediaRecorder.isTypeSupported(type));
      const current = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorder.current = current;
      const chunks: Blob[] = [];
      const startedAt = performance.now();
      const createdAt = Date.now();
      let failed = false;
      current.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      current.onerror = () => {
        failed = true;
        if (alive.current) {
          setRecording(false);
          setNotice('録音に失敗しました。マイクとブラウザの対応状況を確認してください。');
        }
        stopRecording();
      };
      current.onstop = () => {
        clearTimers();
        stopMic.current();
        if (recorder.current === current) recorder.current = null;
        if (!alive.current) return;
        setRecording(false);
        if (failed) return;
        const blob = new Blob(chunks, { type: current.mimeType || chunks[0]?.type || 'audio/webm' });
        if (!blob.size) {
          setNotice('音声を録音できませんでした。もう一度録音してください。');
          return;
        }
        const take: SavedTake = {
          id: crypto.randomUUID(), name: t('録音 {0}', new Date(createdAt).toLocaleString()),
          createdAt, durationMs: Math.min(MAX_TAKE_MS, Math.max(1, performance.now() - startedAt)), blob,
          ...(recordingLesson ? { lesson: recordingLesson } : {}),
          ...(course ? { courseDay } : {}),
        };
        setDraft(take);
        setSelectedId(null);
        setName(take.name);
        setNotice('録音を停止しました。保存するまで、この録音は一時的なものです。');
      };
      current.start(250);
      setSeconds(0);
      setRecording(true);
      clock.current = setInterval(() => {
        if (alive.current) setSeconds(Math.min(60, Math.floor((performance.now() - startedAt) / 1000)));
      }, 200);
      limit.current = setTimeout(() => { setSeconds(60); stopRecording(); }, MAX_TAKE_MS);
    } catch (reason) {
      recorder.current = null;
      clearTimers();
      stopMic.current();
      setRecording(false);
      setNotice(recordingError(reason));
    }
  }

  function select(take: SavedTake, play = false) {
    player.current?.pause();
    if (take.id === selected?.id && play) {
      const audio = player.current;
      if (audio) { audio.currentTime = 0; void audio.play().catch(() => setNotice('音声を再生できません。ダウンロードしてお試しください。')); }
    } else {
      autoPlay.current = play;
      setSelectedId(take.id === draft?.id ? null : take.id);
      setName(take.name);
    }
  }

  async function persist() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const take = { ...selected, name: name.trim() };
      await saveTake(take);
      if (!alive.current) return;
      setTakes((items) => [take, ...items.filter((item) => item.id !== take.id)].sort((x, y) => y.createdAt - x.createdAt));
      if (draft?.id === take.id) setDraft(null);
      setSelectedId(take.id);
      setNotice('この端末に録音を保存しました。');
    } catch (reason) { if (alive.current) setNotice(recordingError(reason)); }
    finally { if (alive.current) setBusy(false); }
  }

  async function remove(take: SavedTake) {
    if (busy || !window.confirm(t('「{0}」を削除しますか？この操作は元に戻せません。', take.name))) return;
    setBusy(true);
    player.current?.pause();
    try {
      await deleteTake(take.id);
      if (!alive.current) return;
      setTakes((items) => items.filter((item) => item.id !== take.id));
      if (selectedId === take.id) { setSelectedId(null); setName(draft?.name ?? ''); }
      if (a === take.id) setA('');
      if (b === take.id) setB('');
      setNotice('録音を削除しました。');
    } catch (reason) { if (alive.current) setNotice(recordingError(reason)); }
    finally { if (alive.current) setBusy(false); }
  }

  function download() {
    if (!selected) return;
    try {
      const url = URL.createObjectURL(selected.blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = takeFilename({ ...selected, name: name.trim() || selected.name });
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setNotice('音声のダウンロードに失敗しました。ブラウザの設定を確認してください。'); }
  }

  const disabled = recording || pending || busy;
  return <section className="rounded-2xl border border-hair border-t-case-edge bg-surface p-3 sm:p-5 space-y-3">
    <h2 className="font-semibold text-ink">録音・聴き比べ</h2>
    <p className="text-sm text-dim">最長60秒。画面を離れる前に、残したい録音を保存してください。</p>
    {course && <p className="text-sm text-ink">{t('録音先: {0}', course.name)}</p>}
    {(lesson || !course) && <p className="text-sm text-ink">{lesson ? t('今回の教材: {0} · {1} BPM', lesson.title, lesson.bpm) : '今回の録音: 教材・テンポ未指定'}</p>}
    <div className="rounded-lg bg-glass p-3 text-center">
      <div className="font-mono tabular-nums text-6xl text-accent" aria-label={t('録音時間')}>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</div>
      <p className="text-sm text-dim" role="status">{recording ? '録音中（60秒で自動停止）' : '停止中'}</p>
    </div>
    {!supported && <p role="alert" className="text-sm text-wrong">このブラウザは録音に対応していません。保存済み録音の再生とダウンロードは利用できます。</p>}
    <button type="button" className="min-h-12 w-full rounded-lg bg-accent px-3 py-2 font-semibold text-bg disabled:opacity-50" disabled={!supported || busy} onClick={() => { if (pending) { generation.current++; stop(); } else if (recording) stopRecording(); else void beginRecording(); }}>{recording ? '録音を停止' : pending ? '許可待ちを取り消す' : '録音を開始'}</button>
    {(error || notice) && <p className="text-sm text-dim" role="status">{error ? t(error) : t(notice)}</p>}
    {selected && <div className="space-y-3 border-t border-hair pt-3">
      <p className="break-words text-sm text-dim">{selectedId === null ? '未保存の録音' : '保存済みの録音'} · {Math.ceil(selected.durationMs / 1000)} s</p>
      {selectedCourse && !disabled && <a className="flex min-h-12 items-center text-sm text-ink underline" href={selectedCourse.href}>{t('課題を開く: {0}', selectedCourse.name)}</a>}
      <p className="break-words text-sm text-dim">{new Date(selected.createdAt).toLocaleString()} · {selected.lesson ? `${selected.lesson.title} · ${selected.lesson.bpm} BPM` : selectedCourse?.name ?? '教材・テンポ未指定'}</p>
      <label className="block text-sm text-ink">録音の名前<input className="mt-1 min-h-12 w-full rounded-lg border border-hair bg-panel px-3 text-ink" maxLength={80} value={name} disabled={disabled} onChange={(event) => setName(event.target.value)} /></label>
      <audio ref={player} controls src={source?.blob === selected.blob ? source.url : undefined} className="w-full" onLoadedData={() => {
        if (autoPlay.current) {
          autoPlay.current = false;
          if (!document.hidden) void player.current?.play().catch(() => setNotice('音声を再生できません。ダウンロードしてお試しください。'));
        }
      }} onPlay={() => { if (recording || pending || document.hidden) player.current?.pause(); }} onError={() => setNotice('音声を再生できません。ダウンロードしてお試しください。')} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondary} disabled={disabled || !name.trim()} onClick={() => void persist()}>{selectedId === null ? 'この端末に保存' : '名前を保存'}</button>
        <button type="button" className={secondary} disabled={disabled} onClick={download}>音声をダウンロード</button>
      </div>
    </div>}
    <div className="space-y-2 border-t border-hair pt-3">
      <h3 className="text-sm font-semibold text-ink">保存済み録音</h3>
      <p className="text-sm text-dim">このブラウザの専用領域に保存します。練習履歴の削除では消えません。ここから個別に削除してください。ブラウザのデータ消去で失われるため、必要な音声はダウンロードしてください。</p>
      <label className="flex flex-wrap items-center gap-2 text-sm text-ink">教材で絞り込み<select className="min-h-12 min-w-0 rounded-lg border border-hair bg-panel px-3" value={filter} disabled={disabled} onChange={(event) => { setFilter(event.target.value); setA(''); setB(''); }}>
        <option value="current">{lesson ? t('今回の教材: {0}', lesson.title) : course?.name ?? 'すべての録音'}</option>
        {lesson && course && <option value="course">{course.name}</option>}
        {(lesson || course) && <option value="all">すべての録音</option>}
        <option value="none">教材未指定（以前の録音を含む）</option>
        {[...lessons].map(([id, title]) => <option key={id} value={`lesson:${id}`}>{title}</option>)}
      </select></label>
      {(lessonId || byDay) && <div className="space-y-2 border-t border-hair pt-3">
        <h3 className="text-sm font-semibold text-ink">最新と前週の録音</h3>
        {comparison ? <>
          <p className="text-sm text-dim">{t('最新録音の7日前±2日（5〜9日前）: {0} 〜 {1}', new Date(comparison.from).toLocaleString(), new Date(comparison.to).toLocaleString())}</p>
          {comparison.previous ? <>
            <p className="break-words text-sm text-dim">A · {takeLabel(comparison.latest)}</p>
            <p className="break-words text-sm text-dim">B · {takeLabel(comparison.previous)}</p>
            {comparison.latest.lesson && comparison.previous.lesson && comparison.latest.lesson.bpm !== comparison.previous.lesson.bpm && <p className="text-sm text-dim">テンポが異なる録音です。表示されたBPMを確認して比較してください。</p>}
            <button type="button" className={secondary} disabled={disabled} onClick={() => { setA(comparison.latest.id); setB(comparison.previous!.id); }}>最新と前週をA/Bにセット</button>
          </> : <p className="text-sm text-dim">この期間に同じ教材の録音はありません。</p>}
        </> : <p className="text-sm text-dim">この教材の保存済み録音はありません。</p>}
      </div>}
      {draft && selectedId !== null && <button type="button" className={secondary} disabled={disabled} onClick={() => select(draft)}>未保存の録音に戻る</button>}
      {!takes.length && <p className="text-sm text-dim">保存済み録音はありません。</p>}
      {!!takes.length && !visibleTakes.length && <p className="text-sm text-dim">この条件に合う録音はありません。</p>}
      <ul>{visibleTakes.map((take) => <li key={take.id} className="flex flex-wrap items-center gap-2 border-b border-hair py-2">
        <button type="button" className={`${secondary} min-w-0 flex-1 break-words text-left`} disabled={disabled} aria-pressed={selectedId === take.id} onClick={() => select(take)}>{takeLabel(take)}</button>
        <span className="font-mono text-xs text-dim">{Math.ceil(take.durationMs / 1000)} s</span>
        <button type="button" className={secondary} disabled={disabled} aria-label={t('「{0}」を削除', take.name)} onClick={() => void remove(take)}>削除</button>
      </li>)}</ul>
      {visibleTakes.length >= 2 && <fieldset className="min-w-0 space-y-2" disabled={disabled}>
        <legend className="text-sm font-semibold text-ink">A/Bを切り替えて聴き比べ</legend>
        <p className="text-sm text-dim">再生ボタンで先頭から聴きます。同時には再生しません。</p>
        {([{ label: 'A', value: visibleTakes.some((take) => take.id === a) ? a : '', set: setA }, { label: 'B', value: visibleTakes.some((take) => take.id === b) ? b : '', set: setB }]).map((slot) => <div key={slot.label} className="flex flex-wrap gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">{slot.label}<select className="min-h-12 min-w-0 flex-1 rounded-lg border border-hair bg-panel px-2" value={slot.value} onChange={(event) => slot.set(event.target.value)}><option value="">録音を選択</option>{visibleTakes.map((take) => <option key={take.id} value={take.id}>{takeLabel(take)}</option>)}</select></label>
          <button type="button" className={secondary} disabled={!slot.value || disabled} onClick={() => { const take = takes.find((item) => item.id === slot.value); if (take) select(take, true); }}>{t('{0}を再生', slot.label)}</button>
        </div>)}
      </fieldset>}
    </div>
  </section>;
}
