import { currentLanguageUrl, intervalLabel } from './i18n';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Fretboard, PinnedStringLabels } from './components/Fretboard';
import { NoteSelector } from './components/NoteSelector';
import { IntervalSelector } from './components/IntervalSelector';
import { ModeSelector } from './components/ModeSelector';
import { StudioIcon } from './components/StudioIcon';
import { RootSelector } from './components/RootSelector';
import { PracticeReadout } from './components/PracticeReadout';
import { SettingsPanel } from './components/SettingsPanel';
import { PracticeRangeSelector } from './components/PracticeRangeSelector';
import { CagedFormSelector } from './components/CagedFormSelector';
import { CagedLegend } from './components/CagedLegend';
import { HelpPage } from './components/HelpPage';
import { AboutPage } from './components/AboutPage';
import { HomePage } from './components/HomePage';
import { ResultScreen } from './components/ResultScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PwaReloadPrompt } from './components/PwaReloadPrompt';
import { getGoal, isOnboarded, resetOnboarding } from './data/goal';
import { findChordStudy } from './data/chordStudy';
import { DisplayControls, HandSwitch } from './components/DisplayControls';
import { LeftHanded } from './hooks/useLeftHanded';
import { activityLink } from './data/activityLink';
import { routineAtEntry } from './data/routine';
import { RoutineBar } from './components/PracticeRoutine';
import { FavoriteButton } from './components/Favorites';
import { CourseOrigin } from './components/courseOrigin';
import { parsePlan, planLink } from './data/goalProgress';
import { usePracticeSetting } from './hooks/usePracticeSetting';
import { PRACTICE_ROOTS, readPracticeSetting, writePracticeSetting } from './data/practiceSettings';
import { loadBasicRange, saveBasicRange } from './data/basicRange';
import { useDrillSetting } from './hooks/useDrillSetting';
import { rememberActivity } from './data/drillHistory';
import { LESSONS } from './data/lessons';
import { DRILL_NAMES, isPracticalDrill, readPracticalDrill, type PracticalDrill } from './data/practicalDrills';
import type { Goal } from './data/goal';

// 初期ロードに不要な画面は遅延ロード（理論タブ・成績・専門クイズ）。
// 名前付きエクスポートを default に射影して lazy() に渡す。
const FretboardMap = lazy(() => import('./components/FretboardMap').then((m) => ({ default: m.FretboardMap })));
const CagedMap = lazy(() => import('./components/CagedMap').then((m) => ({ default: m.CagedMap })));
const CagedQuiz = lazy(() => import('./components/CagedQuiz').then((m) => ({ default: m.CagedQuiz })));
const VoicingPage = lazy(() => import('./components/VoicingPage').then((m) => ({ default: m.VoicingPage })));
const DiatonicPage = lazy(() => import('./components/DiatonicPage').then((m) => ({ default: m.DiatonicPage })));
const ArpeggioPage = lazy(() => import('./components/ArpeggioPage').then((m) => ({ default: m.ArpeggioPage })));
const OpenChordPage = lazy(() => import('./components/OpenChordPage').then((m) => ({ default: m.OpenChordPage })));
const ChordStudy = lazy(() => import('./components/ChordStudy').then((m) => ({ default: m.ChordStudy })));
const ChordChangePractice = lazy(() => import('./components/ChordChangePractice').then((m) => ({ default: m.ChordChangePractice })));
const AccompanimentPractice = lazy(() => import('./components/AccompanimentPractice').then(m => ({ default: m.AccompanimentPractice })));
const MicStudio = lazy(() => import('./components/MicStudio').then(m => ({ default: m.MicStudio })));
const GoalCourses = lazy(() => import('./components/GoalCourses').then(m => ({ default: m.GoalCourses })));
const TechniquePractice = lazy(() => import('./components/TechniquePractice').then(m => ({ default: m.TechniquePractice })));
const PhrasePractice = lazy(() => import('./components/PhrasePractice').then((m) => ({ default: m.PhrasePractice })));
const PerformancePractice = lazy(() => import('./components/PerformancePractice').then((m) => ({ default: m.PerformancePractice })));
const ListeningPractice = lazy(() => import('./components/ListeningPractice').then((m) => ({ default: m.ListeningPractice })));
const BeginnerCourse = lazy(() => import('./components/BeginnerCourse').then((m) => ({ default: m.BeginnerCourse })));
const PentatonicPractice = lazy(() => import('./components/PentatonicPractice').then((m) => ({ default: m.PentatonicPractice })));
const TriadBuilder = lazy(() => import('./components/TriadBuilder').then((m) => ({ default: m.TriadBuilder })));
const KeyFunctionQuiz = lazy(() => import('./components/KeyFunctionQuiz').then((m) => ({ default: m.KeyFunctionQuiz })));
const EarTrainingQuiz = lazy(() => import('./components/EarTrainingQuiz').then((m) => ({ default: m.EarTrainingQuiz })));
const GuideToneTrainer = lazy(() => import('./components/GuideToneTrainer').then((m) => ({ default: m.GuideToneTrainer })));
const ChordToneQuiz = lazy(() => import('./components/ChordToneQuiz').then((m) => ({ default: m.ChordToneQuiz })));
const ChordProgressionQuiz = lazy(() => import('./components/ChordProgressionQuiz').then((m) => ({ default: m.ChordProgressionQuiz })));
const LessonsPage = lazy(() => import('./components/LessonsPage').then((m) => ({ default: m.LessonsPage })));
const StatsPage = lazy(() => import('./components/StatsPage').then((m) => ({ default: m.StatsPage })));
const ScaleMap = lazy(() => import('./components/ScaleMap').then((m) => ({ default: m.ScaleMap })));
const PracticeCourse = lazy(() => import('./components/course/PracticeCourse').then((m) => ({ default: m.PracticeCourse })));
const ScaleQuiz = lazy(() => import('./components/ScaleQuiz').then((m) => ({ default: m.ScaleQuiz })));
import { useQuiz } from './hooks/useQuiz';
import { useScore } from './hooks/useScore';
import { useSession } from './hooks/useSession';
import { getLastSession, clearPracticeData } from './data/practiceStore';
import { trackNoteQuizAttempt } from './data/analytics';
import { recordSkill, clearSkills } from './data/skillStore';
import { isManualTempo } from './data/tempo';
import { courseLocation, readCourseRoute, type CourseEntry } from './data/courseRoute';
import type { SessionSummary } from './types/practice';
import type { Phase } from './data/phases';
import { PHASES } from './data/phases';
import { getNextStage } from './data/stageTutorial';
import { StageTutorial } from './components/StageTutorial';
import { useCagedQuiz } from './hooks/useCagedQuiz';
import { useScaleQuiz } from './hooks/useScaleQuiz';
import { getNoteAt, getIntervalAt, getAllPositionsForNote, INTERVAL_NAMES } from './data/fretboard';
import { toneWhy } from './data/theory';
import { CAGED_ORDER } from './data/caged';
import { SCALES, SCALE_LIST, SCALE_COLORS, isPentatonicBoxScale } from './data/scales';
import type { ScaleName } from './data/scales';
import { Segmented, Switch } from 'antd';
import type { Accidental, FretPosition, NoteName, CagedFormName } from './types';
import './index.css';

type AppView = 'home' | 'practice' | 'theory' | 'stats' | 'settings' | 'course';
type TheoryTab = 'learn' | 'map' | 'scale' | 'caged' | 'voicing' | 'open' | 'diatonic' | 'arpeggio';

function practiceRangeSummary(
  strings: number[],
  fretRange: [number, number],
  notes: string[] | null,
): string {
  const stringLabel = strings.length === 6
    ? '全弦'
    : strings.map((s) => `${6 - s}弦`).join('・');
  const noteLabel = notes === null
    ? '全音'
    : notes.length <= 3 ? notes.join('・') : `${notes.length}音`;
  return `${stringLabel} / ${fretRange[0]}〜${fretRange[1]}F / ${noteLabel}`;
}

// 理論ビューの1行解説（“調べる”を“分かる”に）
const THEORY_INTRO: Record<TheoryTab, string> = {
  learn: '',
  map: '指板の全ポジションの音名・度数を一覧。まず全体像を掴むのに。',
  scale: 'スケール＝ソロやメロディで使う音の集合。ボックスごとに段階的に。',
  caged: 'CAGED＝C/A/G/E/D の5つのフォームを並べて、指板全体を覚える方法。',
  voicing: 'バレーコードの押さえ方を度数で。ルートのある弦でフォームが決まる。',
  open: '開放弦を使うコード。最初に覚える定番フォーム集。',
  diatonic: 'キーで使えるコードの基本セット＋定番進行。曲はこの中で動く。',
  arpeggio: 'コードの構成音を1音ずつ並べる。アドリブやメロディの土台。',
};

const THEORY_TABS: { key: TheoryTab; label: string }[] = [
  { key: 'learn', label: '学ぶ' },
  { key: 'map', label: '指板マップ' },
  { key: 'scale', label: 'スケール' },
  { key: 'caged', label: 'CAGED' },
  { key: 'voicing', label: 'ボイシング' },
  { key: 'open', label: 'オープン' },
  { key: 'diatonic', label: 'ダイアトニック' },
  { key: 'arpeggio', label: 'アルペジオ' },
];

type PracticeMode = 'basic' | 'chord-tone' | 'progression' | 'triad' | 'key-func' | 'ear' | 'guide' | PracticalDrill;

// 練習モードを見通しよくグループ化（スマホの横スクロール見切れ対策）
const PRACTICE_MODE_GROUPS: { label: string; modes: { v: PracticeMode; l: string }[] }[] = [
  { label: '基礎', modes: [{ v: 'basic', l: '基本' }] },
  { label: 'コード', modes: [{ v: 'triad', l: 'トライアド' }, { v: 'chord-tone', l: 'コードトーン' }] },
  { label: '進行・実戦', modes: [{ v: 'progression', l: '進行' }, { v: 'guide', l: 'ガイド音' }, { v: 'key-func', l: 'キー機能' }] },
  { label: '耳', modes: [{ v: 'ear', l: '耳トレ' }] },
];
if (currentLanguageUrl() === '/fretboard/') {
  PRACTICE_MODE_GROUPS.push({ label: 'ギターで弾く', modes:
    (Object.keys(DRILL_NAMES) as PracticalDrill[]).map((v) => ({ v, l: DRILL_NAMES[v] })) });
}

// 遅延ロード後にボタンがDOMへ入った段階で、選択中の項目を帯の中央に寄せる。
function centerTheoryTab(active: HTMLButtonElement | null) {
  const nav = active?.parentElement;
  if (!active || !nav || nav.scrollWidth <= nav.clientWidth) return;
  nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
}

function App() {
  const [accidental, setAccidental] = usePracticeSetting<Accidental>('accidental', 'flat', ['sharp', 'flat', 'both']);
  const [initialCourseRoute] = useState(() => readCourseRoute(
    window.location.pathname, window.location.search, document.referrer,
  ));
  const [courseDay, setCourseDay] = useState<number | undefined>(initialCourseRoute?.day);
  const [courseSource, setCourseSource] = useState<CourseEntry>(initialCourseRoute?.entry ?? 'direct');
  const [left, setLeft] = useDrillSetting('left', 0, 1);
  const toggleHand = () => setLeft((prev) => 1 - prev);
  const [entry] = useState(() => {
    if (window.location.pathname !== '/fretboard/') return {};
    const params = new URLSearchParams(window.location.search);
    const lesson = LESSONS.find((item) => item.id === params.get('lesson'));
    const practice = PRACTICE_MODE_GROUPS.flatMap((g) => g.modes).find((item) => item.v === params.get('practice'));
    return { lesson, practice, report: params.get('report') === 'week' };
  });
  const [initialDrill] = useState(() => readPracticalDrill(window.location.pathname, window.location.search));
  const [initialPreset, setInitialPreset] = useState(() => initialDrill
    ? new URLSearchParams(window.location.search).get('preset') ?? undefined : undefined);
  const [routine, setRoutine] = useState(() => currentLanguageUrl() === '/fretboard/' ? routineAtEntry(window.location.search) : undefined);
  const [originPlan, setOriginPlan] = useState(() => {
    if (currentLanguageUrl() !== '/fretboard/') return;
    const from = new URLSearchParams(window.location.search).get('from');
    return from?.startsWith('plan-') ? parsePlan(from.slice(5)) : undefined;
  });
  const [study, setStudy] = useState(() => !initialDrill && window.location.pathname === '/fretboard/'
    ? findChordStudy(new URLSearchParams(window.location.search).get('chord')) : undefined);
  const [view, setView] = useState<AppView>(() =>
    initialCourseRoute ? 'course'
      : initialDrill || entry.practice || /\/ear-training\/?$/.test(window.location.pathname) ? 'practice' : study || entry.lesson ? 'theory' : entry.report ? 'stats' : 'home');
  const [theoryTab, setTheoryTab] = useState<TheoryTab>(study ? 'open' : 'learn');
  const activeStudy = view === 'theory' && theoryTab === 'open' ? study : undefined;
  const [learnOpenId, setLearnOpenId] = useState<string | undefined>(entry.lesson?.id);
  const [activeStage, setActiveStage] = useState<Phase | null>(null);
  const [settingsShowHelp, setSettingsShowHelp] = useState(false);
  const [settingsShowAbout, setSettingsShowAbout] = useState(false);
  const [mapDisplay, setMapDisplay] = useState<'notes' | 'intervals'>('notes');
  const [mapRoot, setMapRoot] = useState<NoteName>('C');
  const [maxFret, setMaxFret] = usePracticeSetting<number>('max-fret', 12, [12, 15, 17, 19, 22]);
  const [basicRange] = useState(() => loadBasicRange(maxFret));

  // 練習範囲
  const [selectedStrings, setSelectedStrings] = useState(basicRange.strings);
  const [fretRange, setFretRange] = useState(basicRange.fretRange);
  const [selectedNotes, setSelectedNotes] = useState(basicRange.notes);
  const fretboardScrollRef = useRef<HTMLDivElement>(null);

  // CAGED state
  const [cagedSubView, setCagedSubView] = useState<'display' | 'quiz'>('display');
  const [cagedRoot, setCagedRoot] = useState<NoteName>('C');
  const [selectedForms, setSelectedForms] = useState<CagedFormName[]>([...CAGED_ORDER]);
  const [showPentatonic, setShowPentatonic] = useState(false);
  const [showChordTones, setShowChordTones] = useState(true);
  const [cagedDisplayMode, setCagedDisplayMode] = useState<'degree' | 'note' | 'both'>('degree');

  // Scale state
  const [scaleSubView, setScaleSubView] = useState<'display' | 'quiz'>('display');
  const [scaleRoot, setScaleRoot] = useState<NoteName>('A');
  const [scaleName, setScaleName] = useState<ScaleName>('minor-pentatonic');
  const [selectedBox, setSelectedBox] = useState<number | null>(null);
  const [scaleDisplayMode, setScaleDisplayMode] = useState<'degree' | 'note' | 'both'>('degree');

  const { score, recordCorrect, recordWrong, resetScore } = useScore();
  const session = useSession();
  const [result, setResult] = useState<{ summary: SessionSummary; prev: SessionSummary | null; kind: 'daily' | 'challenge'; target: number | null } | null>(null);
  const [sessionTarget, setSessionTarget] = useState<number | null>(null);
  const [sessionKind, setSessionKind] = useState<'daily' | 'challenge'>('challenge');
  // 回答ごとの反応時間 (ms)。読み取り表示の「今回」「平均」に使い、平均は今のセッション分 (末尾 session.count 件)
  const [msLog, setMsLog] = useState<number[]>([]);
  const [challengeLength, setChallengeLength] = usePracticeSetting<number | null>('question-count', 10, [10, 20, 50, null]);
  const [dailyLength, setDailyLength] = usePracticeSetting<number>('daily-count', 15, [10, 15, 20]);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>(() =>
    initialDrill ?? entry.practice?.v ?? (/\/ear-training\/?$/.test(window.location.pathname) ? 'ear' : 'basic'));
  const activeDrill = view === 'practice' && isPracticalDrill(practiceMode) ? practiceMode : undefined;
  const [onboarded, setOnboarded] = useState(isOnboarded());
  const goal = getGoal();
  const entryMode = view === 'practice' && !activeStage
    ? PRACTICE_MODE_GROUPS.flatMap(group => group.modes).find(m => m.v === practiceMode)
    : undefined;
  const activity = entryMode && activityLink(entryMode.v, entryMode.l, initialPreset);
  const activityQuery = activity?.query;
  const activityTitle = activity?.title;

  useEffect(() => {
    const home = currentLanguageUrl();
    const params = new URLSearchParams(window.location.search);
    const selected = new URLSearchParams(activityQuery).get('preset');
    if (selected) params.set('preset', selected);
    else params.delete('preset');
    if (!originPlan && params.get('from')?.startsWith('plan-')) params.delete('from');
    if (!routine || view !== 'practice') params.delete('routine');
    if (routine && practiceMode === 'basic') writePracticeSetting('basic-mode', 'position-to-note');
    if ((originPlan || routine) && view === 'practice' && !activeDrill) params.set('practice', practiceMode);
    else params.delete('practice');
    params.delete('lesson');
    if (view === 'stats' && home === '/fretboard/') params.set('report', 'week');
    else params.delete('report');
    if (home === '/fretboard/') {
      if (activeStudy) rememberActivity('?chord=' + activeStudy.slug, activeStudy.name);
      if (activityQuery && activityTitle) rememberActivity(activityQuery, activityTitle);
    }
    if (activeStudy) params.set('chord', activeStudy.slug);
    else params.delete('chord');
    if (activeDrill) params.set('drill', activeDrill);
    else params.delete('drill');
    let location: string;
    if (view === 'course') {
      location = courseLocation(home, courseDay, params.toString(), window.location.hash);
    } else {
      const path = view === 'practice' && practiceMode === 'ear' ? home + 'ear-training/' : home;
      if (/\/course\/?$/.test(window.location.pathname)) params.delete('day');
      const search = params.toString() ? '?' + params.toString() : '';
      location = path + search + window.location.hash;
    }
    if (window.location.pathname + window.location.search + window.location.hash !== location) {
      window.history.replaceState(window.history.state, '', location);
    }
  }, [view, practiceMode, courseDay, activeStudy, activeDrill, activeStage, initialPreset, originPlan, routine, activityQuery, activityTitle]);

  const {
    quiz,
    started,
    showHint,
    start,
    stop,
    answerNote,
    answerInterval,
    answerPosition,
    next: nextQuestion,
    setMode,
    setRootNote,
    toggleHint,
    correctPositions,
    foundPositions,
    repeatTap,
  } = useQuiz({
    maxFret,
    accidental,
    initialMode: routine && practiceMode === 'basic' ? 'position-to-note' : readPracticeSetting('basic-mode', 'position-to-note', ['position-to-note', 'note-to-position', 'interval'] as const),
    initialRoot: readPracticeSetting('basic-root', 'C', PRACTICE_ROOTS),
    strings: selectedStrings,
    fretRange,
    noteFilter: selectedNotes,
    onCorrect: recordCorrect,
    onWrong: recordWrong,
    onAttempt: (input) => {
      trackNoteQuizAttempt(input.quizType);
      session.record(input);
      setMsLog((log) => [...log.slice(-499), input.responseTimeMs]);
      recordSkill(input.quizType === 'interval' ? 'degree' : 'note', input.isCorrect);
    },
  });

  // CAGED用の別スコア
  const {
    score: cagedScore,
    recordCorrect: cagedRecordCorrect,
    recordWrong: cagedRecordWrong,
    resetScore: cagedResetScore,
  } = useScore();

  const cagedQuiz = useCagedQuiz({
    rootNote: cagedRoot,
    maxFret,
    onCorrect: cagedRecordCorrect,
    onWrong: cagedRecordWrong,
  });

  // Scale quiz
  const {
    score: scaleScore,
    recordCorrect: scaleRecordCorrect,
    recordWrong: scaleRecordWrong,
    resetScore: scaleResetScore,
  } = useScore();

  const scaleQuiz = useScaleQuiz({
    rootNote: scaleRoot,
    scaleName,
    maxFret,
    boxFretRange: selectedBox !== null ? undefined : undefined, // TODO: box range
    onCorrect: scaleRecordCorrect,
    onWrong: scaleRecordWrong,
  });

  const handlePositionClick = (pos: FretPosition) => {
    if (quiz.mode === 'note-to-position' && started) {
      answerPosition(pos);
    }
  };

  // ヒント生成
  const getHintText = (): string | null => {
    if (!quiz.currentPosition) return null;
    const { string: s, fret: f } = quiz.currentPosition;
    const openNote = getNoteAt(s, 0, accidental);
    const hints: string[] = [];

    if (quiz.mode === 'position-to-note' || quiz.mode === 'interval') {
      hints.push(`${openNote}弦の${f}フレット = ${openNote}から半音${f}つ上`);

      // 弦の index は 0 = 6弦（太い）… 5 = 1弦（細い）。細い隣の弦は s + 1
      if (f === 5 && s < 5 && s !== 3) {
        const nextOpen = getNoteAt(s + 1, 0, accidental);
        hints.push(`5フレット = 細い隣の弦(${5 - s}弦)の開放音(${nextOpen})`);
      }
      if (f === 4 && s === 3) {
        hints.push(`3弦の4フレット = 2弦の開放音(${getNoteAt(4, 0, accidental)})`);
      }
      if (f === 12) {
        hints.push(`12フレット = 開放弦と同じ音(${openNote})`);
      }
      // オクターブは2本細い弦の2フレット先。3弦と2弦の間をまたぐと3フレット先
      if (s <= 3) {
        const octaveFret = f + (s <= 1 ? 2 : 3);
        hints.push(`オクターブ上の同じ音 = ${4 - s}弦の${octaveFret}フレット`);
      } else if (f >= 3) {
        hints.push(`オクターブ下の同じ音 = ${8 - s}弦の${f - 3}フレット`);
      }
    }

    return hints.length > 0 ? hints.join(' / ') : null;
  };

  // フレットボード上のラベル表示
  const showLabelAt = (s: number, f: number): string | undefined => {
    if (showHint && quiz.currentPosition && !quiz.feedback) {
      if (f === 0 && s === quiz.currentPosition.string) return getNoteAt(s, 0, accidental);
      if (f === 5 && s === quiz.currentPosition.string) return getNoteAt(s, 5, accidental);
      if (f === 12 && s === quiz.currentPosition.string) return getNoteAt(s, 12, accidental);
    }

    if (!started || !quiz.feedback) return undefined;

    if (quiz.mode === 'position-to-note' && quiz.currentPosition) {
      if (s === quiz.currentPosition.string && f === quiz.currentPosition.fret) {
        return getNoteAt(s, f, accidental);
      }
    }
    if (quiz.mode === 'interval' && quiz.currentPosition) {
      if (s === quiz.currentPosition.string && f === quiz.currentPosition.fret) {
        return getIntervalAt(s, f, quiz.rootNote);
      }
    }
    if (quiz.mode === 'note-to-position' && quiz.feedback === 'wrong' && quiz.currentNote) {
      const positions = getAllPositionsForNote(quiz.currentNote, maxFret, accidental);
      if (positions.some((p) => p.string === s && p.fret === f)) {
        return quiz.currentNote;
      }
    }
    return undefined;
  };

  const getPrompt = () => {
    if (!started) return null;
    if (quiz.mode === 'position-to-note' && quiz.currentPosition) {
      return `${6 - quiz.currentPosition.string}弦 ${quiz.currentPosition.fret}フレットの音名は？`;
    }
    if (quiz.mode === 'note-to-position' && quiz.currentNote) {
      if (foundPositions.length > 0) return `まだ答えていない「${quiz.currentNote}」の位置をタップしてください`;
      return `「${quiz.currentNote}」の位置をタップしてください`;
    }
    if (quiz.mode === 'interval' && quiz.currentPosition) {
      return `ルート ${quiz.rootNote} に対する度数は？ (${6 - quiz.currentPosition.string}弦 ${quiz.currentPosition.fret}フレット)`;
    }
    return null;
  };

  const getFeedbackMsg = () => {
    if (!quiz.feedback) return null;
    if (quiz.feedback === 'correct') return '正解!';
    if (quiz.correctAnswer) return `不正解... 正解: ${quiz.mode === 'interval' ? intervalLabel(quiz.correctAnswer) : quiz.correctAnswer}`;
    return '不正解...';
  };

  // 度数モードの「なぜ?」（その場で理解：半音数と役割）
  const getIntervalWhy = (): string | null => {
    if (quiz.mode !== 'interval' || !quiz.feedback || !quiz.currentPosition) return null;
    const deg = getIntervalAt(quiz.currentPosition.string, quiz.currentPosition.fret, quiz.rootNote);
    const note = getNoteAt(quiz.currentPosition.string, quiz.currentPosition.fret, accidental);
    return toneWhy(deg, INTERVAL_NAMES.indexOf(deg), quiz.rootNote, note);
  };

  // ===== 練習セッション制御 =====

  // チャレンジ（自由練習）: ランダム・選んだ問題数・100%でクリア。
  const handleStart = () => {
    setResult(null);
    resetScore();
    setSessionKind('challenge');
    setSessionTarget(challengeLength);
    session.startSession('free');
    start(quiz.mode, quiz.rootNote, undefined, false);
  };

  // 練習/Homeからの「学ぶ」導線: 理論>学ぶ へ。lessonId 指定でそのレッスンを直接開く。
  const goToLearn = (lessonId?: string) => {
    setLearnOpenId(lessonId);
    setTheoryTab('learn');
    setView('theory');
  };

  // 目的に合ったおすすめ練習モードへ
  const handleStartGoal = (g: Goal) => {
    if (g.id === 'note') {
      handleStartPhase(getNextStage('note') ?? PHASES[0]);
      return;
    }
    setResult(null);
    setPracticeMode(g.practiceMode);
    if (g.practiceMode === 'basic' && g.basicMode) setMode(g.basicMode);
    setView('practice');
  };

  // レッスンの「見る/練習する」導線: 理論サブタブ or 練習モードへ。
  const openCourse = (entry: CourseEntry, day?: number) => {
    stop();
    setActiveStage(null);
    setResult(null);
    setCourseDay(day);
    setCourseSource(entry);
    setView('course');
  };

  const handleLessonGoto = (target: string) => {
    if (target === 'course' && currentLanguageUrl() === '/fretboard/en/') target = 'practice-triad';
    if (target === 'course') {
      openCourse('lesson', 1);
      return;
    }
    const practiceTarget: Record<string, PracticeMode> = {
      'practice-chord': 'chord-tone',
      'practice-prog': 'progression',
      'practice-triad': 'triad',
      'practice-keyfunc': 'key-func',
      'practice-ear': 'ear',
      'practice-guide': 'guide',
      'practice-basic': 'basic',
    };
    const pm = practiceTarget[target];
    if (pm) { setPracticeMode(pm); setResult(null); setView('practice'); }
    else setTheoryTab(target as TheoryTab);
  };

  // 段階の範囲はチュートリアル内で扱い、自由練習の設定は引き継ぐ。
  const handleStartPhase = (p: Phase) => {
    stop();
    setSessionTarget(null);
    setResult(null);
    setPracticeMode('basic');
    setActiveStage(p);
    setView('practice');
  };

  const changeView = (nextView: AppView) => {
    setRoutine(undefined);
    setInitialPreset(undefined);
    setOriginPlan(undefined);
    setActiveStage(null);
    setView(nextView);
  };

  const selectPractice = (mode: PracticeMode) => {
    if (isPracticalDrill(mode)) {
      stop();
      setSessionTarget(null);
    }
    setResult(null);
    setPracticeMode(mode);
    changeView('practice');
  };

  const closeDrill = () => {
    setPracticeMode('basic');
    changeView('home');
  };

  // 弱点ドリル: 指定した音だけを N問(既定10)・ノート→位置で集中練習（ループを閉じる導線）。
  const handleStartDrill = (note: string | string[], count = 10) => {
    const notes = Array.isArray(note) ? note : [note];
    const scope = { strings: [0, 1, 2, 3, 4, 5], fretRange: [0, maxFret] as [number, number], noteFilter: notes };
    setSelectedStrings(scope.strings);
    setFretRange(scope.fretRange);
    setSelectedNotes(notes);
    setResult(null);
    resetScore();
    setSessionKind('challenge');
    setSessionTarget(count);
    session.startSession('free');
    setPracticeMode('basic');
    setView('practice');
    start('note-to-position', quiz.rootNote, scope, true);
  };

  // 弦ドリル: 指定の弦だけを位置→音名・弱点優先で集中練習（MistakeClinic「N弦が弱い」から）。
  const handleStartDrillString = (string: number, count = 10) => {
    const scope = { strings: [string], fretRange: [0, maxFret] as [number, number], noteFilter: null };
    setSelectedStrings(scope.strings);
    setFretRange(scope.fretRange);
    setSelectedNotes(null);
    setResult(null);
    resetScore();
    setSessionKind('challenge');
    setSessionTarget(count);
    session.startSession('free');
    setPracticeMode('basic');
    setView('practice');
    start('position-to-note', quiz.rootNote, scope, true);
  };

  // フレット帯ドリル: 指定フレット範囲を位置→音名・弱点優先で集中練習（MistakeClinic「◯F帯が弱い」から）。
  const handleStartDrillFret = (range: [number, number], count = 10) => {
    const hi = Math.min(range[1], maxFret);
    const scope = { strings: [0, 1, 2, 3, 4, 5], fretRange: [range[0], hi] as [number, number], noteFilter: null };
    setSelectedStrings(scope.strings);
    setFretRange(scope.fretRange);
    setSelectedNotes(null);
    setResult(null);
    resetScore();
    setSessionKind('challenge');
    setSessionTarget(count);
    session.startSession('free');
    setPracticeMode('basic');
    setView('practice');
    start('position-to-note', quiz.rootNote, scope, true);
  };

  // 今日の練習: 選んだ問題数(既定15)・位置→音名・弱点優先。Homeから起動。
  const handleStartDaily = () => {
    setPracticeMode('basic');
    setResult(null);
    resetScore();
    setSessionKind('daily');
    setSessionTarget(dailyLength);
    session.startSession('daily');
    setView('practice');
    start('position-to-note', quiz.rootNote, undefined, true);
  };

  const handleEnd = () => {
    const prev = getLastSession(quiz.mode); // 保存前 = 前回
    const summary = session.finalize();     // 今回を保存（連続日数もここで更新）
    stop();
    setSessionTarget(null);
    if (summary) {
      setResult({ summary, prev, kind: sessionKind, target: sessionTarget });
    }
  };

  // モード・範囲・ルートの変更時にセッションを仕切り直す（チャレンジ扱い）
  const restartSession = () => {
    if (started) { setSessionKind('challenge'); setSessionTarget(challengeLength); session.startSession('free'); }
  };

  // 規定数に達したら自動終了して結果へ
  useEffect(() => {
    if (view === 'practice' && sessionTarget != null && started && !result && session.count >= sessionTarget) {
      handleEnd();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.count, sessionTarget, started, result, view]);

  // 画面遷移時はスクロール位置を先頭へ（途中位置で開いて上部が欠けるのを防ぐ）
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, practiceMode, theoryTab, result, started, onboarded]);

  // 練習範囲セレクタ（開始後はアコーディオンに畳んで画面を静かにする）
  const practiceRangeSelector = (
    <PracticeRangeSelector
      selectedStrings={selectedStrings}
      fretRange={fretRange}
      maxFret={maxFret}
      accidental={accidental}
      selectedNotes={selectedNotes}
      embedded
      onStringsChange={(s) => { saveBasicRange(maxFret, { strings: s }); setSelectedStrings(s); if (started) { start(quiz.mode, quiz.rootNote); session.startSession('free'); } resetScore(); }}
      onFretRangeChange={(r) => { saveBasicRange(maxFret, { fretRange: r }); setFretRange(r); if (started) { start(quiz.mode, quiz.rootNote); session.startSession('free'); } resetScore(); }}
      onNotesChange={(n) => { saveBasicRange(maxFret, { notes: n }); setSelectedNotes(n); if (started) { start(quiz.mode, quiz.rootNote); session.startSession('free'); } resetScore(); }}
    />
  );

  const practiceMenu = (
    <details key={practiceMode} open={!routine && !activeDrill && !(practiceMode === 'basic' && started)} className="group rounded-lg border border-hair">
      <summary className="min-h-12 cursor-pointer list-none px-4 py-3 text-sm text-dim hover:text-ink flex items-center justify-between gap-3">
        <span><span className="hidden sm:inline">練習メニュー · </span><span className="text-ink">{PRACTICE_MODE_GROUPS.flatMap((group) => group.modes).find((mode) => mode.v === practiceMode)?.l}</span></span>
        <span className="text-xs group-open:rotate-180" aria-hidden="true">▾</span>
      </summary>
      <div className="flex flex-wrap gap-x-6 gap-y-4 border-t border-hair p-4">
        {PRACTICE_MODE_GROUPS.map((g) => (
          <div key={g.label} className="flex flex-col gap-2">
            <span className="text-xs text-dim">{g.label}</span>
            <div className="flex flex-wrap gap-2">
              {g.modes.map((m) => (
                <button
                  key={m.v}
                  onClick={() => selectPractice(m.v)}
                  aria-pressed={practiceMode === m.v}
                  className={`min-h-12 px-4 py-3 rounded-lg text-sm border ${
                    practiceMode === m.v
                      ? 'bg-accent-soft text-accent border-accent font-medium'
                      : 'bg-panel text-ink border-hair hover:border-dim'
                  }`}
                >
                  {m.l}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </details>
  );

  const modeMenu = (
    <details open={!started} className="group rounded-lg border border-hair">
      <summary className="min-h-12 cursor-pointer list-none px-4 py-3 text-sm text-dim hover:text-ink flex items-center justify-between gap-3">
        <span>出題モード · <span className="text-ink">{quiz.mode === 'position-to-note' ? '位置→音名' : quiz.mode === 'note-to-position' ? '音名→位置' : '度数'}</span></span>
        <span className="text-xs group-open:rotate-180" aria-hidden="true">▾</span>
      </summary>
      <div className="border-t border-hair p-4 space-y-4">
        <ModeSelector
          current={quiz.mode}
          onChange={(mode) => { writePracticeSetting('basic-mode', mode); setMode(mode); resetScore(); restartSession(); }}
        />

        {quiz.mode === 'interval' && (
          <RootSelector
            current={quiz.rootNote}
            accidental={accidental}
            onChange={(root) => { writePracticeSetting('basic-root', root); setRootNote(root as NoteName); resetScore(); restartSession(); }}
          />
        )}
      </div>
    </details>
  );

  return (
    <LeftHanded.Provider value={!!left}>
    <div data-left={left ? '' : undefined} className="min-h-dvh flex flex-col bg-bg lg:pl-48">
      <PwaReloadPrompt deferReload={view === 'practice' || view === 'course'} />
      <SideNav view={view} onChange={changeView} />

      {/* 主ナビは画面下部（モバイルの親指リーチ）。BottomNav は末尾に固定配置 */}
      <CourseOrigin.Provider value={originPlan?.day ? originPlan.plan.id + '-' + originPlan.day : undefined}>
      <main data-performance={activeDrill} className="flex-1 flex flex-col gap-3 px-3 pt-3 pb-24 sm:gap-6 sm:px-8 sm:pt-6 lg:pb-8 w-full min-w-0">
        {routine && view === 'practice' && <RoutineBar plan={routine} onExit={() => setRoutine(undefined)} />}
        {originPlan?.day && (view === 'practice' || view === 'theory' || view === 'stats') && <a
          href={planLink(originPlan.plan.id, originPlan.day)}
          className="inline-flex min-h-11 items-center gap-2 self-start text-sm text-ink hover:underline">
          <span aria-hidden="true">‹</span>{`${originPlan.plan.title}の第${originPlan.day}日に戻る`}
        </a>}
        {((view === 'practice' && !routine && !activeStage && !result && !activeDrill) || (view === 'theory' && theoryTab !== 'learn' && !activeStudy)) && (
          <div className={view === 'practice' && practiceMode === 'basic' && started ? 'sr-only' : 'space-y-2'}>
            <h2 className="text-xl font-semibold text-ink">{VIEW_HEADINGS[view].title}</h2>
            {!(view === 'practice' && practiceMode === 'basic' && started) && (
              <p className="text-sm text-dim text-pretty">{VIEW_HEADINGS[view].description}</p>
            )}
          </div>
        )}
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center py-24 text-dim text-sm" role="status" aria-live="polite">
              読み込み中…
            </div>
          }
        >

        {/* ===== ホームビュー ===== */}
        {view === 'home' && !onboarded && (
          <OnboardingScreen onDone={() => setOnboarded(true)} />
        )}

        {view === 'home' && onboarded && (
          <HomePage
            accidental={accidental}
            maxFret={maxFret}
            dailyLength={dailyLength}
            goal={goal}
            onStartGoal={handleStartGoal}
            onDailyLengthChange={setDailyLength}
            onStartDaily={handleStartDaily}
            onStartPractice={() => selectPractice('basic')}
            onWeakNote={handleStartDrill}
            onShowScale={() => { setTheoryTab('scale'); setView('theory'); }}
            onStartDrill={selectPractice}
            onStartPhase={handleStartPhase}
            onOpenStats={() => setView('stats')}
            onShowHelp={() => { setSettingsShowHelp(true); setView('settings'); }}
            onLearn={goToLearn}
            onStartCourse={(day) => openCourse('home_card', day)}
          />
        )}

        {view === 'course' && (
          <PracticeCourse initialDay={courseDay} entry={courseSource} onDayChange={setCourseDay}
            onLearn={goToLearn} onExit={() => changeView('home')} />
        )}

        {/* ===== 理論ビュー: サブナビ ===== */}
        {view === 'theory' && (
          // スマホ幅は8項目を折り返さず横スクロールの1行にする（3行に折れて画面上部を取るため）。
          // 帯を画面端まで広げ、端で切れた項目が見えることで続きがあると分かるようにする
          <div className="relative -mx-3 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {THEORY_TABS.map((t) => (
              <button
                key={t.key}
                ref={theoryTab === t.key ? centerTheoryTab : undefined}
                onClick={() => setTheoryTab(t.key)}
                aria-pressed={theoryTab === t.key}
                className={`min-h-12 shrink-0 whitespace-nowrap px-4 py-3 rounded-lg text-sm font-medium border ${
                  theoryTab === t.key
                    ? 'bg-accent-soft text-accent border-accent'
                    : 'bg-panel text-dim border-hair'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* ===== 学ぶ（レッスン） ===== */}
        {view === 'theory' && theoryTab === 'learn' && (
          <LessonsPage
            onGoto={handleLessonGoto}
            openLessonId={learnOpenId}
            onConsumeOpen={() => setLearnOpenId(undefined)}
          />
        )}

        {/* 理論ビューの1行解説 */}
        {view === 'theory' && theoryTab !== 'learn' && !activeStudy && THEORY_INTRO[theoryTab] && (
          <p className="text-xs text-dim text-center text-pretty">{THEORY_INTRO[theoryTab]}</p>
        )}

        {/* ===== マップビュー ===== */}
        {view === 'theory' && theoryTab === 'map' && (
          <>
            <div className="flex justify-center">
              <Segmented
                value={mapDisplay}
                onChange={(v) => setMapDisplay(v as 'notes' | 'intervals')}
                options={[
                  { label: '音名', value: 'notes' },
                  { label: '度数', value: 'intervals' },
                ]}
              />
            </div>

            {mapDisplay === 'intervals' && (
              <RootSelector current={mapRoot} accidental={accidental} onChange={setMapRoot} />
            )}

            <div className="overflow-x-auto bg-glass rounded-lg p-2">
              <FretboardMap
                maxFret={maxFret}
                accidental={accidental}
                displayMode={mapDisplay}
                rootNote={mapRoot}
                highlightStrings={selectedStrings}
                highlightFretRange={fretRange}
                highlightNotes={selectedNotes}
              />
            </div>

            <PracticeRangeSelector
              selectedStrings={selectedStrings}
              fretRange={fretRange}
              maxFret={maxFret}
              accidental={accidental}
              selectedNotes={selectedNotes}
              onStringsChange={setSelectedStrings}
              onFretRangeChange={setFretRange}
              onNotesChange={setSelectedNotes}
            />

            <p className="text-xs text-dim text-center text-pretty">
              下の練習範囲で弦・フレット・音名を絞ると、練習でもその範囲だけを出題します。
            </p>
          </>
        )}

        {/* ===== 練習ビュー ===== */}
        {view === 'practice' && !result && !activeStage && (
          <div className={`practice-tools flex items-start gap-2 ${practiceMode === 'basic' && started ? 'order-last' : ''}`}>
            <div className="min-w-0 flex-1">{practiceMenu}</div>
            {activity && currentLanguageUrl() === '/fretboard/' && <FavoriteButton {...activity} />}
            <DisplayControls onToggle={toggleHand} />
          </div>
        )}
        {activeStudy && <div className="flex justify-end gap-2">
          <FavoriteButton title={activeStudy.name} query={'?chord=' + activeStudy.slug} />
          <DisplayControls onToggle={toggleHand} />
        </div>}

        {activeDrill === 'changes' && <ChordChangePractice initialPreset={initialPreset} onClose={closeDrill} />}
        {activeDrill === 'pentatonic' && <PentatonicPractice leftHanded={!!left} onPhrases={() => selectPractice('phrases')} onClose={closeDrill} />}
        {activeDrill === 'accompaniment' && <AccompanimentPractice initialPreset={initialPreset} onSelect={setInitialPreset} onClose={closeDrill} />}
        {activeDrill === 'mic' && <MicStudio preset={initialPreset} onSelect={setInitialPreset} onClose={closeDrill} />}
        {activeDrill === 'courses' && <GoalCourses preset={initialPreset} onSelect={setInitialPreset} onClose={closeDrill} />}
        {activeDrill === 'techniques' && <TechniquePractice originPlan={originPlan} initialPreset={initialPreset} onSelect={setInitialPreset} leftHanded={!!left} onClose={closeDrill} />}
        {activeDrill === 'phrases' && <PhrasePractice initialPreset={initialPreset} onSelect={setInitialPreset} leftHanded={!!left} onClose={closeDrill} />}
        {(activeDrill === 'rhythm' || activeDrill === 'backing') && <PerformancePractice key={activeDrill} mode={activeDrill} initialPreset={initialPreset} onClose={closeDrill} />}
        {activeDrill === 'listening' && <ListeningPractice onClose={closeDrill} />}
        {activeDrill === 'beginner' && <BeginnerCourse onClose={closeDrill} />}

        {view === 'practice' && practiceMode === 'chord-tone' && (
          <ChordToneQuiz accidental={accidental} maxFret={maxFret} onLearn={goToLearn} />
        )}

        {view === 'practice' && practiceMode === 'triad' && (
          <TriadBuilder accidental={accidental} maxFret={maxFret} onLearn={goToLearn} />
        )}

        {view === 'practice' && practiceMode === 'key-func' && (
          <KeyFunctionQuiz accidental={accidental} onLearn={goToLearn} />
        )}

        {view === 'practice' && practiceMode === 'ear' && (
          <EarTrainingQuiz accidental={accidental} onLearn={goToLearn} />
        )}

        {view === 'practice' && practiceMode === 'guide' && (
          <GuideToneTrainer accidental={accidental} maxFret={maxFret} onLearn={goToLearn} />
        )}

        {view === 'practice' && practiceMode === 'progression' && (
          <ChordProgressionQuiz accidental={accidental} maxFret={maxFret} onLearn={goToLearn} />
        )}

        {view === 'practice' && activeStage && (
          <StageTutorial
            key={activeStage.id}
            stage={activeStage}
            accidental={accidental}
            onClose={() => changeView('home')}
            onNext={handleStartPhase}
            onLearn={(id) => { setActiveStage(null); goToLearn(id); }}
          />
        )}
        {view === 'practice' && practiceMode === 'basic' && !activeStage && result && (
          <ResultScreen
            summary={result.summary}
            prev={result.prev}
            challenge={result.kind === 'challenge'}
            target={result.target}
            accidental={accidental}
            onDrill={handleStartDrill}
            onRestart={() => (result.kind === 'daily' ? handleStartDaily() : handleStart())}
            onClose={() => setResult(null)}
          />
        )}
        {view === 'practice' && practiceMode === 'basic' && !activeStage && !result && (
          <div className="w-full flex flex-col gap-3 sm:gap-4">
            {!started && modeMenu}

            {/* 筐体: 読み取り → 指板の窓 → 12音のフットスイッチ (docs/design-system/README.md「構成」) */}
            <section aria-label="問題と指板" className="rounded-2xl bg-surface border border-hair border-t-case-edge p-3 short:p-2 sm:p-6 flex flex-col gap-3 short:gap-2 sm:gap-4">

            {started ? (
              <PracticeReadout
                big={
                  quiz.mode === 'note-to-position'
                    ? quiz.currentNote
                    : quiz.feedback && quiz.currentPosition
                      ? quiz.mode === 'interval'
                        ? getIntervalAt(quiz.currentPosition.string, quiz.currentPosition.fret, quiz.rootNote)
                        : getNoteAt(quiz.currentPosition.string, quiz.currentPosition.fret, accidental)
                      : null
                }
                feedback={quiz.feedback}
                prompt={getPrompt()}
                lastMs={session.count > 0 ? msLog[msLog.length - 1] ?? null : null}
                avgMs={
                  session.count > 0 && msLog.length > 0
                    ? msLog.slice(-session.count).reduce((sum, ms) => sum + ms, 0) / Math.min(session.count, msLog.length)
                    : null
                }
                correct={score.correct}
                total={score.total}
                progressLabel={sessionTarget != null ? (sessionKind === 'daily' ? '今日の練習' : 'チャレンジ') : '連続'}
                progress={sessionTarget != null ? `${session.count}/${sessionTarget}` : String(score.streak)}
              >
                {quiz.feedback && (
                  <p className={`text-sm font-semibold ${quiz.feedback === 'correct' ? 'text-correct' : 'text-wrong'}`}>
                    {/* 記号で色に依存せず正誤を伝える */}
                    <span aria-hidden="true">{quiz.feedback === 'correct' ? '✓ ' : '✕ '}</span>
                    {getFeedbackMsg()}
                  </p>
                )}
                {quiz.mode === 'interval' && quiz.feedback && (
                  <p className="text-xs text-dim font-mono text-pretty">{getIntervalWhy()}</p>
                )}
                {repeatTap && !quiz.feedback && (
                  <p className="text-sm text-dim text-pretty">{`そこはこの回で答えた場所です。別の「${quiz.currentNote}」を探してください。`}</p>
                )}
                {!quiz.feedback && (quiz.mode === 'position-to-note' || quiz.mode === 'interval') && (
                  <div>
                    <button onClick={toggleHint} className="min-h-12 text-sm text-dim hover:text-ink underline">
                      {showHint ? 'ヒントを隠す' : 'ヒントを見る'}
                    </button>
                    {showHint && <p className="text-xs text-dim">{getHintText()}</p>}
                  </div>
                )}
              </PracticeReadout>
            ) : (
              <div className="flex flex-col items-center gap-4 rounded-lg bg-glass p-4 sm:p-6">
                <div className="flex flex-wrap justify-center items-center gap-3">
                  <span className="text-sm text-dim">問題数</span>
                  <Segmented
                    size="large"
                    value={challengeLength ?? 0}
                    onChange={(v) => setChallengeLength(v === 0 ? null : (v as number))}
                    options={[
                      { label: '10', value: 10 },
                      { label: '20', value: 20 },
                      { label: '50', value: 50 },
                      { label: '∞', value: 0 },
                    ]}
                  />
                </div>
                <button
                  onClick={handleStart}
                  className="min-h-12 px-8 py-3 bg-accent text-bg font-semibold rounded-lg hover:opacity-90 active:opacity-80"
                >
                  チャレンジ開始
                </button>
                {quiz.mode === 'interval' && (
                  <button onClick={() => goToLearn()} className="min-h-12 px-4 text-sm text-dim hover:text-ink underline">
                    度数がわからない？ まず学ぶ →
                  </button>
                )}
              </div>
            )}

            <div className="relative rounded-lg bg-glass pl-8 sm:pl-0">
              <div ref={fretboardScrollRef} className="overflow-x-auto p-2">
                <Fretboard
                  pinnedStringLabels
                  maxFret={maxFret}
                  accidental={accidental}
                  highlightPosition={quiz.currentPosition}
                  feedback={quiz.feedback}
                  correctPositions={correctPositions}
                  showLabelAt={showLabelAt}
                  // 同じ音が続く問題（1音ドリル）では、この回で答えた場所に薄く音名を出して「別の場所を」と促す
                  ghostLabels={started && quiz.currentNote && !quiz.feedback
                    ? foundPositions.map((position) => ({ position, label: quiz.currentNote as string }))
                    : undefined}
                  onPositionClick={started && quiz.mode === 'note-to-position' ? handlePositionClick : undefined}
                  scrollContainerRef={fretboardScrollRef}
                />
              </div>
              <PinnedStringLabels scrollContainerRef={fretboardScrollRef} />
            </div>

            {started && quiz.mode === 'position-to-note' && (
              <NoteSelector accidental={accidental} feedback={quiz.feedback} correctAnswer={quiz.correctAnswer} onSelect={answerNote} />
            )}
            {started && quiz.mode === 'interval' && (
              <IntervalSelector feedback={quiz.feedback} correctAnswer={quiz.correctAnswer} onSelect={answerInterval} />
            )}

            {started && quiz.feedback && isManualTempo() && (
              <button
                onClick={() => nextQuestion()}
                className="min-h-12 mx-auto px-8 py-3 bg-accent text-bg font-semibold rounded-lg hover:opacity-90 active:opacity-80"
              >
                次へ →
              </button>
            )}
            </section>

            {started && (
              <button
                onClick={handleEnd}
                className="min-h-12 mx-auto px-6 py-3 text-sm bg-panel text-ink border border-hair rounded-lg hover:border-dim"
              >
                終了して結果を見る
              </button>
            )}

            {started && modeMenu}
            <details className="group border border-hair rounded-lg">
              <summary className="min-h-12 cursor-pointer list-none px-4 py-3 text-sm text-dim hover:text-ink flex items-center justify-between gap-3">
                <span className="group-open:hidden min-w-0">
                  {started ? (
                    '練習範囲を変更'
                  ) : (
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0">練習範囲</span>
                      <span className="text-ink font-mono text-xs truncate">
                        {practiceRangeSummary(selectedStrings, fretRange, selectedNotes)}
                      </span>
                    </span>
                  )}
                </span>
                <span className="hidden group-open:inline">練習範囲を閉じる</span>
                <span className="text-xs transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
              </summary>
              <div className="border-t border-hair">{practiceRangeSelector}</div>
            </details>
          </div>
        )}

        {/* ===== 成績ビュー ===== */}
        {view === 'stats' && <StatsPage maxFret={maxFret} accidental={accidental} onDrill={handleStartDrill} onDrillString={handleStartDrillString} onDrillFret={handleStartDrillFret} />}

        {/* ===== スケールビュー ===== */}
        {view === 'theory' && theoryTab === 'scale' && (
          <>
            {/* サブタブ */}
            <div className="flex justify-center">
              <Segmented
                value={scaleSubView}
                onChange={(v) => { if (v === 'quiz') scaleResetScore(); setScaleSubView(v as 'display' | 'quiz'); }}
                options={[
                  { label: '表示', value: 'display' },
                  { label: 'クイズ', value: 'quiz' },
                ]}
              />
            </div>

            {/* スケール選択 */}
            <div className="flex gap-1 justify-center flex-wrap">
              {SCALE_LIST.map((s) => {
                const sc = SCALE_COLORS[s];
                const selected = scaleName === s;
                return (
                  <button
                    key={s}
                    onClick={() => { setScaleName(s); setSelectedBox(null); }}
                    style={selected ? { background: sc.bg, color: 'var(--ink)', borderColor: sc.border } : {}}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border-2 transition-opacity ${
                      selected ? '' : 'bg-panel text-dim border-hair'
                    }`}
                  >
                    {SCALES[s].label}
                  </button>
                );
              })}
            </div>

            {/* ルート音 */}
            <RootSelector current={scaleRoot} accidental={accidental} onChange={setScaleRoot} />

            {scaleSubView === 'display' && (
              <>
                {/* ポジション選択 */}
                <div className="flex gap-1 justify-center items-center">
                  <span className="text-sm text-dim">ポジション:</span>
                  <button
                    onClick={() => setSelectedBox(null)}
                    className={`min-h-12 px-3 rounded-lg border text-sm font-medium ${
                      selectedBox === null ? 'bg-accent-soft text-accent border-accent' : 'bg-panel text-dim border-hair'
                    }`}
                  >
                    全体
                  </button>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedBox(i)}
                      className={`min-h-12 px-3 rounded-lg border text-sm font-medium ${
                        selectedBox === i ? 'bg-accent-soft text-accent border-accent' : 'bg-panel text-dim border-hair'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-dim text-center">
                  {scaleName === 'major-pentatonic'
                    ? '1〜5は各弦2音ずつの箱。番号は同じ5音のマイナーペンタと同じで、Cメジャーの1はAマイナーの1と同じ箱です。'
                    : isPentatonicBoxScale(scaleName)
                      ? '1〜5は各弦2音ずつの箱。6弦のルートが左端の箱を1とします。'
                      : '7音スケールの1〜5は、6弦のルートの1フレット手前から4フレットずつ区切った目安です。'}
                </p>

                {/* 表示モード */}
                <div className="flex justify-center">
                  <Segmented
                    size="small"
                    value={scaleDisplayMode}
                    onChange={v => setScaleDisplayMode(v as 'degree' | 'note' | 'both')}
                    options={[
                      { label: '度数', value: 'degree' },
                      { label: '音名', value: 'note' },
                      { label: '両方', value: 'both' },
                    ]}
                  />
                </div>

                {/* スケールマップ */}
                <div className="overflow-x-auto bg-glass rounded-lg p-2">
                  <ScaleMap
                    maxFret={maxFret}
                    rootNote={scaleRoot}
                    scaleName={scaleName}
                    selectedBox={selectedBox}
                    displayMode={scaleDisplayMode}
                    accidental={accidental}
                  />
                </div>
              </>
            )}

            {scaleSubView === 'quiz' && (
              <ScaleQuiz
                quiz={scaleQuiz.quiz}
                started={scaleQuiz.started}
                score={scaleScore}
                scaleName={scaleName}
                rootNote={scaleRoot}
                accidental={accidental}
                maxFret={maxFret}
                degreeLabels={scaleQuiz.degreeLabels}
                onStart={scaleQuiz.start}
                onSetMode={(mode) => { scaleQuiz.setMode(mode); scaleResetScore(); }}
                onAnswerInOrOut={scaleQuiz.answerInOrOut}
                onAnswerDegree={scaleQuiz.answerDegree}
              />
            )}
          </>
        )}

        {/* ===== CAGEDビュー ===== */}
        {view === 'theory' && theoryTab === 'caged' && (
          <>
            {/* サブタブ: 表示 / クイズ */}
            <div className="flex justify-center">
              <Segmented
                value={cagedSubView}
                onChange={(v) => { if (v === 'quiz') cagedResetScore(); setCagedSubView(v as 'display' | 'quiz'); }}
                options={[
                  { label: '表示', value: 'display' },
                  { label: 'クイズ', value: 'quiz' },
                ]}
              />
            </div>

            {/* ルート音選択 */}
            <RootSelector current={cagedRoot} accidental={accidental} onChange={setCagedRoot} />

            {cagedSubView === 'display' && (
              <>
                {/* フォーム選択 */}
                <CagedFormSelector selectedForms={selectedForms} onChange={setSelectedForms} />

                {/* 表示トグル */}
                <div className="flex gap-4 justify-center items-center flex-wrap">
                  <label className="flex items-center gap-2 text-sm text-dim">
                    <Switch size="small" checked={showChordTones} onChange={setShowChordTones} />
                    コードトーン
                  </label>
                  <label className="flex items-center gap-2 text-sm text-dim">
                    <Switch size="small" checked={showPentatonic} onChange={setShowPentatonic} />
                    ペンタトニック
                  </label>
                  <Segmented
                    size="small"
                    value={cagedDisplayMode}
                    onChange={v => setCagedDisplayMode(v as 'degree' | 'note' | 'both')}
                    options={[
                      { label: '度数', value: 'degree' },
                      { label: '音名', value: 'note' },
                      { label: '両方', value: 'both' },
                    ]}
                  />
                </div>

                {/* CAGED指板マップ */}
                <div className="overflow-x-auto bg-glass rounded-lg p-2">
                  <CagedMap
                    maxFret={maxFret}
                    rootNote={cagedRoot}
                    selectedForms={selectedForms}
                    showPentatonic={showPentatonic}
                    showChordTones={showChordTones}
                    displayMode={cagedDisplayMode}
                    accidental={accidental}
                  />
                </div>

                {/* 凡例 */}
                <CagedLegend showPentatonic={showPentatonic} />
              </>
            )}

            {cagedSubView === 'quiz' && (
              <CagedQuiz
                quiz={cagedQuiz.quiz}
                started={cagedQuiz.started}
                score={cagedScore}
                rootNote={cagedRoot}
                accidental={accidental}
                maxFret={maxFret}
                onStart={cagedQuiz.start}
                onSetMode={(mode) => { cagedQuiz.setMode(mode); cagedResetScore(); }}
                onAnswerForm={cagedQuiz.answerForm}
                onAnswerChordTone={cagedQuiz.answerChordTone}
                onAnswerPosition={cagedQuiz.answerPosition}
              />
            )}
          </>
        )}

        {/* ===== ボイシングビュー ===== */}
        {view === 'theory' && theoryTab === 'voicing' && (
          <VoicingPage accidental={accidental} />
        )}

        {/* ===== オープンコードビュー ===== */}
        {view === 'theory' && theoryTab === 'open' && (activeStudy
          ? <ChordStudy chord={activeStudy} onSelect={(slug) => setStudy(findChordStudy(slug))} onClose={() => setStudy(undefined)} />
          : <OpenChordPage onExplore={currentLanguageUrl() === '/fretboard/' ? () => setStudy(findChordStudy('c')) : undefined} />)}

        {/* ===== ダイアトニックビュー ===== */}
        {view === 'theory' && theoryTab === 'diatonic' && <DiatonicPage accidental={accidental} />}

        {/* ===== アルペジオビュー ===== */}
        {view === 'theory' && theoryTab === 'arpeggio' && <ArpeggioPage accidental={accidental} />}

        {/* ===== 設定ビュー（設定＋使い方） ===== */}
        {view === 'settings' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3 text-sm text-dim">
              <HandSwitch onToggle={toggleHand} />
              指板とコード図の向きを左右反転します。
            </div>
            <SettingsPanel
              accidental={accidental}
              maxFret={maxFret}
              goalLabel={goal?.label ?? null}
              onChangeGoal={() => { resetOnboarding(); setOnboarded(false); setView('home'); }}
              onAccidentalChange={setAccidental}
              onMaxFretChange={(f) => { saveBasicRange(f, { fretRange: [0, f] }); setMaxFret(f); setFretRange([0, f]); }}
              onReset={() => { resetScore(); cagedResetScore(); }}
              onClearHistory={() => {
                if (window.confirm('練習履歴（成績・弱点・スキルマップ）をすべて削除します。よろしいですか？')) {
                  clearPracticeData();
                  clearSkills();
                  resetScore();
                  cagedResetScore();
                }
              }}
            />
            <div className="flex justify-center gap-4">
              <button
                onClick={() => { setSettingsShowHelp((v) => !v); setSettingsShowAbout(false); }}
                className="text-sm text-accent hover:opacity-80 underline"
              >
                {settingsShowHelp ? '使い方ガイドを閉じる' : '使い方ガイドを開く'}
              </button>
              <button
                onClick={() => { setSettingsShowAbout((v) => !v); setSettingsShowHelp(false); }}
                className="text-sm text-accent hover:opacity-80 underline"
              >
                {settingsShowAbout ? 'アプリについて閉じる' : 'アプリについて'}
              </button>
            </div>
            {settingsShowHelp && <HelpPage />}
            {settingsShowAbout && <AboutPage />}
          </div>
        )}
        </Suspense>
      </main>
      </CourseOrigin.Provider>

      <BottomNav view={view} onChange={changeView} />
    </div>
    </LeftHanded.Provider>
  );
}

const NAV_ITEMS: { key: Exclude<AppView, 'course'>; label: string }[] = [
  { key: 'home', label: 'ホーム' },
  { key: 'practice', label: '練習' },
  { key: 'theory', label: '理論' },
  { key: 'stats', label: '成績' },
  { key: 'settings', label: '設定' },
];

const VIEW_HEADINGS: Record<Exclude<AppView, 'home' | 'course'>, { label: string; title: string; description: string }> = {
  practice: { label: 'PRACTICE', title: '指板で確かめる', description: '音名や度数のクイズ、耳トレ、ギターで弾く練習を選べます。' },
  theory: { label: 'LEARN & REFERENCE', title: '音楽の仕組みをつかむ', description: 'レッスンで学び、指板で響きと形を確かめる。' },
  stats: { label: 'PROGRESS', title: '練習の成果を見る', description: '正確さと反応時間から、次に練習する場所を見つける。' },
  settings: { label: 'SETTINGS', title: '練習環境を整える', description: '音名の表記、指板の範囲、目標を自分に合わせる。' },
};

function SideNav({ view, onChange }: { view: AppView; onChange: (v: AppView) => void }) {
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-48 flex-col border-r border-hair bg-surface px-4 py-8">
      <div className="text-sm font-semibold text-ink space-y-2 px-3 pb-8">
        <span className="block text-ink">Guitar Fretboard Trainer</span>
        <span className="block text-xs font-normal text-dim">毎日の指板トレーニング</span>
      </div>
      <nav aria-label="メインナビゲーション" className="space-y-2">
        {NAV_ITEMS.map((item) => (
          <button key={item.key} onClick={() => onChange(item.key)} aria-current={view === item.key ? 'page' : undefined}
            className={`w-full min-h-12 flex items-center gap-3 rounded-lg px-3 text-sm font-medium ${view === item.key ? 'bg-accent-soft text-accent' : 'text-dim hover:bg-panel hover:text-ink'}`}>
            <StudioIcon name={item.key} />
            {item.label}
          </button>
        ))}
      </nav>
    </aside>
  );
}

/** 画面下部の主ナビ（モバイルの親指リーチ）。固定配置＋セーフエリア対応。 */
function BottomNav({ view, onChange }: { view: AppView; onChange: (v: AppView) => void }) {
  return (
    <nav
      aria-label="メインナビゲーション"
      className="fixed bottom-0 inset-x-0 z-nav bg-surface border-t border-hair lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="max-w-2xl mx-auto grid grid-cols-5">
        {NAV_ITEMS.map((it) => {
          const active = view === it.key;
          return (
            <button
              key={it.key}
              onClick={() => onChange(it.key)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-16 flex flex-col items-center justify-center gap-1 py-2 text-xs font-medium ${
                active ? 'text-accent' : 'text-dim hover:text-ink'
              }`}
            >
              <StudioIcon name={it.key} />
              {it.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default App;
