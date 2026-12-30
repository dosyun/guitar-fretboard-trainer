import { getNoteIndex } from '../data/fretboard';
import { BOARD } from '../data/boardPalette';
import type { NoteName } from '../types';

interface VoicingDiagramProps {
  voicing: { label: string; frets: (number | 'x')[] };
  rootNote: NoteName;
  displayMode?: 'note' | 'degree' | 'both';
  absolute?: boolean;
  /** 譜例と同じ異名同音の表記を使う場合は6弦から順に指定する。 */
  noteLabels?: readonly (string | null)[];
  activeString?: number;
  changedStrings?: number[];
  selected?: boolean;
  onClick?: () => void;
}

const STRING_SPACING = 76;
const FRET_SPACING = 84;
const STRINGS = 6;
const FRETS = 4;
const PADDING_TOP = 76;
const PADDING_LEFT = 60;
const PADDING_RIGHT = 40;
const PADDING_BOTTOM = 24;
const DOT_R = 32;

const totalWidth = PADDING_LEFT + STRING_SPACING * (STRINGS - 1) + PADDING_RIGHT;
const totalHeight = PADDING_TOP + FRET_SPACING * FRETS + PADDING_BOTTOM;

const NOTE_NAMES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const OPEN_STRINGS = [4, 9, 2, 7, 11, 4]; // 6弦→1弦: E,A,D,G,B,E

const DEGREE_LABELS: Record<number, string> = {
  0: 'R', 1: '♭2', 2: '2', 3: '♭3', 4: '3', 5: '4',
  6: '♭5', 7: '5', 8: '♭6', 9: '6', 10: '♭7', 11: 'M7',
};

function getNoteName(semitone: number): string {
  return NOTE_NAMES_FLAT[((semitone % 12) + 12) % 12];
}

export function VoicingDiagram({
  voicing, rootNote, displayMode = 'note', absolute = false, selected, onClick, noteLabels, activeString, changedStrings,
}: VoicingDiagramProps) {
  const rootIdx = getNoteIndex(rootNote);

  let actualFrets: (number | 'x')[];
  if (absolute) {
    actualFrets = [...voicing.frets];
  } else {
    const rootStringIdx = voicing.frets.findIndex(f => f === 0);
    const rootOpenNote = OPEN_STRINGS[rootStringIdx];
    let baseFret = (rootIdx - rootOpenNote + 12) % 12;
    if (baseFret === 0) baseFret = 12;
    actualFrets = voicing.frets.map(offset =>
      offset === 'x' ? 'x' : baseFret + (offset as number)
    );
  }

  const nonZeroFrets = actualFrets.filter((f): f is number => f !== 'x' && f > 0);
  const minFret = nonZeroFrets.length > 0 ? Math.min(...nonZeroFrets) : 1;
  const hasOpenString = actualFrets.some(f => f === 0);
  const startFret = hasOpenString ? 1 : minFret;

  return (
    <div
      onClick={onClick}
      className={`flex flex-col items-center rounded-lg border p-2 ${
        selected ? 'bg-accent-soft border-accent' : onClick ? 'cursor-pointer border-transparent hover:bg-panel' : 'border-transparent'
      }`}
    >
      {voicing.label && <div className="text-base font-semibold text-ink mb-1">{voicing.label}</div>}

      <svg data-neck="" viewBox={`0 0 ${totalWidth} ${totalHeight}`} className="w-full h-auto">
        {/* フレット番号 */}
        {startFret > 1 && (
          <text x={PADDING_LEFT - 8} y={PADDING_TOP + FRET_SPACING * 0.5}
            textAnchor="end" dominantBaseline="central" fontSize={20} fill={BOARD.stringLabel}>
            {startFret}fr
          </text>
        )}

        {/* ナット */}
        {startFret === 1 && (
          <rect x={PADDING_LEFT} y={PADDING_TOP - 10}
            width={STRING_SPACING * (STRINGS - 1)} height={10}
            fill={BOARD.nut} rx={2} />
        )}

        {/* フレット線 */}
        {Array.from({ length: FRETS + 1 }, (_, i) => (
          <line key={`fret-${i}`}
            x1={PADDING_LEFT} y1={PADDING_TOP + FRET_SPACING * i}
            x2={PADDING_LEFT + STRING_SPACING * (STRINGS - 1)} y2={PADDING_TOP + FRET_SPACING * i}
            stroke={BOARD.fretwire} strokeWidth={1} />
        ))}

        {changedStrings?.map((number) => (
          <rect key={number} x={PADDING_LEFT + STRING_SPACING * (STRINGS - number) - 32}
            y={PADDING_TOP - 58} width={64} height={FRET_SPACING * FRETS + 58}
            fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={2} rx={10} />
        ))}
        {/* 弦 */}
        {Array.from({ length: STRINGS }, (_, i) => (
          <line key={`string-${i}`}
            x1={PADDING_LEFT + STRING_SPACING * i} y1={PADDING_TOP}
            x2={PADDING_LEFT + STRING_SPACING * i} y2={PADDING_TOP + FRET_SPACING * FRETS}
            stroke={activeString === STRINGS - i ? 'var(--accent)' : BOARD.string} strokeWidth={activeString === STRINGS - i ? 6 : 2 + (STRINGS - 1 - i) * 0.6} />
        ))}

        {/* ミュート・開放弦 */}
        {actualFrets.map((fret, strIdx) => {
          const cx = PADDING_LEFT + STRING_SPACING * strIdx;
          const cy = PADDING_TOP - 32;
          if (fret === 'x') return (
            <text key={`top-${strIdx}`} x={cx} y={cy}
              textAnchor="middle" dominantBaseline="central"
              fontSize={26} fill="var(--wrong)" fontWeight={700}>×</text>
          );
          if (fret === 0) return (
            <circle key={`top-${strIdx}`} cx={cx} cy={cy} r={12}
              fill="none" stroke={BOARD.string} strokeWidth={3} />
          );
          return null;
        })}

        {/* ドット */}
        {actualFrets.map((fret, strIdx) => {
          if (fret === 'x' || fret === 0) return null;
          const relFret = (fret as number) - startFret + 1;
          if (relFret < 1 || relFret > FRETS) return null;

          const cx = PADDING_LEFT + STRING_SPACING * strIdx;
          const cy = PADDING_TOP + FRET_SPACING * relFret - FRET_SPACING / 2;
          const noteAtPos = (OPEN_STRINGS[strIdx] + (fret as number)) % 12;
          const isRoot = noteAtPos === rootIdx;
          const interval = ((noteAtPos - rootIdx) + 12) % 12;

          const noteName = noteLabels?.[strIdx] ?? getNoteName(noteAtPos);
          const degreeName = DEGREE_LABELS[interval];

          return (
            <g key={`dot-${strIdx}`}>
              <circle cx={cx} cy={cy} r={DOT_R} fill={isRoot ? 'var(--accent)' : 'var(--panel)'} />
              {displayMode === 'both' ? (
                <>
                  <text x={cx} y={cy - 10} textAnchor="middle" dominantBaseline="central"
                    fontSize={17} fill={isRoot ? 'var(--bg)' : 'var(--ink)'} fontWeight={700}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}>
                    {noteName}
                  </text>
                  <text x={cx} y={cy + 10} textAnchor="middle" dominantBaseline="central"
                    fontSize={17} fill={isRoot ? 'var(--bg)' : 'var(--dim)'}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}>
                    {degreeName}
                  </text>
                </>
              ) : (
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central"
                  fontSize={noteLabels ? (noteName.length > 1 ? 32 : 40) : 18} fill={isRoot ? 'var(--bg)' : 'var(--ink)'} fontWeight={700}
                  style={{ pointerEvents: 'none', userSelect: 'none' }}>
                  {displayMode === 'degree' ? degreeName : noteName}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* フレット番号列 */}
      <div className="string-frets text-xs text-dim mt-0.5 flex w-full">
        {actualFrets.map((f, i) => (
          <span key={i} className="flex-1 text-center">
            {f === 'x' ? '×' : f}
          </span>
        ))}
      </div>
    </div>
  );
}
