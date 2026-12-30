import { afterEach, describe, expect, it, vi } from 'vitest';
import { TECHNIQUES, readTechniqueAchievements, saveTechniqueAchievement, techniqueIndex, techniqueMidi } from './techniques';

afterEach(() => vi.unstubAllGlobals());
function storage(initial = '{}') {
  let value = initial;
  vi.stubGlobal('localStorage', {
    getItem: () => value,
    setItem: (_: string, next: string) => { value = next; },
  });
  return () => value;
}
describe('奏法課題と自己評価', () => {
  it('独立した8奏法を検索でき、各課題が16拍で有効な6弦TABを持つ', () => {
    expect(TECHNIQUES.map(({id}) => id)).toEqual(['hammer','pull','slide','bend','vibrato','alternate','chromatic','crossing']);
    expect(techniqueIndex('pull')).toBe(1);
    expect(techniqueIndex('unknown')).toBe(-1);
    for (const exercise of TECHNIQUES) {
      expect(exercise.notes).toHaveLength(16);
      for (const note of exercise.notes) {
        expect(Number.isInteger(note.string) && note.string >= 0 && note.string < 6).toBe(true);
        expect(Number.isInteger(note.fret) && note.fret >= 0 && note.fret <= 24).toBe(true);
        expect(['1','2','3','4']).toContain(note.finger);
      }
    }
  });
  it('チョーキングの見本は同じ押弦位置から1音上がり、比較用9Fと一致する', () => {
    const notes = TECHNIQUES[techniqueIndex('bend')].notes;
    expect(notes[1].fret).toBe(notes[0].fret);
    expect(techniqueMidi(notes[1]) - techniqueMidi(notes[0])).toBe(2);
    expect(techniqueMidi(notes[1])).toBe(techniqueMidi(notes[3]));
    expect(techniqueMidi(notes[2])).toBe(techniqueMidi(notes[0]));
  });
  it('運指とピッキング課題が説明通りの指順・弦移動を持つ', () => {
    const chromatic = TECHNIQUES[techniqueIndex('chromatic')].notes.slice(0,4);
    expect(chromatic.map(({fret}) => fret)).toEqual([5,6,7,8]);
    expect(chromatic.map(({finger}) => finger)).toEqual(['1','2','3','4']);
    expect(chromatic.map(({mark}) => mark)).toEqual(['↓','↑','↓','↑']);
    expect(TECHNIQUES[techniqueIndex('crossing')].notes.slice(0,4).map(({string}) => string)).toEqual([2,3,2,3]);
  });
  it('達成と取消を別の奏法の自己評価を残したまま保存する', () => {
    const value = storage();
    expect(saveTechniqueAchievement('hammer', true)).toBe(true);
    expect(saveTechniqueAchievement('pull', true)).toBe(true);
    expect(readTechniqueAchievements()).toEqual({ hammer: true, pull: true });
    expect(saveTechniqueAchievement('hammer', false)).toBe(true);
    expect(JSON.parse(value())).toEqual({ pull: true });
    expect(saveTechniqueAchievement('unknown', true)).toBe(false);
    expect(readTechniqueAchievements()).toEqual({ pull: true });
  });
  it('壊れた保存内容・未知の奏法・真偽以外の値を除外する', () => {
    storage('{"hammer":true,"pull":"true","bend":false,"unknown":true}');
    expect(readTechniqueAchievements()).toEqual({ hammer: true });
    for (const value of ['[]', 'null', '1', 'invalid']) {
      storage(value); expect(readTechniqueAchievements()).toEqual({});
    }
  });
  it('端末保存が拒否されても例外を出さず失敗を返す', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } });
    expect(readTechniqueAchievements()).toEqual({});
    expect(saveTechniqueAchievement('hammer', true)).toBe(false);
  });
});
