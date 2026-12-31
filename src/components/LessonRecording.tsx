import { lazy, Suspense, useContext, useState } from 'react';
import { CourseOrigin } from './courseOrigin';
import { micMode, type MicMode } from '../data/micModes';

const Recorder = lazy(() => import('./TakeRecorder').then(m => ({ default: m.TakeRecorder })));

export function MicPracticeLink({ mode }: { mode: MicMode }) {
  const origin = useContext(CourseOrigin);
  return <a className="flex min-h-12 items-center justify-between gap-2 border-t border-hair text-sm text-ink hover:underline"
    href={'/fretboard/?drill=mic&preset=' + mode + (origin ? '&from=plan-' + origin : '')}>
    <span>{micMode(mode).title}</span><span className="text-dim">マイクで試す ↗</span>
  </a>;
}

export function LessonRecording({ id, title, bpm }: { id: string; title: string; bpm: number }) {
  const origin = useContext(CourseOrigin);
  const [open, setOpen] = useState(false);
  // Keep the recorder mounted when settings change so a draft is never discarded.
  return <div className="space-y-2 border-t border-hair pt-2">
    {open ? <Suspense fallback={<p role="status" className="text-sm text-dim">読み込み中…</p>}>
      <Recorder courseDay={origin} lesson={{ id, title, bpm }} />
    </Suspense> : <button type="button" className="flex min-h-12 w-full items-center justify-between gap-2 text-left text-sm text-ink hover:underline"
      onClick={() => setOpen(true)}>
      <span>この課題を録音・聴き比べ</span><span className="shrink-0 font-mono text-dim">{bpm} BPM ＋</span>
    </button>}
  </div>;
}
