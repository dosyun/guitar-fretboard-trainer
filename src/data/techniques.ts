import type { PhraseNote } from './phrasePractice';

export interface TechniqueNote extends PhraseNote { finger: string; mark: string; target?: number }
export interface Technique {
  id: string; title: string; action: string; tip: string; correction: string; criterion: string;
  symbols: string; notes: readonly TechniqueNote[];
}
const n = (string: number, fret: number, finger: string, mark = '', target = 0): TechniqueNote => ({ string, fret, finger, mark, target });
const cycle = (...notes: TechniqueNote[]) => Array.from({ length: 16 }, (_, i) => notes[i % notes.length]);
// Isolated, original mechanical drills; no song material. One action per quarter-note beat.
export const TECHNIQUES: readonly Technique[] = [
  { id: 'hammer', title: 'ハンマリング', action: '3弦5Fを人差指で押さえて弾き、7Fへ薬指を落として発音。次の拍で5Fを弾き直します。',
    tip: '人差指を残し、薬指の先を7Fのフレット際へ小さく速く落とします。', correction: '7Fが弱いときは腕で強く叩かず、指先の位置をフレット際へ。最初の音との音量差を小さくします。',
    criterion: '60 BPMで4周、7Fをピッキングせず両音が明瞭に鳴り、隣の弦も鳴らない。', symbols: 'h = ハンマリング。5 → 7h は5Fを弾いた後、薬指だけで7Fを鳴らします。',
    notes: cycle(n(3,5,'1'), n(3,7,'3','h')) },
  { id: 'pull', title: 'プリング', action: '3弦5Fに人差指、7Fに薬指を置きます。7Fを弾き、薬指を軽く引き抜いて5Fを発音します。',
    tip: '人差指は5Fに残します。薬指を弦に沿って少し引っかけ、隣の弦に触れる前に止めます。', correction: '5Fが消えるときは真上に離すだけになっていないか確認。隣の弦が鳴るなら引く幅を小さくします。',
    criterion: '60 BPMで4周、5Fを弾き直さず音が続き、5Fと7Fの音量がそろう。', symbols: 'p = プリング。7 → 5p は薬指を離す動作で5Fを鳴らします。',
    notes: cycle(n(3,7,'3'), n(3,5,'1','p')) },
  { id: 'slide', title: 'スライド', action: '3弦5Fを薬指で弾き、押弦を保って7Fへ滑らせます。次の拍で5Fに戻して弾き直します。',
    tip: '指と親指を一緒に移動し、7Fのフレット際で止まります。移動先を先に見ます。', correction: '途中で音が消えるなら押弦を抜きすぎています。音程が上ずるなら横に弦を引かず、弦に沿って動かします。',
    criterion: '60 BPMで4周、7Fへの到着が拍に合い、途中の音が途切れず移動先も正確。', symbols: '/ = 上行スライド。5 → 7/ は同じ薬指を5Fから7Fへ滑らせます。',
    notes: cycle(n(3,5,'3'), n(3,7,'3','/')) },
  { id: 'bend', title: 'チョーキング', action: '3弦7Fを薬指で押さえ、人差指と中指を添えます。弾いてから1音上へ押し上げ、次の拍で戻します。',
    tip: '先に3弦9Fを弾いて目標音を覚えます。手首を小さく回し、3本の指で支えます。', correction: '音程が足りないときは目標の9Fと交互に比較。指だけで無理に押さず、痛みがあれば止めて力を抜きます。',
    criterion: '60 BPMで4周、上げた音が9Fの音程に合い、戻した7Fも安定する。', symbols: 'b = 1音チョーキング、r = 元の音へ戻す。7bの目標音は9Fです。',
    notes: cycle(n(3,7,'3'), n(3,7,'3','b',2), n(3,7,'3','r'), n(3,9,'3')) },
  { id: 'vibrato', title: 'ビブラート', action: '3弦7Fを薬指で弾きます。人差指と中指を添え、小さく音程を上げて元へ戻す動作を各拍に合わせます。',
    tip: '手首を小さく動かし、揺れの幅と速さを一定に。まず狭い幅で練習します。', correction: '音程が上がり続けるなら毎回元の7Fへ戻します。音が止まるなら押弦を抜かず、握る力を減らします。',
    criterion: '60 BPMで4周、揺れの速さと幅がそろい、元の音程に毎回戻る。', symbols: '~ = ビブラート。7~は7Fを保ちながら小さく音程を揺らします。',
    notes: cycle(n(3,7,'3','~')) },
  { id: 'alternate', title: 'オルタネイトピッキング', action: '3弦5Fを人差指で押さえ、ダウンとアップを1拍ずつ交互に弾きます。',
    tip: 'ピックを深く入れず、先端だけで弦を通過します。アップもダウンと同じ音量にします。', correction: 'アップが引っかかるならピックの先を浅くし、手首の往復を小さく。速度より均等な音を優先します。',
    criterion: '60 BPMで4周、ダウンとアップが交互に続き、音量と拍間隔がそろう。', symbols: '↓ = ダウン、↑ = アップ。1拍に1回、必ず交互に弾きます。',
    notes: cycle(n(3,5,'1','↓'), n(3,5,'1','↑')) },
  { id: 'chromatic', title: 'クロマチック運指', action: '3弦5・6・7・8Fを、人差指・中指・薬指・小指の順で1拍に1音ずつ弾きます。',
    tip: '1フレットに指1本を担当させ、指を弦から大きく離しません。ピッキングは交互にします。', correction: '小指の音が詰まるなら8Fのフレット際へ置き直します。手首を無理に曲げず、速さを落として指とピックを合わせます。',
    criterion: '60 BPMで4周、4本の指で全音が明瞭に鳴り、余分な弦音なく拍がそろう。', symbols: '↓ / ↑ = 交互ピッキング。指番号1・2・3・4は人差指・中指・薬指・小指です。',
    notes: cycle(n(3,5,'1','↓'), n(3,6,'2','↑'), n(3,7,'3','↓'), n(3,8,'4','↑')) },
  { id: 'crossing', title: '弦移動とミュート', action: '4弦5Fを人差指、3弦5Fを中指で交互に弾きます。移る瞬間に前の指の押弦を緩めて消音します。',
    tip: '弾き終えた指は弦に触れたまま力だけを抜きます。太い側の不要弦はピッキング側の手のひらで軽く消音します。', correction: '2本同時に鳴るなら移動前の指を押さえ続けていないか確認。次の弦まで触れて消さないよう、指先の角度を調整します。',
    criterion: '60 BPMで4周、毎拍1本だけが鳴り、弦移動でも音量と拍間隔がそろう。', symbols: '↓ / ↑ = 交互ピッキング。TABの横線はその弦を弾かない印で、前の音は移動時に消します。',
    notes: cycle(n(2,5,'1','↓'), n(3,5,'2','↑')) },
];

export function techniqueIndex(preset?: string): number { return TECHNIQUES.findIndex((item) => item.id === preset); }
export function techniqueMidi(note: TechniqueNote): number { return [40,45,50,55,59,64][note.string] + note.fret + (note.target ?? 0); }
export function readTechniqueAchievements(): Record<string, boolean> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem('gft-techniques-v1') ?? '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(TECHNIQUES.filter(({id}) => (value as Record<string, unknown>)[id] === true).map(({id}) => [id, true]));
  } catch { return {}; }
}
export function saveTechniqueAchievement(id: string, achieved: boolean): boolean {
  if (techniqueIndex(id) < 0) return false;
  try {
    const value = readTechniqueAchievements();
    if (achieved) value[id] = true; else delete value[id];
    localStorage.setItem('gft-techniques-v1', JSON.stringify(value));
    return true;
  } catch { return false; }
}
