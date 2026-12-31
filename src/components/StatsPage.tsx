import { currentLanguageUrl, intervalLabel } from '../i18n';
import { PracticeCalendar } from './PracticeCalendar';
import { WeeklyProgress } from './WeeklyProgress';
import { CourseProgress } from './CourseProgress';
import { DrillLog } from './DrillLog';
import { useState } from 'react';
import { Segmented } from 'antd';
import { FretboardHeatmap } from './FretboardHeatmap';
import type { HeatMetric } from './FretboardHeatmap';
import { ProgressChart } from './ProgressChart';
import { MasteryBar } from './MasteryBar';
import { SkillMap } from './SkillMap';
import { MistakeClinic } from './MistakeClinic';
import { getAllSessions, getAllAttempts, getNoteRecognitionMetrics, getDegreeMetrics, getOverallStats } from '../data/practiceStore';
import type { Accidental } from '../types';
import type { DegreeMetrics } from '../types/practice';

const HEAT_HINT: Record<HeatMetric, string> = {
  weakness: '音名認識の弱点（誤答＋遅さ）',
  error: '間違える場所 — 答えを確認して復習',
  speed: '正解だが遅い場所 — 素早い反応を反復',
};

interface StatsPageProps {
  maxFret: number;
  accidental: Accidental;
  onDrill: (note: string | string[]) => void;
  onDrillString: (string: number) => void;
  onDrillFret: (range: [number, number]) => void;
}

const sec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const FAST_MS = 1200;
const SLOW_MS = 4000;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const degreeWeak = (m: DegreeMetrics) =>
  0.6 * m.errorRate + 0.4 * clamp01((m.avgMs - FAST_MS) / (SLOW_MS - FAST_MS));
const heatColor = (w: number) => (w < 0.25 ? 'var(--correct)' : w < 0.55 ? 'var(--accent)' : 'var(--wrong)');

export function StatsPage({ maxFret, accidental, onDrill, onDrillString, onDrillFret }: StatsPageProps) {
  const [heatMetric, setHeatMetric] = useState<HeatMetric>('weakness');
  const sessions = getAllSessions();
  const attempts = getAllAttempts();
  const metrics = getNoteRecognitionMetrics();
  const degreeWorst = [...getDegreeMetrics()].sort((a, b) => degreeWeak(b) - degreeWeak(a));

  // 全体サマリは Home と同じ定義（完了セッション基準）で統一する。
  const overall = getOverallStats();
  const accuracy = Math.round(overall.accuracy * 100);

  const hasData = sessions.length > 0 || attempts.length > 0 || metrics.length > 0;
  const completedSessionIds = new Set(sessions.map((s) => s.id));
  const unfinalizedCount = attempts.filter((attempt) => !completedSessionIds.has(attempt.sessionId)).length;

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 space-y-8">
      <div className="text-xs font-medium text-dim flex items-center gap-2">
        練習の記録
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-ink">成績と弱点</h2>
        <p className="text-sm leading-relaxed text-dim">正答率と反応時間を、指板の場所ごと・度数ごとに集計しています。</p>
      </div>

      <WeeklyProgress attempts={attempts} />
      {currentLanguageUrl() === '/fretboard/' && <PracticeCalendar />}
      <CourseProgress />
      <DrillLog />
      {!hasData ? (
        <div className="border-t border-hair pt-6 text-center space-y-3">
          <p className="text-base text-ink font-semibold text-balance">指板クイズの記録はまだありません</p>
          <p className="text-dim text-sm leading-relaxed text-pretty">
            クイズで音名を練習すると、ここに正答率・反応速度・指板の弱点ヒートマップが表示されます。
          </p>
        </div>
      ) : (
        <>
          {unfinalizedCount > 0 && (
            <div className="bg-glass rounded-lg p-3 text-sm text-pretty">
              <span className="inline-block size-2 rounded-full bg-accent mr-2" aria-hidden="true" />
              <span className="text-ink font-medium">結果にまとめていない回答が{unfinalizedCount}問あります。</span>
              <span className="text-dim"> 累計と弱点分析には反映済みです。</span>
            </div>
          )}

          {/* サマリ readout（回答ログ基準。途中で閉じた回答も「解いた1問」に含める） */}
          {overall.count > 0 && (
            <div className="rounded-2xl bg-surface border border-hair border-t-case-edge p-3 sm:p-6">
              <div className="grid grid-cols-3 gap-3 sm:gap-4 text-center">
                <Stat label="累計問題数" value={`${overall.count}`} />
                <Stat label="総合正答率" value={`${accuracy}%`} />
                <Stat label="平均反応" value={sec(overall.avgMs)} />
              </div>
            </div>
          )}

          {/* 指板習熟度 */}
          <div className="grid items-start gap-4 md:grid-cols-2">
            <div className="min-w-0"><MasteryBar maxFret={maxFret} accidental={accidental} /></div>

          {/* スキルマップ（種類別の正答率） */}
            <div className="min-w-0"><SkillMap /></div>
          </div>

          {/* 弱点診断（言語化） */}
          <MistakeClinic accidental={accidental} onDrill={onDrill} onDrillString={onDrillString} onDrillFret={onDrillFret} />

          {/* 推移グラフ（終了済みセッションのみ） */}
          {sessions.length > 0 && <ProgressChart sessions={sessions} />}

          {/* ヒートマップ（総合/誤答/遅さ 切替） */}
          <div className="space-y-4 border-t border-hair pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-ink">指板ヒートマップ</h2>
              <Segmented
                size="small"
                value={heatMetric}
                onChange={(v) => setHeatMetric(v as HeatMetric)}
                options={[
                  { label: '総合', value: 'weakness' },
                  { label: '誤答', value: 'error' },
                  { label: '遅さ', value: 'speed' },
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-dim">
              <span className="text-pretty">{HEAT_HINT[heatMetric]}</span>
              <Legend />
            </div>
            <div className="min-w-0 bg-glass rounded-lg p-4 overflow-x-auto">
              <div className="min-w-[640px]"><FretboardHeatmap maxFret={maxFret} accidental={accidental} metric={heatMetric} /></div>
            </div>
          </div>

          {/* 度数の弱点（度数モード） */}
          {degreeWorst.length > 0 && (
            <div className="space-y-4 border-t border-hair pt-6">
              <h2 className="text-sm font-semibold text-ink">度数の弱点（度数モード）</h2>
              <ul className="space-y-4">
                {degreeWorst.map((d) => {
                  const w = degreeWeak(d);
                  return (
                    <li key={d.degree} className="flex items-center gap-3 text-sm">
                      <span className="font-mono text-ink w-12 shrink-0" title={intervalLabel(d.degree)}>{d.degree}</span>
                      <div className="flex-1 h-2 bg-panel overflow-hidden">
                        <div
                          className="h-full"
                          style={{ width: `${Math.max(4, Math.round(w * 100))}%`, background: heatColor(w) }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-dim text-xs w-24 text-right shrink-0">
                        {Math.round(d.errorRate * 100)}% / {sec(d.avgMs)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-glass rounded-lg px-2 py-6 sm:px-6">
      <div className="font-mono tabular-nums text-3xl font-medium text-ink">{value}</div>
      <div className="text-dim text-xs mt-3">{label}</div>
    </div>
  );
}

function Legend() {
  const items = [
    { c: 'var(--correct)', t: '習得' },
    { c: 'var(--accent)', t: '要練習' },
    { c: 'var(--wrong)', t: '苦手' },
  ];
  return (
    <div className="flex items-center gap-2 text-xs text-dim">
      {items.map((i) => (
        <span key={i.t} className="flex items-center gap-1">
          <span className="inline-block size-2 rounded-full" style={{ background: i.c }} aria-hidden="true" />
          {i.t}
        </span>
      ))}
    </div>
  );
}
