export interface AccompanimentNote { string: number; fret: number; finger: number }
export interface AccompanimentStep { notes: readonly AccompanimentNote[]; mark: string; length: number }
export interface AccompanimentExercise {
  id: string; title: string; subdivision: number; shape: string;
  steps: readonly AccompanimentStep[]; procedure: string; tip: string; criterion: string;
}
const n = (string: number, fret: number, finger = 0): AccompanimentNote => ({ string, fret, finger });
const c = [n(1,3,3),n(2,2,2),n(3,0),n(4,1,1),n(5,0)];
const am = [n(3,2,2),n(4,1,1),n(5,0)];
const single = (notes: readonly AccompanimentNote[], marks: string[]) => Array.from({length:16}, (_,i) => ({ notes:[notes[i % notes.length]], mark:marks[i % marks.length], length:1.8 }));
const strums = (notes: readonly AccompanimentNote[], attacks: number[], subdivision: number): AccompanimentStep[] => Array.from({length:16},(_,i) => ({ notes:attacks.includes(i) ? notes : [], mark:attacks.includes(i) ? (i % 2 ? '↑' : '↓') : (subdivision === 4 ? 'x' : '—'), length: .8 }));
export const ACCOMPANIMENT_EXERCISES: readonly AccompanimentExercise[] = [
  { id:'finger', title:'指弾き入門', subdivision:2, shape:'C: x32010', steps:single([c[0],c[2],c[3],c[4]],['p','i','m','a']), procedure:'Cを押さえ、5弦・3弦・2弦・1弦を8分音符で順に弾きます。親指と3本の指を各弦に置いてから開始します。', tip:'pは親指、iは人差指、mは中指、aは薬指です。弾いた指を外へ大きく開かず、音量をそろえます。', criterion:'60 BPMで4周、弦を取り違えず4本の指で均等な音量を保つ。' },
  { id:'arp', title:'アルペジオ実践', subdivision:2, shape:'C: x32010', steps:single([c[0],c[1],c[2],c[3],c[4],c[3],c[2],c[1]],['p','p','i','m','a','m','i','p']), procedure:'Cを押さえたまま5・4・3・2・1・2・3・4弦を8分音符で往復します。前の音を残して重ねます。', tip:'押弦を途中で離さず、指先を立てて隣の開放弦を消さないようにします。親指は低音2本を担当します。', criterion:'60 BPMで4周、上行と下行の折り返しで止まらず、すべての音が重なって響く。' },
  { id:'three', title:'スリーフィンガー', subdivision:2, shape:'C: x32010', steps:single([c[0],c[2],c[1],c[3]],['p','i','p','m']), procedure:'親指・人差指・親指・中指で5・3・4・2弦を繰り返します。親指は5弦と4弦を交互に弾きます。', tip:'使う指はp・i・mの3本です。親指の移動を先に単独で練習し、高音の指を後から加えます。', criterion:'60 BPMで4周、低音が5弦と4弦を交互に刻み、高音を加えても拍が乱れない。' },
  { id:'cut', title:'16分カッティング', subdivision:4, shape:'Am: xxx210', steps:strums(am,[0,3,6,8,11,14],4), procedure:'1 e & aと数え、1拍に4回ダウン・アップを往復します。矢印で3・2・1弦を鳴らし、xで押弦を緩めて弦に触れたまま打音を出します。', tip:'xでは開放1弦も押弦側の指で軽く触れて消音します。休む区画でも手首の往復は止めません。', criterion:'50 BPMで4周、16分の腕の往復を保ち、xで音程のある音が残らない。' },
  { id:'sync', title:'シンコペーション', subdivision:2, shape:'C: x32010', steps:Array.from({length:16},(_,i) => ({ notes:[0,3,6,8,11,14].includes(i) ? c : [], mark:[0,3,6,8,11,14].includes(i) ? (i%2 ? '↑':'↓') : '—', length:i%8===6 ? 2 : 3 })), procedure:'各小節の1拍目・2拍目の裏・4拍目でCを弾きます。2拍目の裏から3拍目をまたいで保持し、3拍目では弾き直しません。', tip:'—は前の音を保持します。3拍目のクリックを聴きながら、ピックは空振りして腕の周期を保ちます。', criterion:'60 BPMで4周、2拍目の裏の音が3拍目をまたぎ、3拍目で再発音しない。' },
  { id:'power', title:'パワーコード', subdivision:2, shape:'A5: 577xxx / B5: 799xxx', steps:Array.from({length:16},(_,i) => ({ notes:i < 8 ? [n(0,5,1),n(1,7,3),n(2,7,4)] : [n(0,7,1),n(1,9,3),n(2,9,4)], mark:'↓', length:.8 })), procedure:'6弦5Fを人差指、5弦7Fを薬指、4弦7Fを小指で押さえます。1小節ずつA5とB5を8分ダウンで交代します。', tip:'形を保って2フレット移動します。人差指の腹で3・2・1弦に触れ、鳴らすのは太い3本だけにします。', criterion:'60 BPMで4周、小節頭の移動が遅れず、細い3本の弦が鳴らない。' },
  { id:'capo', title:'カポで移調', subdivision:2, shape:'C: x32010', steps:single([c[0],c[2],c[3],c[4]],['p','i','m','a']), procedure:'カポを選んだフレットの際に装着し、カポを0FとしてCの形を押さえます。5・3・2・1弦を8分音符で弾きます。', tip:'TABはカポからの相対フレットです。表示される実フレットと実音を確認し、カポを動かすたびにチューニングを確認します。', criterion:'60 BPMで4周、Cの形を変えずに移調でき、表示の実音と見本音が一致する。' },
];
export function accompanimentIndex(id?: string): number | undefined { const index = ACCOMPANIMENT_EXERCISES.findIndex(item => item.id === id); return index < 0 ? undefined : index; }
export function accompanimentMidi(note: AccompanimentNote, capo = 0): number { return [40,45,50,55,59,64][note.string] + note.fret + capo; }
export function accompanimentChord(capo: number): string { return ['C','D♭','D','E♭','E','F','G♭','G'][capo]; }
