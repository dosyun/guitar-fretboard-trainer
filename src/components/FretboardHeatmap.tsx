import { getNoteLabel, getOpenStringName } from '../data/fretboard';
import { getNoteRecognitionMetrics } from '../data/practiceStore';
import { BOARD } from '../data/boardPalette';
import type { Accidental } from '../types';
import type { CellMetrics } from '../types/practice';

export type HeatMetric = 'weakness' | 'error' | 'speed';

interface FretboardHeatmapProps {
  maxFret: number;
  accidental: Accidental;
  metric?: HeatMetric;
  /** 記録がないとき指板の中央に案内文を重ねる。周りで同じ説明をしている画面では false */
  emptyHint?: boolean;
  compact?: boolean;
}

// レイアウト (FretboardMap の非both設定に揃える)
const PADDING_TOP = 36;
const NUT_WIDTH = 4;
const MARKER_R = 10;
const STRING_SPACING = 24;
const FRET_WIDTH = 55;
const PADDING_LEFT = 64;
const PADDING_RIGHT = 15;

const SINGLE_DOTS = [3, 5, 7, 9];
const DOUBLE_DOT = 12;

const FAST_MS = 1200;
const SLOW_MS = 4000;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** 指標値 0-1（総合=誤答0.6+遅さ0.4 / 誤答=誤答率 / 遅さ=反応の遅さ） */
function metricValue(m: CellMetrics, metric: HeatMetric): number {
  const slowness = clamp01((m.avgMs - FAST_MS) / (SLOW_MS - FAST_MS));
  if (metric === 'error') return m.errorRate;
  if (metric === 'speed') return slowness;
  return 0.6 * m.errorRate + 0.4 * slowness;
}

/** 色: 緑(良)→琥珀→赤(要対策)。濃さ=指標の強さ。 */
function heat(v: number): { fill: string; opacity: number } {
  const fill = v < 0.25 ? 'var(--correct)' : v < 0.55 ? 'var(--accent)' : 'var(--wrong)';
  return { fill, opacity: 0.35 + 0.55 * clamp01(Math.max(v, 0.18)) };
}

export function FretboardHeatmap({ maxFret, accidental, metric = 'weakness', emptyHint = true, compact = false }: FretboardHeatmapProps) {
  const metrics = getNoteRecognitionMetrics();
  const byCell = new Map<string, CellMetrics>();
  metrics.forEach((m) => byCell.set(`${m.pos.string}:${m.pos.fret}`, m));
  const hasData = metrics.length > 0;

  const totalWidth = PADDING_LEFT + NUT_WIDTH + FRET_WIDTH * maxFret + PADDING_RIGHT;
  const totalHeight = PADDING_TOP + STRING_SPACING * 5 + MARKER_R + 5;

  const fretX = (fret: number) => PADDING_LEFT + NUT_WIDTH + FRET_WIDTH * fret;
  const stringY = (s: number) => PADDING_TOP + STRING_SPACING * (5 - s);
  const posX = (fret: number) => (fret === 0 ? PADDING_LEFT - MARKER_R - 2 : fretX(fret) - FRET_WIDTH / 2);

  return (
    <svg data-neck=""
      viewBox={`0 0 ${totalWidth} ${totalHeight}`}
      className="w-full"
      style={compact ? undefined : { minWidth: `${maxFret * 50}px` }}
    >
      <rect
        x={PADDING_LEFT}
        y={PADDING_TOP - STRING_SPACING / 2}
        width={NUT_WIDTH + FRET_WIDTH * maxFret}
        height={STRING_SPACING * 5 + STRING_SPACING}
        rx={2}
        fill={BOARD.board}
      />
      <rect
        x={PADDING_LEFT}
        y={PADDING_TOP - STRING_SPACING / 2}
        width={NUT_WIDTH}
        height={STRING_SPACING * 5 + STRING_SPACING}
        fill={BOARD.nut}
        rx={1}
      />

      {Array.from({ length: maxFret }, (_, i) => i + 1).map((f) => (
        <line
          key={`fret-${f}`}
          x1={fretX(f)}
          y1={PADDING_TOP - STRING_SPACING / 2}
          x2={fretX(f)}
          y2={PADDING_TOP + STRING_SPACING * 5 + STRING_SPACING / 2}
          stroke={BOARD.fretwire}
          strokeWidth={1.5}
        />
      ))}

      {SINGLE_DOTS.filter((f) => f <= maxFret).map((f) => (
        <circle key={`dot-${f}`} cx={fretX(f) - FRET_WIDTH / 2} cy={PADDING_TOP + STRING_SPACING * 2.5} r={5} fill={BOARD.inlay} />
      ))}
      {DOUBLE_DOT <= maxFret && (
        <>
          <circle cx={fretX(DOUBLE_DOT) - FRET_WIDTH / 2} cy={PADDING_TOP + STRING_SPACING * 1.5} r={5} fill={BOARD.inlay} />
          <circle cx={fretX(DOUBLE_DOT) - FRET_WIDTH / 2} cy={PADDING_TOP + STRING_SPACING * 3.5} r={5} fill={BOARD.inlay} />
        </>
      )}

      {Array.from({ length: maxFret }, (_, i) => i + 1).map((f) => (
        <text key={`fn-${f}`} x={fretX(f) - FRET_WIDTH / 2} y={PADDING_TOP - STRING_SPACING / 2 - 6} textAnchor="middle" fontSize={compact ? 14 : 9} fill={BOARD.fretNumber}>
          {f}
        </text>
      ))}

      {Array.from({ length: 6 }, (_, s) => (
        <line key={`string-${s}`} x1={PADDING_LEFT} y1={stringY(s)} x2={PADDING_LEFT + NUT_WIDTH + FRET_WIDTH * maxFret} y2={stringY(s)} stroke={BOARD.string} strokeWidth={1 + s * 0.3} />
      ))}

      {Array.from({ length: 6 }, (_, s) => (
        <text key={`sn-${s}`} x={16} y={stringY(s)} textAnchor="middle" dominantBaseline="central" fontSize={compact ? 14 : 10} fill={BOARD.stringLabel} fontWeight={500}>
          {getOpenStringName(s)}
        </text>
      ))}

      {/* ヒートマップのセル: 出題済みのみ着色 */}
      {Array.from({ length: 6 }, (_, s) =>
        Array.from({ length: maxFret + 1 }, (_, f) => {
          const m = byCell.get(`${s}:${f}`);
          if (!m || m.n === 0) return null;
          const { fill, opacity } = heat(metricValue(m, metric));
          return (
            <g key={`h-${s}-${f}`}>
              <circle cx={posX(f)} cy={stringY(s)} r={MARKER_R} fill={fill} opacity={opacity} />
              <text
                x={posX(f)}
                y={stringY(s)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={8}
                fontWeight={600}
                fill="var(--bg)"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {getNoteLabel(s, f, accidental)}
              </text>
            </g>
          );
        })
      )}

      {!hasData && emptyHint && (
        <text x={totalWidth / 2} y={totalHeight / 2} textAnchor="middle" dominantBaseline="central" fontSize={11} fill={BOARD.stringLabel}>
          まだ記録がありません — クイズで音名を練習すると弱点が色で見えます
        </text>
      )}
    </svg>
  );
}
