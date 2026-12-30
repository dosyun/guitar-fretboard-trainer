import { recordPracticeDay } from './practiceStore';

export interface BeginnerDay {
  day: number;
  title: string;
  steps: [string, string];
  goal: string;
  resource: { label: string; query: string };
}

// All tasks are generic technique exercises, with no song excerpts.
export const BEGINNER_DAYS: BeginnerDay[] = [
  { day: 1, title: '開放弦を1本ずつ鳴らす',
    steps: ['4分：ギターを構え、左手で押さえずに6弦から1弦まで1本ずつ鳴らします。太い弦が6弦です。', '4分：教材で開放弦の音名 E、A、D、G、B、E を確認し、音名を声に出しながら3周弾きます。'],
    goal: '6弦から1弦まで、隣の弦に触れずに1本ずつ3周鳴らせる。', resource: { label: '音名のレッスンを開く', query: '?lesson=notes' } },
  { day: 2, title: '押さえた単音を鳴らす',
    steps: ['4分：1弦の1フレットを人差し指で押さえ、1回ずつ鳴らします。金属のフレットのすぐ手前に指を置きます。', '4分：指を離して開放弦を鳴らし、再び1フレットを押さえます。ゆっくり10回繰り返します。'],
    goal: '開放弦と1フレットを交互に10回弾き、どちらも音が伸びる。', resource: { label: '音名のレッスンを開く', query: '?lesson=notes' } },
  { day: 3, title: '4本の指で単音を弾く',
    steps: ['4分：1弦の1、2、3、4フレットを、人差し指、中指、薬指、小指で順に押さえ、1音ずつ鳴らします。', '4分：同じ動きを2弦でも行います。1音ごとに力を抜き、各弦で3回繰り返します。'],
    goal: '1弦と2弦で、4本の指を使って各3回ずつ順に音を鳴らせる。', resource: { label: '音名のレッスンを開く', query: '?lesson=notes' } },
  { day: 4, title: '低い弦の音名を探す',
    steps: ['4分：6弦の開放 E、1フレット F、3フレット G を確認し、声に出して各3回弾きます。', '4分：5弦の開放 A、2フレット B、3フレット C を確認します。6弦と合わせて6か所を指で示します。'],
    goal: 'E、F、G、A、B、C の6か所を、教材を見ながら指で示せる。', resource: { label: '音名の練習を開く', query: '?practice=basic' } },
  { day: 5, title: '単音と音名を復習する',
    steps: ['4分：開放弦を6弦から1弦へ鳴らし、音名を言います。迷った弦は教材で確認します。', '4分：1弦の1〜4フレットを順に弾いた後、昨日の6か所を声に出して弾きます。'],
    goal: '開放弦の音名を確認でき、単音が濁る場所を1か所見つけて直せる。', resource: { label: '音名のレッスンを開く', query: '?lesson=notes' } },
  { day: 6, title: 'Emを押さえる',
    steps: ['4分：Emの図を開き、中指を5弦2フレット、薬指を4弦2フレットに置きます。6弦から1本ずつ鳴らします。', '4分：全部の指を離してからEmを押さえ直す動きを5回行います。最後に6弦から軽くまとめて弾きます。'],
    goal: 'Emを5回押さえ直し、最後に6本の弦を1本ずつ確認できる。', resource: { label: 'Emの押さえ方を開く', query: '?chord=em' } },
  { day: 7, title: 'EとEmの違いを聴く',
    steps: ['4分：Emの形に、人差し指で3弦1フレットを加えてEにします。図で確認し、6本の弦を1本ずつ鳴らします。', '4分：人差し指だけを加えたり離したりして、EとEmを5往復します。響きの違いを聴きます。'],
    goal: '中指と薬指を残したまま、EとEmを5往復できる。', resource: { label: 'Eの押さえ方を開く', query: '?chord=e' } },
  { day: 8, title: 'Amを押さえる',
    steps: ['4分：Amの図を見て、2弦1フレット、4弦2フレット、3弦2フレットを押さえます。5弦から1本ずつ鳴らします。', '4分：6弦を弾かずに5弦から軽く弾きます。指を離して押さえ直す動きを5回行います。'],
    goal: 'Amを5回押さえ直し、5弦から弾き始められる。', resource: { label: 'Amの押さえ方を開く', query: '?chord=am' } },
  { day: 9, title: 'Cを押さえる',
    steps: ['4分：Cの図を見て、2弦1フレット、4弦2フレット、5弦3フレットを押さえます。5弦から1本ずつ確認します。', '4分：鳴らない弦があれば、隣の弦に指が触れていないか確認します。指を離してCを5回作ります。'],
    goal: 'Cを5回作り、鳴らない弦の原因を図と指の位置で確認できる。', resource: { label: 'Cの押さえ方を開く', query: '?chord=c' } },
  { day: 10, title: 'CとAmを押さえ替える',
    steps: ['4分：CとAmの図を比べます。人差し指を2弦1フレット、中指を4弦2フレットに残し、薬指だけを動かします。', '4分：拍に合わせず、CとAmを10往復します。替えた後は5弦から1本ずつ確認します。'],
    goal: '共通する2本の指を残して、CとAmを10往復できる。', resource: { label: 'コードチェンジ練習を開く', query: '?drill=changes' } },
  { day: 11, title: 'Gを押さえる',
    steps: ['4分：Gの図を見て、6弦3フレット、5弦2フレット、1弦3フレットを押さえます。各弦を1本ずつ鳴らします。', '4分：指を離してGを5回作ります。力を入れ続けず、1回ごとに手を休めます。'],
    goal: 'Gを5回作り、開放の4弦、3弦、2弦も鳴ることを確認できる。', resource: { label: 'Gの押さえ方を開く', query: '?chord=g' } },
  { day: 12, title: 'Dを押さえる',
    steps: ['4分：Dの図を見て、3弦2フレット、2弦3フレット、1弦2フレットを押さえます。4弦から1本ずつ確認します。', '4分：4弦からだけ弾く動きを5回行います。その後、GとDを拍に合わせず5往復します。'],
    goal: 'Dを4弦から弾き、GとDをゆっくり5往復できる。', resource: { label: 'Dの押さえ方を開く', query: '?chord=d' } },
  { day: 13, title: '4拍を数えて弾く',
    steps: ['4分：リズム練習を開き、60 BPMを目安に1、2、3、4と数えます。開放6弦を1拍に1回、下向きに弾きます。', '4分：Emを押さえ、同じ速さで1拍に1回弾きます。4拍を1組として4組続けます。'],
    goal: 'Emを1拍に1回、4拍ずつ4組、止まらず弾ける。', resource: { label: 'リズム練習を開く', query: '?drill=rhythm' } },
  { day: 14, title: '休む拍でも数え続ける',
    steps: ['4分：60 BPMを目安に4拍を数え、Emを1拍目だけ弾きます。2〜4拍目は弾かずに数え続けます。', '4分：次は1拍目と3拍目だけ弾きます。4拍を1組として、それぞれ4組行います。'],
    goal: '弾かない拍も声で数え、1拍目と3拍目だけで4組続けられる。', resource: { label: 'リズム練習を開く', query: '?drill=rhythm' } },
  { day: 15, title: '8分音符の動きを試す',
    steps: ['4分：ゆっくり4拍を数え、各拍の間に「と」を入れます。弦を弾かず、数字で手を下、「と」で上へ動かします。', '4分：Emを押さえ、同じ動きで軽く弦に触れて弾きます。4拍ずつ4組、下と上を交互に続けます。'],
    goal: '「1と2と3と4と」と数え、下と上の動きを4組続けられる。', resource: { label: 'リズム練習を開く', query: '?drill=rhythm' } },
  { day: 16, title: 'コードと拍を復習する',
    steps: ['4分：Em、Am、C、G、Dを1つずつ作り、最低音の弦から1本ずつ確認します。', '4分：押さえやすいコードを1つ選び、4拍全部を弾く練習と1拍目だけ弾く練習を各4組行います。'],
    goal: '5つのコードを確認し、選んだ1つで4拍の数え方を保てる。', resource: { label: 'リズム練習を開く', query: '?drill=rhythm' } },
  { day: 17, title: '4拍ごとにCとAmを替える',
    steps: ['4分：コードチェンジ練習でCとAmを選び、60 BPMを目安に始めます。各コードを1拍目だけ弾き、残り3拍で替えます。', '4分：CとAmを交互に8回切り替えます。間に合わなければテンポを下げ、同じ課題をもう一度行います。'],
    goal: '4拍を数え続けながら、CとAmを8回切り替えられる。', resource: { label: 'コードチェンジ練習を開く', query: '?drill=changes' } },
  { day: 18, title: 'GとDの移動を小さくする',
    steps: ['4分：コードチェンジ練習でGとDを選びます。拍に合わせず5往復し、指を必要以上に高く持ち上げないよう確認します。', '4分：ゆっくり4拍ごとに替え、1拍目だけ弾いて8回切り替えます。Dでは4弦から弾きます。'],
    goal: 'GとDを8回切り替え、Dのときに6弦と5弦を弾かずに始められる。', resource: { label: 'コードチェンジ練習を開く', query: '?drill=changes' } },
  { day: 19, title: '押さえ替えの弱点を直す',
    steps: ['4分：CとAm、GとDを各4回切り替え、止まりやすい組み合わせを1つ選びます。', '4分：選んだ組み合わせを拍に合わせず5往復した後、ゆっくり4拍ごとに8回切り替えます。'],
    goal: '苦手な組み合わせを1つ選び、止まる原因の指を確認して8回練習できる。', resource: { label: 'コードチェンジ練習を開く', query: '?drill=changes' } },
  { day: 20, title: '伴奏に合わせる準備をする',
    steps: ['4分：伴奏練習を開き、表示されるコードを確認します。まだ押さえられないコードがあれば、まず図で確認します。', '4分：伴奏をゆっくり再生し、弾けるコードの1拍目だけ合わせます。2周試し、難しい箇所は止めて練習します。'],
    goal: '伴奏の拍を数え、弾けるコードの1拍目に2周分合わせてみる。', resource: { label: '伴奏練習を開く', query: '?drill=backing' } },
  { day: 21, title: '音の距離を度数で呼ぶ',
    steps: ['4分：度数のレッスンを読みます。基準の音がルートで、そこからの距離を度数と呼ぶことを確認します。', '4分：Cを基準に、Cはルート、Eは長3度、Gは完全5度と声に出します。教材の指板で各音を確認します。'],
    goal: 'Cを基準に、C、E、Gをルート、長3度、完全5度と呼べる。', resource: { label: '度数のレッスンを開く', query: '?lesson=degree' } },
  { day: 22, title: '3つの音でコードを確かめる',
    steps: ['4分：トライアドのレッスンを開き、3つの音で作る和音を確認します。CはC、E、Gからできています。', '4分：Cの押さえ方で5弦3フレットのC、4弦2フレットのE、3弦開放のGを1音ずつ弾きます。3回繰り返します。'],
    goal: 'Cの形からC、E、Gを1音ずつ鳴らし、3つの構成音を言える。', resource: { label: 'トライアドのレッスンを開く', query: '?lesson=triad' } },
  { day: 23, title: '明るい響きと暗い響きを比べる',
    steps: ['4分：EとEmをゆっくり5往復し、3弦の音だけが半音変わることを確かめます。', '4分：トライアドのレッスンで長3度と短3度を確認します。EとEmを各3回弾き、響きの違いを言葉にします。'],
    goal: 'EとEmで変わる指を示し、3度の違いが響きを変えることを確認できる。', resource: { label: 'トライアドのレッスンを開く', query: '?lesson=triad' } },
  { day: 24, title: 'ペンタトニックの5音を知る',
    steps: ['4分：ペンタトニックのレッスンを読み、5種類の音を使うスケールだと確認します。', '4分：AマイナーペンタトニックのA、C、D、E、Gを教材の指板で探します。音名を言いながら1音ずつ確認します。'],
    goal: 'Aマイナーペンタトニックの5つの音名を、教材を見ながら言える。', resource: { label: 'ペンタトニックのレッスンを開く', query: '?lesson=pentatonic' } },
  { day: 25, title: 'ペンタトニックを2本の弦で弾く',
    steps: ['4分：ペンタトニック練習の指板でAマイナーの形を確認します。6弦5フレットのAと8フレットのCを交互に5回弾きます。', '4分：5弦5フレットのDと7フレットのEを交互に5回弾きます。最後に4か所を低い順に3回弾きます。'],
    goal: '6弦と5弦の4か所を、1音ずつ濁らせず3回たどれる。', resource: { label: 'ペンタトニック練習を開く', query: '?drill=pentatonic' } },
  { day: 26, title: '単音を拍に合わせる',
    steps: ['4分：昨日の4か所を復習します。6弦5、8フレット、5弦5、7フレットをゆっくり1音ずつ弾きます。', '4分：4拍を数え、1拍に1音ずつ4か所を低い順に弾きます。音を増やさず、同じ基本練習を4回行います。'],
    goal: '4か所の単音を1拍に1音ずつ、4回続けて弾ける。', resource: { label: 'ペンタトニック練習を開く', query: '?drill=pentatonic' } },
  { day: 27, title: 'コードの響きを耳で比べる',
    steps: ['4分：EとEmを交互に鳴らし、目を閉じてそれぞれの響きを聴きます。', '4分：聴き取り練習を開き、音を出せる環境で問題を5問試します。誤答した音はもう一度聴きます。'],
    goal: '聴き取り問題を5問試し、少なくとも1問は音を聴き直して確認する。', resource: { label: '聴き取り練習を開く', query: '?drill=listening' } },
  { day: 28, title: '単音を聴いてから弾く',
    steps: ['4分：1弦開放を鳴らし、その高さを声でまねしてから、もう一度弦を鳴らして比べます。無理のない声の高さで行います。', '4分：1弦1フレットと3フレットでも同じことを各3回行います。高くなったか低くなったかを言葉にします。'],
    goal: '3か所で聴く、声でまねる、弾いて確かめる手順を試せる。', resource: { label: '聴き取り練習を開く', query: '?drill=listening' } },
  { day: 29, title: '最も止まる練習をやり直す',
    steps: ['4分：全日一覧から、単音、コード、リズム、押さえ替えのうち苦手だった日を1つ開き、手順をやり直します。', '4分：同じ課題をもう一度行います。音が鳴るか、拍が止まらないかのどちらか1つに絞って確認します。'],
    goal: '復習する日を1つ選び、その日の達成基準をもう一度確認できる。', resource: { label: 'コードチェンジ練習を開く', query: '?drill=changes' } },
  { day: 30, title: '次の練習を自分で選ぶ',
    steps: ['4分：開放弦の音名を言い、好きなコードを2つ作って4拍ごとに4回切り替えます。単音も1拍に1音ずつ試します。', '4分：全日一覧で、まだ基準に届かない日を1つ選びます。その日を次回の練習にし、できた日は完了にします。'],
    goal: '音名、コード、拍を復習し、次回やる具体的な練習を1つ選べる。', resource: { label: '音名の練習を開く', query: '?practice=basic' } },
];

export const BEGINNER_STORAGE_KEY = 'gft-beginner-v1';
export interface BeginnerProgress {
  version: 1;
  completedDays: number[];
  selectedDay: number;
  recordedDays: number[];
}

export function emptyBeginnerProgress(): BeginnerProgress {
  return { version: 1, completedDays: [], selectedDay: 1, recordedDays: [] };
}

function isDay(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= BEGINNER_DAYS.length;
}

function isDayList(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(isDay) && new Set(value).size === value.length;
}

export function loadBeginnerProgress(): { progress: BeginnerProgress; available: boolean } {
  try {
    const raw = localStorage.getItem(BEGINNER_STORAGE_KEY);
    if (raw === null) return { progress: emptyBeginnerProgress(), available: true };
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) throw new Error('Invalid beginner progress');
    const value = data as Record<string, unknown>;
    const recordedDays = value.recordedDays;
    if (value.version !== 1 || !isDay(value.selectedDay) || !isDayList(value.completedDays)
      || !isDayList(recordedDays) || !value.completedDays.every((day) => recordedDays.includes(day))) {
      throw new Error('Invalid beginner progress');
    }
    return { progress: value as unknown as BeginnerProgress, available: true };
  } catch {
    return { progress: emptyBeginnerProgress(), available: false };
  }
}

export function saveBeginnerProgress(progress: BeginnerProgress): boolean {
  try {
    localStorage.setItem(BEGINNER_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function nextBeginnerDay(progress: BeginnerProgress): number {
  return BEGINNER_DAYS.find((day) => !progress.completedDays.includes(day.day))?.day ?? BEGINNER_DAYS.length;
}

export function setBeginnerDayComplete(progress: BeginnerProgress, day: number, complete: boolean): BeginnerProgress {
  if (!isDay(day)) throw new RangeError('Invalid beginner day');
  const firstCompletion = complete && !progress.recordedDays.includes(day);
  if (firstCompletion) recordPracticeDay();
  return {
    ...progress,
    completedDays: complete ? [...new Set([...progress.completedDays, day])].sort((a, b) => a - b)
      : progress.completedDays.filter((value) => value !== day),
    recordedDays: firstCompletion ? [...progress.recordedDays, day].sort((a, b) => a - b) : progress.recordedDays,
  };
}
