export const MIC_MODES = [
  { id: 'tuner', label: 'チューナー', title: 'チューナー' },
  { id: 'play', label: '弾いて回答', title: 'ギターで弾いて回答' },
  { id: 'record', label: '録音', title: '録音と聴き比べ' },
  { id: 'bend', label: 'チョーキング', title: 'チョーキング判定' },
  { id: 'vibrato', label: 'ビブラート', title: 'ビブラート分析' },
  { id: 'scale', label: 'スケール', title: 'スケール実演判定' },
  { id: 'timing', label: 'リズム', title: 'リズム判定' },
] as const;

export type MicMode = typeof MIC_MODES[number]['id'];
export function micMode(preset?: string) {
  return MIC_MODES.find(mode => mode.id === preset) ?? MIC_MODES[0];
}
