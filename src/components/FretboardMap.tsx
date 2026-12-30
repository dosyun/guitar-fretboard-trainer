import { getNoteAt, getNoteLabel, getIntervalAt, NOTE_COLORS, INTERVAL_COLORS } from '../data/fretboard';
import { getOpenStringName } from '../data/fretboard';
import { BOARD } from '../data/boardPalette';
import type { Accidental, NoteName } from '../types';

interface FretboardMapProps {
  maxFret: number;
  accidental: Accidental;
  displayMode: 'notes' | 'intervals';
  rootNote: NoteName;
  highlightStrings?: number[];  // 絞り込み対象の弦
  highlightFretRange?: [number, number]; // 絞り込み対象のフレット範囲
  highlightNotes?: string[] | null; // 絞り込み対象の音名 (null=全て)
}

// レイアウト定数
const NUT_WIDTH = 4;

const SINGLE_DOTS = [3, 5, 7, 9];
const DOUBLE_DOT = 12;

export function FretboardMap({
  maxFret,
  accidental,
  displayMode,
  rootNote,
  highlightStrings,
  highlightFretRange,
  highlightNotes,
}: FretboardMapProps) {
  // both表示時はマーカーを大きくする
  const isBoth = accidental === 'both';
  const MARKER_R = isBoth ? 15 : 10;
  const STRING_SPACING = isBoth ? 40 : 24;
  const FRET_WIDTH = isBoth ? 80 : 55;
  // 弦名、開放弦の丸、ナットを別々の列に置く。
  const PADDING_LEFT = isBoth ? 74 : 64;
  // 両表記で弦間が広がっても、フレット番号の上に余白を残す。
  const PADDING_TOP = STRING_SPACING / 2 + 20;
  const PADDING_RIGHT = 15;
  const FONT_SIZE = isBoth ? 7 : 8;

  const totalWidth = PADDING_LEFT + NUT_WIDTH + FRET_WIDTH * maxFret + PADDING_RIGHT;
  const totalHeight = PADDING_TOP + STRING_SPACING * 5 + MARKER_R + 5;

  const fretX = (fret: number) =>
    PADDING_LEFT + NUT_WIDTH + FRET_WIDTH * fret;

  const stringY = (stringIndex: number) =>
    PADDING_TOP + STRING_SPACING * (5 - stringIndex);

  const posX = (fret: number) =>
    fret === 0
      ? PADDING_LEFT - MARKER_R - 2
      : fretX(fret) - FRET_WIDTH / 2;

  const isInRange = (s: number, f: number) => {
    const stringOk = !highlightStrings || highlightStrings.includes(s);
    const fretOk = !highlightFretRange || (f >= highlightFretRange[0] && f <= highlightFretRange[1]);
    const noteOk = !highlightNotes || highlightNotes.includes(getNoteAt(s, f, accidental));
    return stringOk && fretOk && noteOk;
  };

  return (
    <svg data-neck=""
      viewBox={`0 0 ${totalWidth} ${totalHeight}`}
      className="w-full"
      style={{ minWidth: `${maxFret * (isBoth ? 70 : 50)}px` }}
    >
      {/* 背景 */}
      <rect
        x={PADDING_LEFT}
        y={PADDING_TOP - STRING_SPACING / 2}
        width={NUT_WIDTH + FRET_WIDTH * maxFret}
        height={STRING_SPACING * 5 + STRING_SPACING}
        rx={2}
        fill={BOARD.board}
      />

      {/* ナット */}
      <rect
        x={PADDING_LEFT}
        y={PADDING_TOP - STRING_SPACING / 2}
        width={NUT_WIDTH}
        height={STRING_SPACING * 5 + STRING_SPACING}
        fill={BOARD.nut}
        rx={1}
      />

      {/* フレット線 */}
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

      {/* ポジションマーク */}
      {SINGLE_DOTS.filter((f) => f <= maxFret).map((f) => (
        <circle
          key={`dot-${f}`}
          cx={fretX(f) - FRET_WIDTH / 2}
          cy={PADDING_TOP + STRING_SPACING * 2.5}
          r={5}
          fill={BOARD.inlay}
        />
      ))}
      {DOUBLE_DOT <= maxFret && (
        <>
          <circle cx={fretX(DOUBLE_DOT) - FRET_WIDTH / 2} cy={PADDING_TOP + STRING_SPACING * 1.5} r={5} fill={BOARD.inlay} />
          <circle cx={fretX(DOUBLE_DOT) - FRET_WIDTH / 2} cy={PADDING_TOP + STRING_SPACING * 3.5} r={5} fill={BOARD.inlay} />
        </>
      )}

      {/* フレット番号 */}
      {Array.from({ length: maxFret }, (_, i) => i + 1).map((f) => (
        <text
          key={`fn-${f}`}
          x={fretX(f) - FRET_WIDTH / 2}
          y={PADDING_TOP - STRING_SPACING / 2 - 6}
          textAnchor="middle"
          fontSize={9}
          fill={BOARD.fretNumber}
        >
          {f}
        </text>
      ))}

      {/* 弦 */}
      {Array.from({ length: 6 }, (_, s) => (
        <line
          key={`string-${s}`}
          x1={PADDING_LEFT}
          y1={stringY(s)}
          x2={PADDING_LEFT + NUT_WIDTH + FRET_WIDTH * maxFret}
          y2={stringY(s)}
          stroke={BOARD.string}
          strokeWidth={1 + s * 0.3}
        />
      ))}

      {/* 弦名ラベル */}
      {Array.from({ length: 6 }, (_, s) => (
        <text
          key={`sn-${s}`}
          x={16}
          y={stringY(s)}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={10}
          fill={BOARD.stringLabel}
          fontWeight={500}
        >
          {getOpenStringName(s)}
        </text>
      ))}

      {/* ノート/度数表示 */}
      {Array.from({ length: 6 }, (_, s) =>
        Array.from({ length: maxFret + 1 }, (_, f) => {
          const inRange = isInRange(s, f);
          const noteKey = getNoteAt(s, f, 'sharp'); // 色引き用は常にsharp
          const noteDisplay = displayMode === 'notes' ? getNoteLabel(s, f, accidental) : '';
          const interval = getIntervalAt(s, f, rootNote);
          const label = displayMode === 'notes' ? noteDisplay : interval;
          const noteColor = NOTE_COLORS[noteKey] || { bg: 'var(--dim)', text: 'var(--bg)', border: 'var(--hair)' };
          const intervalColor = INTERVAL_COLORS[interval] || 'var(--dim)';

          const circleFill = displayMode === 'notes'
            ? noteColor.bg
            : interval === 'R' ? INTERVAL_COLORS.R : 'var(--ink)';
          const circleStroke = displayMode === 'notes'
            ? noteColor.border
            : (inRange ? intervalColor : 'var(--dim)');
          const textFill = displayMode === 'notes'
            ? noteColor.text
            : interval === 'R' ? 'var(--ink)' : intervalColor;

          return (
            <g key={`n-${s}-${f}`} opacity={inRange ? 1 : 0.15}>
              <circle
                cx={posX(f)}
                cy={stringY(s)}
                r={MARKER_R}
                fill={circleFill}
                stroke={circleStroke}
                strokeWidth={1.5}
              />
              <text
                x={posX(f)}
                y={stringY(s)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={displayMode === 'intervals' && interval === 'R' ? 10 : FONT_SIZE}
                fontWeight={600}
                fill={textFill}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {label}
              </text>
            </g>
          );
        })
      )}
    </svg>
  );
}
